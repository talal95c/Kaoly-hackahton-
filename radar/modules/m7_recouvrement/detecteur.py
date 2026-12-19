"""Détecteur M7 : factures en retard jamais relancées → relance au bon ton, ou avoir si la facture était fausse."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros
from radar.regles import recouvrement as r
from radar.regles import tva
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — Gennevilliers branch", "lyon": "Brévane Froid & Cuisine — Vénissieux branch"}


def _lignes(cur, sql: str, params: list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def _probabilites(cur, date_reference: date) -> dict[str, float]:
    """Part des factures de plus de 90 jours de retard finalement réglées, par type de client (mesurée)."""
    lignes = cur.execute(
        """SELECT (c.enseigne IS NOT NULL AND trim(c.enseigne) <> '') AS chaine,
                  avg(CASE WHEN f.date_reglement IS NOT NULL THEN 1.0 ELSE 0.0 END)
           FROM factures f LEFT JOIN clients c ON c.client_id = f.client_id
           WHERE date_diff('day', f.date_echeance, coalesce(f.date_reglement, ?)) > ?
           GROUP BY 1""",
        [date_reference, r.SEUIL_ANCIEN_JOURS],
    ).fetchall()
    return {(r.TON_CHAINE if chaine else r.TON_INDEPENDANT): round(p, 4) for chaine, p in lignes}


def detecter(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Action]:
    cur = con.cursor()
    proba = _probabilites(cur, date_reference)
    factures = _lignes(
        cur,
        """SELECT f.*, c.nom AS nom_client, c.enseigne, c.contact, c.src_fichier AS c_fichier, c.src_ligne AS c_ligne, c.ville,
                  fa.formule_a_date, fa.montant_attendu_ht, fa.regle AS regle_contrat, fa.detail AS detail_contrat,
                  fa.facturee AS fa_facturee,
                  i.src_fichier AS i_fichier, i.src_ligne AS i_ligne, i.date_intervention, i.type AS type_intervention,
                  i.compte_rendu, i.contrat_id_a_date
           FROM factures f
           LEFT JOIN clients c ON c.client_id = f.client_id
           LEFT JOIN facturation fa ON fa.facture_id = f.facture_id
           LEFT JOIN interventions i ON i.intervention_id = fa.intervention_id
           WHERE f.date_reglement IS NULL AND f.date_echeance < ? AND coalesce(f.nb_relances, 0) = 0
           ORDER BY f.montant_ttc DESC, f.facture_id""",
        [date_reference],
    )
    actions = []
    for f in factures:
        fid = f["facture_id"]
        ttc = round(f["montant_ttc"], 2)
        ht = round(f["montant_ht"], 2)
        retard = r.jours_de_retard(f["date_echeance"], date_reference)
        nom = f["nom_client"] or f["client_libelle"] or f["client_id"]
        client_id = f["client_id"] or "inconnu"  # 14 factures parisiennes dont le client n'est pas au fichier clients
        ton = r.ton(f["enseigne"])
        interloc = r.interlocuteur(f["enseigne"])
        trop = 0.0
        if f["formule_a_date"] and f["formule_a_date"] != "HORS CONTRAT" and f["fa_facturee"] and f["montant_attendu_ht"] is not None:
            trop = r.trop_facture(ht, round(f["montant_attendu_ht"], 2))
        avoir = trop > 0
        avoir_ttc = tva.ttc(trop) if avoir else 0.0
        reliquat = round(ttc - avoir_ttc, 2) if avoir else ttc  # ce qui sera réellement encaissé
        p = proba.get(ton, 1.0)

        preuves = [
            Preuve(
                fichier=f["src_fichier"],
                ligne=f["src_ligne"],
                table="factures",
                cle=fid,
                libelle="The invoice: unpaid, past due, never chased",
                extrait={
                    "Invoice": fid,
                    "Date": date_fr(f["date_facture"]),
                    "Due date": date_fr(f["date_echeance"]),
                    "Total excl. VAT": ht,
                    "Total incl. VAT": ttc,
                    "Payment": "unpaid",
                    "Reminders": f["nb_relances"] or 0,
                },
            )
        ]
        if f["c_fichier"]:
            preuves.append(
                Preuve(
                    fichier=f["c_fichier"], ligne=f["c_ligne"], table="clients", cle=f["client_id"],
                    libelle="Customer: " + ("a chain, factual letter to accounts payable" if ton == r.TON_CHAINE else "an independent, friendly letter to the manager"),
                    extrait={"Customer": nom, "Brand": f["enseigne"] or "independent (no brand)", "City": f["ville"] or "not provided", "Contact": f["contact"] or "not provided"},
                )
            )
        due_ht = round(ht - trop, 2)
        if avoir:
            preuves.append(
                Preuve(
                    fichier=f["i_fichier"], ligne=f["i_ligne"], table="interventions", cle=f["intervention_id"],
                    libelle="The invoiced job: the customer was under contract, so what the contract covered should not have been invoiced",
                    extrait={
                        "Work order": f["intervention_id"],
                        "Date": date_fr(f["date_intervention"]),
                        "Type": f["type_intervention"],
                        "Plan on that date": f["formule_a_date"],
                        "Contract": f["contrat_id_a_date"] or f["contrat_id"],
                        "Rule applied": f["regle_contrat"],
                        "Due under the contract (excl. VAT)": due_ht,
                        "Invoiced (excl. VAT)": ht,
                        "Overbilled (excl. VAT)": trop,
                    },
                )
            )
            calcul = [
                LigneCalcul(libelle="Invoice, incl. VAT", montant=ttc, source="invoice"),
                LigneCalcul(libelle=f"Credit note to issue: {euros(trop)} excl. VAT overbilled, covered by the {f['formule_a_date']} contract", montant=-avoir_ttc, source="invoice minus amount due under the contract"),
            ]
            motif = (
                f"A review of invoice {fid} showed that it included services covered by your "
                f"{f['formule_a_date']} contract. The amount invoiced was {euros(ht)} excl. VAT, while the amount due under the contract is "
                f"{euros(due_ht)} excl. VAT: we are sending you a credit note for {euros(trop)} excl. VAT ({euros(avoir_ttc)} incl. VAT)."
                + (f" The balance of {euros(reliquat)} incl. VAT remains payable." if reliquat > 0 else "")
            )
            titre = f"Issue a credit note for invoice {fid} ({f['formule_a_date']} contract) instead of chasing"
            resume = (
                f"Invoice of {euros(ttc)} incl. VAT at {nom}, but the customer is under contract: "
                f"{euros(trop)} excl. VAT overbilled. Issue the {euros(avoir_ttc)} incl. VAT credit note, "
                + (f"then claim the balance of {euros(reliquat)} incl. VAT." if reliquat > 0 else "nothing else to collect.")
            )
            type_action = "avoir_a_emettre"
            regle_id = f"recouvrement.avoir.{f['formule_a_date'].lower()}"
            objet = "credit note"
        else:
            calcul = [
                LigneCalcul(libelle="Total excl. VAT", montant=ht, source="invoice"),
                LigneCalcul(libelle="VAT", montant=round(ttc - ht, 2), source="invoice"),
            ]
            motif = r.phrase_ouverture(f["enseigne"])
            titre = f"Chase {nom}: invoice {fid} unpaid for {retard} days"
            resume = f"Invoice of {euros(ttc)} incl. VAT due on {date_fr(f['date_echeance'])}, never chased. {'Factual letter to accounts payable' if ton == r.TON_CHAINE else 'Friendly letter to the manager'}."
            type_action = "relance_impaye"
            regle_id = f"recouvrement.relance.{ton}"
            objet = "payment reminder"
        bloc_retard = f"Invoice {fid} dated {date_fr(f['date_facture'])}, due on {date_fr(f['date_echeance'])} ({retard} days late): {euros(ttc)} incl. VAT.\n\n"
        bloc_mentions = (
            f"Reminder: any late payment incurs late-payment penalties at {r.MULTIPLE_TAUX_INTERET_LEGAL} times the legal "
            f"interest rate, plus a fixed recovery fee of {euros(r.INDEMNITE_RECOUVREMENT_EUR)} "
            f"({r.REFERENCES_LEGALES}).\n\n"
        )
        faits = {
            "numero_facture": fid,
            "date_facture": str(f["date_facture"]),
            "date_echeance": str(f["date_echeance"]),
            "client_nom": nom,
            "client_id": client_id,
            "agence": AGENCES[f["site"]],
            "montant_ht": ht,
            "montant_ttc": ttc,
            "montant_reliquat_ttc": reliquat,
            "jours_retard": retard,
            "ton": ton,
            "interlocuteur": interloc,
            "enseigne": f["enseigne"],
            "salutation": r.salutation(f["enseigne"]),
            "phrase_cloture": r.phrase_cloture(f["enseigne"]) if (not avoir or reliquat > 0) else "We apologise for this error.",
            "bloc_retard": "" if avoir else bloc_retard,
            "bloc_mentions_legales": "" if avoir else bloc_mentions,
            "paragraphe_motif": motif,
            "objet_courrier": objet,
            "type_cas": "avoir" if avoir else "relance",
            "multiple_taux_legal": r.MULTIPLE_TAUX_INTERET_LEGAL,
            "montant_indemnite_recouvrement": r.INDEMNITE_RECOUVREMENT_EUR,
            "references_legales": r.REFERENCES_LEGALES,
        }
        if avoir:
            faits.update(
                {
                    "montant_facture_ht": ht,
                    "montant_du_contrat_ht": due_ht,
                    "montant_avoir_ht": trop,
                    "montant_avoir_ttc": avoir_ttc,
                    "formule": f["formule_a_date"],
                    "contrat_id": f["contrat_id_a_date"] or f["contrat_id"],
                    "numero_bon": f["intervention_id"],
                }
            )
        actions.append(
            Action(
                id=f"m7:{fid}",
                module="m7",
                type_action=type_action,
                titre=titre,
                resume=resume,
                site=f["site"],
                client_id=client_id,
                client_nom=nom,
                montant=reliquat,
                unite_montant="TTC",
                nature_montant="tresorerie",
                probabilite=p,
                echeance=f["date_echeance"],
                echeance_libelle="Invoice due date, passed",
                score=score(reliquat, p, f["date_echeance"], date_reference, r.HORIZON_SCORE_JOURS),
                regle_id=regle_id,
                calcul=calcul,
                preuves=preuves,
                faits=faits,
                question=None if f["client_id"] else f"Customer “{nom}” is not in the customer file: which account should this invoice be attached to?",
            )
        )
    return actions


def indicateurs(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Indicateur]:
    cur = con.cursor()
    reste, ancien = cur.execute(
        """SELECT coalesce(sum(montant_ttc), 0),
                  coalesce(sum(montant_ttc) FILTER (WHERE date_diff('day', date_echeance, ?) > ?), 0)
           FROM factures WHERE date_reglement IS NULL""",
        [date_reference, r.SEUIL_TRES_ANCIEN_JOURS],
    ).fetchall()[0]
    n, montant = cur.execute(
        """SELECT count(*), coalesce(sum(montant_ttc), 0) FROM factures
           WHERE date_reglement IS NULL AND date_echeance < ? AND coalesce(nb_relances, 0) = 0""",
        [date_reference],
    ).fetchall()[0]
    delais = cur.execute(
        """SELECT (c.enseigne IS NOT NULL AND trim(c.enseigne) <> ''), date_diff('day', f.date_facture, f.date_reglement)
           FROM factures f LEFT JOIN clients c ON c.client_id = f.client_id WHERE f.date_reglement IS NOT NULL"""
    ).fetchall()
    tous = [d for _, d in delais]
    moyen = sum(tous) / len(tous) if tous else 0.0
    (ca_12_mois,) = cur.execute(
        "SELECT coalesce(sum(montant_ttc), 0) FROM factures WHERE date_facture >= ? - INTERVAL 1 YEAR",
        [date_reference],
    ).fetchall()[0]
    dso = reste / ca_12_mois * 365 if ca_12_mois else 0.0
    return [
        Indicateur(cle="dso", libelle="Average collection period (outstanding ÷ invoiced over twelve months × 365)", valeur=round(dso, 1), unite="jours"),
        Indicateur(cle="reste_a_encaisser", libelle="Outstanding (incl. VAT)", valeur=round(reste, 2), unite="eur"),
        Indicateur(cle="reste_plus_180j", libelle="of which more than 180 days overdue (incl. VAT)", valeur=round(ancien, 2), unite="eur"),
        Indicateur(cle="jamais_relancees", libelle="Overdue invoices never chased", valeur=n),
        Indicateur(cle="montant_jamais_relancees", libelle="Value of invoices never chased (incl. VAT)", valeur=round(montant, 2), unite="eur"),
        Indicateur(cle="delai_paiement_moyen", libelle="Average payment time of paid invoices", valeur=round(moyen, 1), unite="jours"),
        Indicateur(cle="delai_median_chaines", libelle="Median payment time, chains", valeur=r.mediane([d for c, d in delais if c]), unite="jours"),
        Indicateur(cle="delai_median_independants", libelle="Median payment time, independents", valeur=r.mediane([d for c, d in delais if not c]), unite="jours"),
    ]
