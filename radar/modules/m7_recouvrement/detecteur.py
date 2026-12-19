"""Détecteur M7 : factures en retard jamais relancées → relance au bon ton, ou avoir si la facture était fausse."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros
from radar.regles import recouvrement as r
from radar.regles import tva
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — agence de Gennevilliers", "lyon": "Brévane Froid & Cuisine — agence de Vénissieux"}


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
                libelle="La facture : non réglée, échéance dépassée, jamais relancée",
                extrait={
                    "Facture": fid,
                    "Date": date_fr(f["date_facture"]),
                    "Échéance": date_fr(f["date_echeance"]),
                    "Total HT": ht,
                    "Total TTC": ttc,
                    "Règlement": "non réglée",
                    "Relances": f["nb_relances"] or 0,
                },
            )
        ]
        if f["c_fichier"]:
            preuves.append(
                Preuve(
                    fichier=f["c_fichier"], ligne=f["c_ligne"], table="clients", cle=f["client_id"],
                    libelle="Le client : " + ("une chaîne, courrier factuel à la comptabilité fournisseurs" if ton == r.TON_CHAINE else "un indépendant, courrier cordial au gérant"),
                    extrait={"Client": nom, "Enseigne": f["enseigne"] or "indépendant (pas d'enseigne)", "Ville": f["ville"] or "non renseignée", "Contact": f["contact"] or "non renseigné"},
                )
            )
        due_ht = round(ht - trop, 2)
        if avoir:
            preuves.append(
                Preuve(
                    fichier=f["i_fichier"], ligne=f["i_ligne"], table="interventions", cle=f["intervention_id"],
                    libelle="L'intervention facturée : le client était sous contrat, ce que le contrat couvrait n'était pas à facturer",
                    extrait={
                        "Bon": f["intervention_id"],
                        "Date": date_fr(f["date_intervention"]),
                        "Type": f["type_intervention"],
                        "Formule à la date": f["formule_a_date"],
                        "Contrat": f["contrat_id_a_date"] or f["contrat_id"],
                        "Règle appliquée": f["regle_contrat"],
                        "Dû d'après le contrat (HT)": due_ht,
                        "Facturé (HT)": ht,
                        "Trop-facturé (HT)": trop,
                    },
                )
            )
            calcul = [
                LigneCalcul(libelle="Facture, toutes taxes comprises", montant=ttc, source="facture"),
                LigneCalcul(libelle=f"Avoir à émettre : trop-facturé {euros(trop)} HT, ce que le contrat {f['formule_a_date']} couvrait", montant=-avoir_ttc, source="facture moins dû d'après le contrat"),
            ]
            motif = (
                f"Un contrôle de la facture {fid} a montré qu'elle comptait des prestations couvertes par votre contrat "
                f"{f['formule_a_date']}. Le montant facturé était de {euros(ht)} HT, le montant dû d'après le contrat est de "
                f"{euros(due_ht)} HT : nous vous adressons un avoir de {euros(trop)} HT ({euros(avoir_ttc)} TTC)."
                + (f" Le solde de {euros(reliquat)} TTC reste à régler." if reliquat > 0 else "")
            )
            titre = f"Émettre l'avoir de la facture {fid} (sous contrat {f['formule_a_date']}) au lieu de relancer"
            resume = (
                f"Facture de {euros(ttc)} TTC chez {nom}, mais le client est sous contrat : "
                f"{euros(trop)} HT facturés en trop. Émettre l'avoir de {euros(avoir_ttc)} TTC, "
                + (f"puis réclamer le solde de {euros(reliquat)} TTC." if reliquat > 0 else "rien d'autre à encaisser.")
            )
            type_action = "avoir_a_emettre"
            regle_id = f"recouvrement.avoir.{f['formule_a_date'].lower()}"
            objet = "avoir sur facture"
        else:
            calcul = [
                LigneCalcul(libelle="Total hors taxes", montant=ht, source="facture"),
                LigneCalcul(libelle="TVA", montant=round(ttc - ht, 2), source="facture"),
            ]
            motif = r.phrase_ouverture(f["enseigne"])
            titre = f"Relancer {nom} : facture {fid} impayée depuis {retard} jours"
            resume = f"Facture de {euros(ttc)} TTC échue le {date_fr(f['date_echeance'])}, jamais relancée. Courrier {'factuel à la comptabilité fournisseurs' if ton == r.TON_CHAINE else 'cordial au gérant'}."
            type_action = "relance_impaye"
            regle_id = f"recouvrement.relance.{ton}"
            objet = "relance de paiement"
        bloc_retard = f"Facture {fid} du {date_fr(f['date_facture'])}, échue le {date_fr(f['date_echeance'])} ({retard} jours de retard) : {euros(ttc)} TTC.\n\n"
        bloc_mentions = (
            f"Rappel : tout retard de paiement entraîne des pénalités de retard, au taux de {r.MULTIPLE_TAUX_INTERET_LEGAL} fois le taux "
            f"d'intérêt légal, ainsi qu'une indemnité forfaitaire pour frais de recouvrement de {euros(r.INDEMNITE_RECOUVREMENT_EUR)} "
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
            "phrase_cloture": r.phrase_cloture(f["enseigne"]) if (not avoir or reliquat > 0) else "Nous nous excusons de cette erreur.",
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
                echeance_libelle="Échéance de la facture, dépassée",
                score=score(reliquat, p, f["date_echeance"], date_reference, r.HORIZON_SCORE_JOURS),
                regle_id=regle_id,
                calcul=calcul,
                preuves=preuves,
                faits=faits,
                question=None if f["client_id"] else f"Le client « {nom} » n'est pas dans le fichier clients : à quel compte rattacher cette facture ?",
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
        Indicateur(cle="dso", libelle="Délai moyen d'encaissement (encours ÷ facturé sur douze mois × 365)", valeur=round(dso, 1), unite="jours"),
        Indicateur(cle="reste_a_encaisser", libelle="Reste à encaisser (TTC)", valeur=round(reste, 2), unite="eur"),
        Indicateur(cle="reste_plus_180j", libelle="dont en retard de plus de 180 jours (TTC)", valeur=round(ancien, 2), unite="eur"),
        Indicateur(cle="jamais_relancees", libelle="Factures en retard jamais relancées", valeur=n),
        Indicateur(cle="montant_jamais_relancees", libelle="Montant des factures jamais relancées (TTC)", valeur=round(montant, 2), unite="eur"),
        Indicateur(cle="delai_paiement_moyen", libelle="Délai moyen des factures réglées", valeur=round(moyen, 1), unite="jours"),
        Indicateur(cle="delai_median_chaines", libelle="Délai de paiement médian des chaînes", valeur=r.mediane([d for c, d in delais if c]), unite="jours"),
        Indicateur(cle="delai_median_independants", libelle="Délai de paiement médian des indépendants", valeur=r.mediane([d for c, d in delais if not c]), unite="jours"),
    ]
