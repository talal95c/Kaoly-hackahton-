"""Détecteur M2 : une machine au R404A qui a eu au moins 3 dépannages en 24 mois reçoit un devis de remplacement."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre
from radar.regles import fluides, marge, r404a
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — agence de Gennevilliers", "lyon": "Brévane Froid & Cuisine — agence de Vénissieux"}
REFERENCE_REGLEMENT = "règlement (UE) 2024/573 du Parlement européen et du Conseil, article 13"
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
                libelle="La machine : fluide R404A, charge, âge",
                extrait={
                    "Machine": eq,
                    "Type": m["type_equipement"],
                    "Marque": m["marque"],
                    "Modèle": m["modele"],
                    "Fluide": m["fluide"],
                    "Charge (kg)": m["charge_kg"],
                    "Mise en service": str(m["date_mise_en_service"]) if m["date_mise_en_service"] else None,
                    "Dernier contrôle d'étanchéité": str(m["dernier_controle"]) if m["dernier_controle"] else None,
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
                    libelle="Un dépannage de la machine, terminé",
                    extrait={
                        "Bon": p["intervention_id"],
                        "Date": str(p["date_intervention"]),
                        "Type": p["type"],
                        "Symptôme": p["symptome"],
                        "Compte rendu": p["compte_rendu"],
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
                    libelle="Une facture de réparation sur cette machine",
                    extrait={"Facture": f["facture_id"], "Date": str(f["date_facture"]), "Bon": f["intervention_id"], "Montant HT": f["montant_ht"]},
                )
            )
        if visite:
            preuves.append(
                Preuve(
                    fichier=visite["src_fichier"],
                    ligne=visite["src_ligne"],
                    table="planifiees",
                    cle=visite["planif_id"],
                    libelle="La visite déjà planifiée sur cette machine",
                    extrait={
                        "Visite": visite["planif_id"],
                        "Date": str(visite["date_prevue"]),
                        "Créneau": visite["creneau_prevu"],
                        "Technicien": visite["technicien_nom"] or visite["technicien"],
                        "Type": visite["type"],
                    },
                )
            )

        phrase_machine = f"{nombre(m['age_ans'], 1)} ans" if m["age_ans"] is not None else "âge inconnu"
        if m["charge_kg"] is not None:
            phrase_machine += f", {nombre(m['charge_kg'], 1)} kg de fluide"
            if m["teq_co2"] is not None:
                phrase_machine += f", soit {nombre(m['teq_co2'], 1)} tonnes équivalent CO2"
            if frequence:
                phrase_machine += f" ; contrôle d'étanchéité tous les {nombre(frequence)} mois"
        phrase_machine += "."
        technicien = (visite["technicien_nom"] or visite["technicien"]) if visite else None
        phrase_visite = (
            f"{technicien} passe chez vous le {date_fr(echeance)} : la pose peut se préparer à cette occasion, sans déplacement supplémentaire."
            if visite
            else "Dès votre accord, nous fixons la date de pose."
        )
        phrase_controle = (
            "Le contrôle d'étanchéité de cette machine est en retard : le remplacer règle aussi ce point."
            if m["controle_en_retard"]
            else ""
        )
        actions.append(
            Action(
                id=f"m2:{eq}",
                module="m2",
                type_action="devis_remplacement",
                titre=f"Proposer le remplacement de {eq} au R404A",
                resume=(
                    f"{nom} : {m['type_equipement'].lower()} au R404A, {len(liste)} dépannages en {r404a.FENETRE_PANNES_MOIS} mois "
                    f"({euros(reparations)} de réparations). Devis de remplacement à {euros(montant)} HT."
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
                echeance_libelle=f"Un technicien y passe le {date_fr(echeance)}" if echeance else None,
                score=score_final,
                regle_id="r404a.remplacement.pannes_repetees",
                calcul=[
                    LigneCalcul(
                        libelle=f"Prix médian des devis acceptés « {objet} » ({int(stat['n'])} devis)",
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
                    "type_machine": m["type_equipement"].lower(),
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
                    "objet_devis": objet,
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
        Indicateur(cle="machines_r404a", libelle="Machines au R404A", valeur=machines),
        Indicateur(cle="clients_r404a", libelle="Clients concernés", valeur=clients),
        Indicateur(cle="machines_pannes", libelle=f"Machines à {r404a.SEUIL_PANNES} pannes et plus en {r404a.FENETRE_PANNES_MOIS} mois", valeur=n),
        Indicateur(cle="clients_pannes", libelle="Clients concernés par ces machines", valeur=c),
        Indicateur(cle="rdv_semaine_r404a", libelle="Rendez-vous de la semaine sur une machine au R404A", valeur=rdv),
        Indicateur(cle="signature_rapide", libelle=f"Devis de remplacement signés, envoyés en {r404a.DELAI_RAPIDE_JOURS} jours ou moins", valeur=round(rapide * 100, 1), unite="pourcent"),
        Indicateur(cle="signature_lente", libelle="Devis de remplacement signés, envoyés plus tard", valeur=round(lent * 100, 1), unite="pourcent"),
    ]
