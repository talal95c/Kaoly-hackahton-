"""Détecteur M2 : une machine au R404A qui a eu au moins 3 dépannages en 24 mois reçoit un devis de remplacement."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre, objet_en, type_en
from radar.regles import fluides, marge, r404a
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — Gennevilliers branch", "lyon": "Brévane Froid & Cuisine — Vénissieux branch"}
REFERENCE_REGLEMENT = "Regulation (EU) 2024/573 of the European Parliament and of the Council, Article 13"
MAX_PREUVES_PANNES = 6
MAX_PREUVES_FACTURES = 6


def _lignes(cur, sql: str, params: list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def _debut_fenetre(date_reference: date) -> date:
    mois = date_reference.year * 12 + date_reference.month - 1 - r404a.FENETRE_PANNES_MOIS
    annee, m = divmod(mois, 12)
    jour = min(date_reference.day, 28)
    return date(annee, m + 1, jour)


def _prix_acceptes(cur) -> dict[str, dict]:
    lignes = _lignes(
        cur,
        """SELECT objet, count(*) AS n, median(montant_ht) AS mediane,
                  quantile_cont(montant_ht, 0.25) AS bas, quantile_cont(montant_ht, 0.75) AS haut
           FROM devis WHERE statut = 'accepte' AND objet LIKE 'Remplacement%' GROUP BY objet""",
    )
    return {li["objet"]: li for li in lignes}


def taux_signature(cur) -> tuple[float, float]:
    """Part des devis de remplacement signés, quand ils partent en moins de 2 jours et sinon (parmi ceux qui ont reçu une réponse)."""
    rapide, lent = cur.execute(
        """SELECT avg(CASE WHEN statut = 'accepte' THEN 1.0 ELSE 0.0 END) FILTER (WHERE date_envoi - date_demande <= ?),
                  avg(CASE WHEN statut = 'accepte' THEN 1.0 ELSE 0.0 END) FILTER (WHERE date_envoi - date_demande > ?)
           FROM devis
           WHERE objet LIKE 'Remplacement%' AND statut IN ('accepte', 'refuse', 'sans_reponse') AND date_envoi IS NOT NULL""",
        [r404a.DELAI_RAPIDE_JOURS, r404a.DELAI_RAPIDE_JOURS],
    ).fetchall()[0]
    return float(rapide), float(lent)


def detecter(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Action]:
    cur = con.cursor()
    debut = _debut_fenetre(date_reference)
    prix = _prix_acceptes(cur)
    probabilite, _ = taux_signature(cur)

    machines = {
        m["equipement_id"]: m
        for m in _lignes(
            cur,
            """SELECT m.*, c.nom AS nom_client, c.src_fichier AS c_fichier, c.src_ligne AS c_ligne, c.ville
               FROM machines m LEFT JOIN clients c ON c.client_id = m.client_id WHERE m.fluide = ?""",
            [r404a.FLUIDE],
        )
    }
    pannes: dict[str, list[dict]] = {}
    for p in _lignes(
        cur,
        """SELECT i.* FROM interventions i JOIN machines m ON m.equipement_id = i.equipement_id
           WHERE m.fluide = ? AND i.type IN ('depannage', 'revisite') AND i.statut = 'terminee'
             AND i.date_intervention > ? AND i.date_intervention <= ?
           ORDER BY i.date_intervention DESC, i.intervention_id""",
        [r404a.FLUIDE, debut, date_reference],
    ):
        pannes.setdefault(p["equipement_id"], []).append(p)
    factures: dict[str, list[dict]] = {}
    for f in _lignes(
        cur,
        """SELECT i.equipement_id, f.* FROM factures f JOIN interventions i ON i.intervention_id = f.intervention_id
           JOIN machines m ON m.equipement_id = i.equipement_id
           WHERE m.fluide = ? AND i.type IN ('depannage', 'revisite') AND i.statut = 'terminee'
             AND i.date_intervention > ? AND i.date_intervention <= ?
           ORDER BY f.date_facture DESC, f.facture_id""",
        [r404a.FLUIDE, debut, date_reference],
    ):
        factures.setdefault(f["equipement_id"], []).append(f)
    visites = {
        v["equipement_id"]: v
        for v in _lignes(
            cur,
            """SELECT p.*, s.prenom || ' ' || s.nom AS technicien_nom FROM planifiees p
               LEFT JOIN salaries s ON s.matricule = p.technicien
               ORDER BY p.date_prevue DESC, p.planif_id DESC""",
        )
    }

    actions = []
    for eq, liste in pannes.items():
        if len(liste) < r404a.SEUIL_PANNES or eq not in machines:
            continue
        m = machines[eq]
        objet = r404a.objet_devis(m["type_equipement"])
        stat = prix.get(objet) or prix.get(r404a.OBJET_GENERIQUE)
        if stat is None:
            continue
        objet = objet if objet in prix else r404a.OBJET_GENERIQUE
        montant = round(stat["mediane"], 2)
        factures_machine = factures.get(eq, [])
        vues: set[str] = set()
        factures_uniques = [f for f in factures_machine if not (f["facture_id"] in vues or vues.add(f["facture_id"]))]
        reparations = round(sum(f["montant_ht"] for f in factures_uniques), 2)
        visite = visites.get(eq)
        echeance = visite["date_prevue"] if visite else None
        points = r404a.points(len(liste), reparations, m["age_ans"], m["teq_co2"], bool(m["controle_en_retard"]), visite is not None)
        valeur = score(montant, probabilite, echeance, date_reference, r404a.HORIZON_VISITE_JOURS if echeance else 1)
        score_final = round(valeur * r404a.facteur_priorite(points), 2)
        nom = m["nom_client"] or m["client_id"]
        site = m["site"]
        frequence = m["frequence_controle_mois"] or fluides.frequence_controle_mois(m["teq_co2"])

        preuves = [
            Preuve(
                fichier=m["src_fichier"],
                ligne=m["src_ligne"],
                table="machines",
                cle=eq,
                libelle="The machine: R404A refrigerant, charge, age",
                extrait={
                    "Machine": eq,
                    "Type": type_en(m["type_equipement"]),
                    "Brand": m["marque"],
                    "Model": m["modele"],
                    "Refrigerant": m["fluide"],
                    "Charge (kg)": m["charge_kg"],
                    "Commissioned": str(m["date_mise_en_service"]) if m["date_mise_en_service"] else None,
                    "Last leak check": str(m["dernier_controle"]) if m["dernier_controle"] else None,
                },
            )
        ]
        for p in liste[:MAX_PREUVES_PANNES]:
            preuves.append(
                Preuve(
                    fichier=p["src_fichier"],
                    ligne=p["src_ligne"],
                    table="interventions",
                    cle=p["intervention_id"],
                    libelle="A completed breakdown repair on this machine",
                    extrait={
                        "Work order": p["intervention_id"],
                        "Date": str(p["date_intervention"]),
                        "Type": p["type"],
                        "Symptom": p["symptome"],
                        "Technician report": p["compte_rendu"],
                    },
                )
            )
        for f in factures_uniques[:MAX_PREUVES_FACTURES]:
            preuves.append(
                Preuve(
                    fichier=f["src_fichier"],
                    ligne=f["src_ligne"],
                    table="factures",
                    cle=f["facture_id"],
                    libelle="A repair invoice on this machine",
                    extrait={"Invoice": f["facture_id"], "Date": str(f["date_facture"]), "Work order": f["intervention_id"], "Amount excl. VAT": f["montant_ht"]},
                )
            )
        if visite:
            preuves.append(
                Preuve(
                    fichier=visite["src_fichier"],
                    ligne=visite["src_ligne"],
                    table="planifiees",
                    cle=visite["planif_id"],
                    libelle="The visit already scheduled on this machine",
                    extrait={
                        "Visit": visite["planif_id"],
                        "Date": str(visite["date_prevue"]),
                        "Slot": visite["creneau_prevu"],
                        "Technician": visite["technicien_nom"] or visite["technicien"],
                        "Type": visite["type"],
                    },
                )
            )

        phrase_machine = f"{nombre(m['age_ans'], 1)} years old" if m["age_ans"] is not None else "age unknown"
        if m["charge_kg"] is not None:
            phrase_machine += f", {nombre(m['charge_kg'], 1)} kg of refrigerant"
            if m["teq_co2"] is not None:
                phrase_machine += f", i.e. {nombre(m['teq_co2'], 1)} tonnes of CO2 equivalent"
            if frequence:
                phrase_machine += f"; leak check every {nombre(frequence)} months"
        phrase_machine += "."
        technicien = (visite["technicien_nom"] or visite["technicien"]) if visite else None
        phrase_visite = (
            f"{technicien} is visiting you on {date_fr(echeance)}: the installation can be prepared during that visit, with no extra trip."
            if visite
            else "As soon as you approve, we will set the installation date."
        )
        phrase_controle = (
            "The leak check on this machine is overdue: replacing it also settles that."
            if m["controle_en_retard"]
            else ""
        )
        actions.append(
            Action(
                id=f"m2:{eq}",
                module="m2",
                type_action="devis_remplacement",
                titre=f"Propose replacing R404A unit {eq}",
                resume=(
                    f"{nom}: R404A {type_en(m['type_equipement'])}, {len(liste)} breakdowns in {r404a.FENETRE_PANNES_MOIS} months "
                    f"({euros(reparations)} in repairs). Replacement quote at {euros(montant)} excl. VAT."
                ),
                site=site,
                client_id=m["client_id"],
                client_nom=nom,
                machine_id=eq,
                technicien_id=visite["technicien"] if visite else None,
                montant=montant,
                unite_montant="HT",
                nature_montant="ponctuel",
                contribution_resultat=marge.marge(montant),
                probabilite=round(probabilite, 4),
                echeance=echeance,
                echeance_libelle=f"A technician is on site on {date_fr(echeance)}" if echeance else None,
                score=score_final,
                regle_id="r404a.remplacement.pannes_repetees",
                calcul=[
                    LigneCalcul(
                        libelle=f"Median price of accepted “{objet_en(objet)}” quotes ({int(stat['n'])} quotes)",
                        quantite=1,
                        prix_unitaire=montant,
                        montant=montant,
                        source="data/commerce/devis.csv",
                    )
                ],
                preuves=preuves,
                faits={
                    "machine_id": eq,
                    "client_nom": nom,
                    "client_id": m["client_id"],
                    "agence": AGENCES[site],
                    "type_machine": type_en(m["type_equipement"]),
                    "marque": m["marque"],
                    "modele": m["modele"],
                    "emplacement": m["emplacement"],
                    "fluide": r404a.FLUIDE,
                    "prg_fluide": r404a.PRG_R404A,
                    "seuil_prg": r404a.SEUIL_PRG,
                    "date_debut_restriction": r404a.DATE_FIN_FLUIDE_NEUF.isoformat(),
                    "date_fin_recyclage": r404a.DATE_FIN_FLUIDE_RECYCLE.isoformat(),
                    "reference_reglement": REFERENCE_REGLEMENT,
                    "age_ans": m["age_ans"],
                    "nombre_pannes_24m": len(liste),
                    "fenetre_mois": r404a.FENETRE_PANNES_MOIS,
                    "montant_reparations_24m": reparations,
                    "charge_kg": m["charge_kg"],
                    "tonnes_eq_co2": round(m["teq_co2"], 1) if m["teq_co2"] is not None else None,
                    "frequence_controle_mois": frequence,
                    "controle_en_retard": bool(m["controle_en_retard"]),
                    "phrase_machine": phrase_machine,
                    "montant_ht": montant,
                    "prix_median_ht": montant,
                    "prix_bas_ht": round(stat["bas"], 2),
                    "prix_haut_ht": round(stat["haut"], 2),
                    "nombre_devis_acceptes": int(stat["n"]),
                    "objet_devis": objet_en(objet),
                    "visite_date": str(echeance) if echeance else "",
                    "visite_technicien": technicien or "",
                    "phrase_visite": phrase_visite,
                    "phrase_controle": phrase_controle,
                },
            )
        )
    return actions


def indicateurs(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Indicateur]:
    cur = con.cursor()
    machines, clients = cur.execute("SELECT count(*), count(DISTINCT client_id) FROM machines WHERE fluide = ?", [r404a.FLUIDE]).fetchall()[0]
    (rdv,) = cur.execute(
        """SELECT count(*) FROM planifiees p JOIN machines m ON m.equipement_id = p.equipement_id WHERE m.fluide = ?""", [r404a.FLUIDE]
    ).fetchall()[0]
    n, c = cur.execute(
        """SELECT count(*), count(DISTINCT client_id) FROM (
               SELECT m.equipement_id, m.client_id FROM machines m JOIN interventions i ON i.equipement_id = m.equipement_id
               WHERE m.fluide = ? AND i.type IN ('depannage', 'revisite') AND i.statut = 'terminee'
                 AND i.date_intervention > ? AND i.date_intervention <= ?
               GROUP BY 1, 2 HAVING count(*) >= ?)""",
        [r404a.FLUIDE, _debut_fenetre(date_reference), date_reference, r404a.SEUIL_PANNES],
    ).fetchall()[0]
    rapide, lent = taux_signature(cur)
    return [
        Indicateur(cle="machines_r404a", libelle="R404A machines", valeur=machines),
        Indicateur(cle="clients_r404a", libelle="Customers affected", valeur=clients),
        Indicateur(cle="machines_pannes", libelle=f"Machines with {r404a.SEUIL_PANNES} or more breakdowns in {r404a.FENETRE_PANNES_MOIS} months", valeur=n),
        Indicateur(cle="clients_pannes", libelle="Customers owning these machines", valeur=c),
        Indicateur(cle="rdv_semaine_r404a", libelle="This week's appointments on an R404A machine", valeur=rdv),
        Indicateur(cle="signature_rapide", libelle=f"Replacement quotes signed when sent within {r404a.DELAI_RAPIDE_JOURS} days", valeur=round(rapide * 100, 1), unite="pourcent"),
        Indicateur(cle="signature_lente", libelle="Replacement quotes signed when sent later", valeur=round(lent * 100, 1), unite="pourcent"),
    ]
