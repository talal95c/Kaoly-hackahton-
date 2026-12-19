"""Détecteur M3 : les interventions facturables, jamais facturées, encore dans le délai de six semaines."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import euros, nombre
from radar.regles import tva
from radar.regles.facturation import DELAI_FACTURATION_JOURS, facturation_attendue
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — agence de Gennevilliers", "lyon": "Brévane Froid & Cuisine — agence de Vénissieux"}
TYPES = {
    "depannage": "dépannage",
    "revisite": "retour",
    "controle_etancheite": "contrôle d'étanchéité",
}
SOURCES = {"deplacement": "grille tarifaire 2026", "main_oeuvre": "grille tarifaire 2026", "piece": "catalogue des pièces", "controle_etancheite": "grille tarifaire 2026"}


def _lignes(cur, sql: str, params: list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def detecter(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Action]:
    cur = con.cursor()
    visites = _lignes(
        cur,
        """SELECT i.*, f.montant_attendu_ht, f.date_limite_facturation,
                  c.nom AS nom_client, c.src_fichier AS c_fichier, c.src_ligne AS c_ligne, c.ville,
                  s.prenom || ' ' || s.nom AS technicien_nom
           FROM facturation f
           JOIN interventions i USING (intervention_id)
           LEFT JOIN clients c ON c.client_id = i.client_id
           LEFT JOIN salaries s ON s.matricule = i.technicien_id
           WHERE f.encore_facturable
           ORDER BY f.montant_attendu_ht DESC""",
    )
    pieces: dict[str, list[dict]] = {}
    for p in _lignes(
        cur,
        """SELECT p.* FROM pieces_posees p
           JOIN facturation f USING (intervention_id) WHERE f.encore_facturable""",
    ):
        pieces.setdefault(p["intervention_id"], []).append(p)

    actions = []
    for v in visites:
        bon = v["intervention_id"]
        posees = pieces.get(bon, [])
        calcul = facturation_attendue(v["site"], v["type"], v["formule_a_date"], v["duree_facturable"], posees, v["statut"])
        montant = calcul.total
        if montant <= 0:
            continue
        echeance = v["date_limite_facturation"]
        jour = v["date_intervention"].date() if hasattr(v["date_intervention"], "date") else v["date_intervention"]
        materiel = v["equipement_id"] or v["materiel_texte"] or "le matériel"
        nom = v["nom_client"] or v["client_nom"] or v["client_id"]
        preuves = [
            Preuve(
                fichier=v["src_fichier"],
                ligne=v["src_ligne"],
                table="interventions",
                cle=bon,
                libelle="Le bon d'intervention : fait, terminé, facturable",
                extrait={
                    "Bon": bon,
                    "Date": str(jour),
                    "Type": v["type"],
                    "Durée (min)": v["duree_min"] if v["duree_min"] is not None else v["duree_facturable"],
                    "Technicien": v["technicien_brut"],
                    "Formule à la date": v["formule_a_date"],
                    "Compte rendu": v["compte_rendu"],
                },
            )
        ]
        for p in posees:
            preuves.append(
                Preuve(
                    fichier=p["src_fichier"],
                    ligne=p["src_ligne"],
                    table="pieces_posees",
                    cle=f"{bon}/{p['ref_piece']}",
                    libelle=(
                        "Pièce posée, lue dans le texte libre du bon et validée au catalogue"
                        if p["source"] == "texte_libre"
                        else "Pièce posée, enregistrée dans les pièces utilisées"
                    ),
                    extrait={"Référence": p["ref_piece"], "Désignation": p["designation"], "Quantité": p["quantite"], "Prix de vente HT": p["prix_vente_ht"]},
                )
            )
        preuves.append(
            Preuve(
                fichier="data/finance/factures_lyon_ebp.csv" if v["site"] == "lyon" else "data/finance/factures_idf_sage.csv",
                ligne=None,
                table="factures",
                cle=bon,
                libelle="Aucune facture ne porte ce bon, ni directement ni par rapprochement client, date et montant",
                extrait={"Bon recherché": bon},
                negative=True,
                requete=f"SELECT count(*) FROM factures WHERE intervention_id = '{bon}'",
            )
        )
        if v["c_fichier"]:
            preuves.append(
                Preuve(fichier=v["c_fichier"], ligne=v["c_ligne"], table="clients", cle=v["client_id"], libelle="Le client", extrait={"Client": nom, "Ville": v["ville"]})
            )
        question = None
        if v.get("technicien_ambigu"):
            if v["technicien_id"]:
                preuves[0].extrait["Initiales résolues"] = f"{v['technicien_brut']} → {v['technicien_nom']} ({v['technicien_id']})"
            else:
                question = f"Les initiales {v['technicien_brut']} désignent plusieurs techniciens ({v.get('technicien_candidats')}). Lequel a fait cette intervention ?"
        detail = "\n".join(f"- {li.libelle} : {nombre(li.quantite, 1 if li.quantite % 1 else 0)} × {euros(li.prix_unitaire)} = {euros(li.montant)}" for li in calcul.lignes)
        actions.append(
            Action(
                id=f"m3:{bon}",
                module="m3",
                type_action="facture_a_emettre",
                titre=f"Facturer le {TYPES.get(v['type'], v['type'])} {bon}",
                resume=f"Intervention du {jour.strftime('%d/%m/%Y')} chez {nom}, terminée et jamais facturée. {calcul.regle}",
                site=v["site"],
                client_id=v["client_id"],
                client_nom=nom,
                machine_id=v["equipement_id"],
                technicien_id=v["technicien_id"],
                montant=montant,
                unite_montant="HT",
                nature_montant="ponctuel",
                probabilite=1.0,
                echeance=echeance,
                echeance_libelle="Règle des six semaines : après cette date, l'intervention n'est plus facturée",
                score=score(montant, 1.0, echeance, date_reference, DELAI_FACTURATION_JOURS),
                regle_id=f"facturation.{'hors_contrat' if v['formule_a_date'] == 'HORS CONTRAT' else v['formule_a_date'].lower()}.{v['type']}",
                calcul=[
                    LigneCalcul(libelle=li.libelle, quantite=li.quantite, unite="h" if li.code == "main_oeuvre" else None, prix_unitaire=li.prix_unitaire, montant=li.montant, source=SOURCES.get(li.code))
                    for li in calcul.lignes
                ],
                preuves=preuves,
                faits={
                    "numero_bon": bon,
                    "date_intervention": str(jour),
                    "client_nom": nom,
                    "client_id": v["client_id"],
                    "agence": AGENCES[v["site"]],
                    "type_intervention": TYPES.get(v["type"], v["type"]),
                    "materiel": materiel,
                    "technicien": v["technicien_nom"],
                    "compte_rendu_technicien": v["compte_rendu"],
                    "heures_main_oeuvre": calcul.main_oeuvre_h or None,
                    "montant_deplacement": calcul.deplacement or None,
                    "montant_main_oeuvre": calcul.main_oeuvre or None,
                    "montant_pieces": calcul.pieces or None,
                    "detail_lignes": detail,
                    "montant_ht": montant,
                    "taux_tva_pct": tva.TAUX_TVA * 100,
                    "montant_tva": round(tva.ttc(montant) - montant, 2),
                    "montant_ttc": tva.ttc(montant),
                    "delai_paiement_jours": tva.DELAI_PAIEMENT_JOURS,
                    "date_limite_facturation": str(echeance) if echeance else None,
                },
                question=question,
            )
        )
    return actions


def indicateurs(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Indicateur]:
    cur = con.cursor()
    n, total = cur.execute("SELECT count(*), coalesce(sum(montant_attendu_ht), 0) FROM facturation WHERE encore_facturable").fetchone()
    perdues, perdu = cur.execute(
        """SELECT count(*), coalesce(sum(montant_attendu_ht), 0) FROM facturation
           WHERE montant_attendu_ht > 0 AND NOT facturee AND NOT encore_facturable AND site = 'lyon'"""
    ).fetchone()
    return [
        Indicateur(cle="encore_facturables", libelle="Interventions encore facturables", valeur=n),
        Indicateur(cle="montant_encore_facturable", libelle="À facturer avant six semaines", valeur=round(total, 2), unite="eur"),
        Indicateur(cle="perdues_lyon", libelle="Interventions de Lyon jamais facturées, délai dépassé", valeur=perdues),
        Indicateur(cle="montant_perdu_lyon", libelle="Perdu à Lyon sur 24 mois", valeur=round(perdu, 2), unite="eur"),
    ]
