"""Les gestes de terrain et les actions qu'ils créent dans la file du bureau.

Chaque geste écrit un événement `geste_terrain` (acteur `technicien:<id>`), puis, s'il y a lieu, un événement
`creee` portant l'action complète et un événement `redigee` portant le document gabarit. Les montants viennent
des règles (grille 2026) et du catalogue ; le modèle n'en fixe aucun.
"""

from __future__ import annotations

import statistics
from datetime import date, timedelta

from radar.api import schemas as s
from radar.contrats import Action, ConsigneRedaction, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre, remplir, type_en
from radar.journal import Journal
from radar.modules.m3_facturation import REDACTION as REDACTION_M3
from radar.modules.m3_facturation.detecteur import AGENCES, SOURCES, TYPES
from radar.redaction import document_gabarit
from radar.regles import tva
from radar.regles.facturation import DELAI_FACTURATION_JOURS, facturation_attendue
from radar.regles.score import score
from radar.terrain import fil, regles
from radar.terrain.schemas import GesteTerrain

REDACTION_DEVIS = ConsigneRedaction(
    type_document="devis",
    version="terrain-devis-v1",
    destinataire="{{client_nom}}",
    consigne=(
        "Write, in English, the cover letter for a replacement quote requested by the technician on the day of the visit. "
        "Recall the machine, its age, its recent breakdowns and, if the refrigerant is R404A, the servicing deadline. "
        "State the estimated amount excluding VAT, to be confirmed by the detailed quote. Six to ten lines."
    ),
    gabarit_objet="Replacement of your {{materiel}} — proposal",
    gabarit_corps=(
        "Dear Sir or Madam,\n\n"
        "During the visit on {{date_visite}}, our technician {{technicien}} inspected your {{materiel}}"
        "{{phrase_machine}}, which has needed {{pannes_24_mois}} call-outs in two years.\n"
        "{{phrase_fluide}}\n\n"
        "We recommend replacing it, for an estimated {{montant_ht}} excl. VAT, "
        "to be confirmed by the detailed quote.\n\n"
        "Kind regards,\n{{agence}}"
    ),
)


from radar.regles.marge import TAUX_MARGE_APRES_POSE


class GesteInvalide(Exception):
    """Le geste ne peut pas être appliqué (carte inconnue, pièce absente du catalogue…)."""


def nom_technicien(cur, technicien_id: str) -> str:
    r = cur.execute("SELECT prenom || ' ' || nom FROM salaries WHERE matricule = ?", [technicien_id]).fetchall()
    return r[0][0] if r else technicien_id


def resume(a: Action, statut: str = "a_valider") -> s.ActionResume:
    """Comme `_resume()` de radar/api/app.py, sans dépendre du registre des modules."""
    return s.ActionResume(
        **a.model_dump(include=set(s.ActionResume.model_fields) & set(Action.model_fields)),
        code_module=a.module.upper(),
        statut=statut,
        origine_document="gabarit",
        origine_terrain=True,
    )


def _preuve_planif(v: dict) -> Preuve:
    return Preuve(
        fichier=v["src_fichier"],
        ligne=v["src_ligne"],
        table="planifiees",
        cle=v["planif_id"],
        libelle="Scheduled visit",
        extrait={"Visit": v["planif_id"], "Date": str(fil._jour(v["date_prevue"])), "Slot": v["creneau_prevu"], "Type": v["type"], "Technician": v["technicien"]},
    )


def _preuve_journal(ev_id: int | None, technicien: str, quoi: str) -> Preuve:
    return Preuve(
        fichier="var/journal.sqlite",
        ligne=ev_id,
        table="journal",
        cle=f"evenement {ev_id}",
        libelle=f"Reported by {technicien} from the phone",
        extrait={"Report": quoi},
    )


def _pieces_catalogue(cur, pieces) -> list[dict]:
    if not pieces:
        return []
    refs = [p.ref_piece for p in pieces]
    cat = {r["ref"]: r for r in fil.lignes(cur, "SELECT * FROM catalogue WHERE ref IN (SELECT unnest(?::VARCHAR[]))", [refs])}
    inconnues = [r for r in refs if r not in cat]
    if inconnues:
        raise GesteInvalide(f"Part not in the catalogue: {', '.join(inconnues)}.")
    return [
        {"ref_piece": p.ref_piece, "designation": cat[p.ref_piece]["libelle"], "quantite": p.quantite, "prix_vente_ht": cat[p.ref_piece]["prix_vente_ht"], "_ligne": cat[p.ref_piece]}
        for p in pieces
    ]


def _action_facture(cur, v: dict, ident: str, type_facture: str, formule: str, pieces: list[dict], tech: str, note: str | None, ev_id: int | None, quoi: str) -> Action | None:
    jour = fil._jour(v["date_prevue"])
    site = regles.site_agence(v["agence"])
    calcul = facturation_attendue(site, type_facture, formule, regles.DUREE_PAR_DEFAUT_MIN, pieces)
    if calcul.total <= 0:
        return None
    echeance = jour + timedelta(days=DELAI_FACTURATION_JOURS)
    lignes_calcul = []
    for li in calcul.lignes:
        libelle = li.libelle
        if li.code == "main_oeuvre":
            libelle += f" — duration not entered: {regles.DUREE_PAR_DEFAUT_MIN} min by default"
        lignes_calcul.append(
            LigneCalcul(libelle=libelle, quantite=li.quantite, unite="h" if li.code == "main_oeuvre" else None, prix_unitaire=li.prix_unitaire, montant=li.montant, source=SOURCES.get(li.code))
        )
    preuves = [_preuve_planif(v)]
    for p in pieces:
        c = p["_ligne"]
        preuves.append(
            Preuve(fichier=c["src_fichier"], ligne=c["src_ligne"], table="catalogue", cle=c["ref"], libelle="Catalogue selling price", extrait={"Reference": c["ref"], "Description": c["libelle"], "Selling price excl. VAT": c["prix_vente_ht"]})
        )
    preuves.append(_preuve_journal(ev_id, tech, quoi))
    detail = "\n".join(f"- {li.libelle}: {nombre(li.quantite, 1 if li.quantite % 1 else 0)} × {euros(li.prix_unitaire)} = {euros(li.montant)}" for li in calcul.lignes)
    montant = calcul.total
    nom = v["client_nom"] or v["p_client_nom"] or v["client_ref"]
    libelle_type = TYPES.get(type_facture, type_facture)
    return Action(
        id=ident,
        module="m3",
        type_action="facture_a_emettre",
        titre=f"Invoice {libelle_type} {v['planif_id']} (field)",
        resume=f"Reported from the phone by {tech} on {date_fr(jour)} at {nom}. {calcul.regle}",
        site=site,
        client_id=v["client_ref"],
        client_nom=nom,
        machine_id=v["equipement_id"],
        technicien_id=v["technicien"],
        montant=montant,
        unite_montant="HT",
        nature_montant="ponctuel",
        probabilite=1.0,
        echeance=echeance,
        echeance_libelle="Six-week rule: after this date, the job can no longer be invoiced",
        score=score(montant, 1.0, echeance, jour, DELAI_FACTURATION_JOURS),
        regle_id=f"facturation.{'hors_contrat' if formule == 'HORS CONTRAT' else formule.lower()}.{type_facture}",
        calcul=lignes_calcul,
        preuves=preuves,
        faits={
            "numero_bon": v["planif_id"],
            "date_intervention": str(jour),
            "client_nom": nom,
            "client_id": v["client_ref"],
            "agence": AGENCES[site],
            "type_intervention": libelle_type,
            "materiel": " ".join(x for x in (type_en(v["type_equipement"]), v["marque"]) if x) or (v["equipement_id"] or "the equipment"),
            "technicien": tech,
            "compte_rendu_technicien": note,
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
            "date_limite_facturation": str(echeance),
        },
    )


def _objet_devis(type_equipement: str | None) -> str:
    return f"Remplacement {(type_equipement or 'équipement').lower()}"


def _action_devis(cur, v: dict, journal: Journal, tech: str, ev_id: int | None) -> Action:
    jour = fil._jour(v["date_prevue"])
    m = fil.valeurs_machine(v, fil.fiches_completees(journal))
    r404a = m.get("fluide") == regles.FLUIDE_A_REMPLACER
    module = "m2" if r404a else "m1"
    objet = _objet_devis(v["type_equipement"])
    acceptes = fil.lignes(cur, "SELECT * FROM devis WHERE objet = ? AND statut = 'accepte' AND montant_ht > 0 ORDER BY date_reponse DESC", [objet])
    if not acceptes:
        objet = "Remplacement équipement"
        acceptes = fil.lignes(cur, "SELECT * FROM devis WHERE objet = ? AND statut = 'accepte' AND montant_ht > 0 ORDER BY date_reponse DESC", [objet])
    montant = round(statistics.median(d["montant_ht"] for d in acceptes), 2)
    debut = fil.ajouter_mois(jour, -12)
    signes, envoyes = cur.execute(
        """SELECT count(*) FILTER (WHERE statut = 'accepte'), count(*) FROM devis
           WHERE objet LIKE 'Remplacement%' AND statut IN ('accepte', 'refuse', 'sans_reponse')
           AND date_envoi IS NOT NULL AND date_envoi - date_demande < ? AND date_demande >= ?""",
        [regles.DELAI_DEVIS_RAPIDE_JOURS, debut],
    ).fetchall()[0]
    proba = round(signes / envoyes, 3) if envoyes else 0.0
    contribution = round(montant * TAUX_MARGE_APRES_POSE, 2)
    pannes = fil.lignes(
        cur,
        """SELECT * FROM interventions WHERE equipement_id = ? AND type IN ('depannage', 'revisite') AND date_intervention >= ?
           ORDER BY date_intervention DESC""",
        [v["equipement_id"], fil.ajouter_mois(jour, -regles.FENETRE_PANNES_MOIS)],
    )
    age = fil.age_ans(m, jour)
    site = regles.site_agence(v["agence"])
    nom = v["client_nom"] or v["p_client_nom"] or v["client_ref"]
    materiel = (type_en(v["type_equipement"]) or "machine").lower()
    preuves = [_preuve_planif(v)]
    if v.get("m_fichier"):
        preuves.append(
            Preuve(
                fichier=v["m_fichier"], ligne=v["m_ligne"], table="machines", cle=v["equipement_id"], libelle="The machine",
                extrait={"Machine": v["equipement_id"], "Type": v["type_equipement"], "Brand": m.get("marque"), "Refrigerant": m.get("fluide"), "Commissioned": str(fil._jour(m.get("date_mise_en_service")) or "")},
            )
        )
    for p in pannes[:6]:
        preuves.append(
            Preuve(fichier=p["src_fichier"], ligne=p["src_ligne"], table="interventions", cle=p["intervention_id"], libelle="A recent breakdown on this machine",
                   extrait={"Job": p["intervention_id"], "Date": str(fil._jour(p["date_intervention"])), "Symptom": p["symptome"], "Fault code": p["code_panne"]})
        )
    for d in acceptes[:5]:
        preuves.append(
            Preuve(fichier=d["src_fichier"], ligne=d["src_ligne"], table="devis", cle=d["devis_id"], libelle="A comparable accepted quote",
                   extrait={"Quote": d["devis_id"], "Subject": d["objet"], "Amount excl. VAT": d["montant_ht"], "Answered": str(d["date_reponse"] or "")})
        )
    preuves.append(_preuve_journal(ev_id, tech, "“Done, send the quote”"))
    phrase_fluide = (
        "It runs on R404A, which can no longer be serviced after {{fin_entretien_r404a}}." if r404a else ""
    )
    faits = {
        "client_nom": nom,
        "client_id": v["client_ref"],
        "agence": AGENCES[site],
        "date_visite": str(jour),
        "technicien": tech,
        "materiel": materiel,
        "marque": m.get("marque"),
        "age_ans": age,
        "fluide": m.get("fluide"),
        "pannes_24_mois": len(pannes),
        "fin_entretien_r404a": str(regles.FIN_ENTRETIEN_R404A) if r404a else None,
        "montant_ht": montant,
        "devis_comparables": len(acceptes),
        "taux_signature_pct": round(proba * 100, 1),
    }
    faits["phrase_fluide"] = remplir(phrase_fluide, faits) if r404a else ""
    morceaux = [x for x in (m.get("marque"), f"commissioned {age} years ago" if age is not None else None) if x]
    faits["phrase_machine"] = f" ({', '.join(morceaux)})" if morceaux else ""
    return Action(
        id=f"{module}:terrain:{v['planif_id']}",
        module=module,
        type_action="devis_remplacement",
        titre=f"Replacement quote: {materiel} {m.get('marque') or ''}".strip() + (" (R404A)" if r404a else ""),
        resume=f"Requested on site by {tech} on {date_fr(jour)} at {nom}: the quote goes out the same day.",
        site=site,
        client_id=v["client_ref"],
        client_nom=nom,
        machine_id=v["equipement_id"],
        technicien_id=v["technicien"],
        montant=montant,
        unite_montant="HT",
        nature_montant="ponctuel",
        contribution_resultat=contribution,
        probabilite=proba,
        echeance=jour,
        echeance_libelle="The quote goes out on the day of the visit",
        score=score(contribution, proba, jour, jour),
        regle_id=f"terrain.devis_remplacement.{'r404a' if r404a else 'machine'}",
        calcul=[
            LigneCalcul(libelle=f"Median price of {len(acceptes)} accepted “{objet}” quotes", montant=montant, source="table devis"),
        ],
        preuves=preuves,
        faits=faits,
    )


def appliquer(cur, journal: Journal, g: GesteTerrain) -> s.ReponseGeste:
    v = fil.planifiee(cur, g.planif_id)
    if v is None:
        raise GesteInvalide("This job does not exist.")
    tech = nom_technicien(cur, g.technicien_id)
    acteur = f"technicien:{g.technicien_id}"
    jour = fil._jour(v["date_prevue"])
    pieces = _pieces_catalogue(cur, g.pieces)
    if g.type in ("compte_rendu", "piece_posee") and not pieces and not (g.note or "").strip():
        raise GesteInvalide("Nothing to save: add at least one part or a report.")

    ident: str | None = None
    if g.type in ("compte_rendu", "piece_posee") and pieces:
        ident = f"m3:terrain:{g.planif_id}"
    elif g.type == "devis_demande":
        if not v["equipement_id"]:
            raise GesteInvalide("No machine on this job, so no replacement quote is possible.")
        m = fil.valeurs_machine(v, fil.fiches_completees(journal))
        ident = f"{'m2' if m.get('fluide') == regles.FLUIDE_A_REMPLACER else 'm1'}:terrain:{g.planif_id}"
    contrat = fil.contrat_actif(cur, v["client_ref"], jour)
    formule = contrat["formule"] if contrat else "HORS CONTRAT"
    if g.type == "controle_fait" and contrat is None:
        ident = f"m3:terrain-ctrl:{g.planif_id}"

    libelle = fil.LIBELLES_GESTES[g.type]
    if pieces:
        libelle += " : " + ", ".join(f"{p['quantite']} × {p['ref_piece']}" for p in pieces)
    ev = journal.ajouter(
        "geste_terrain",
        ident,
        acteur,
        {
            "planif_id": g.planif_id,
            "type": g.type,
            "libelle": libelle,
            "technicien_id": g.technicien_id,
            "note": g.note,
            "pieces": [{"ref_piece": p["ref_piece"], "quantite": p["quantite"]} for p in pieces],
            "action_id": ident,
        },
    )

    action: Action | None = None
    consigne = REDACTION_M3
    if g.type in ("compte_rendu", "piece_posee") and pieces:
        type_facture = v["type"] if v["type"] in ("depannage", "revisite") else "depannage"
        quoi = "Parts fitted: " + ", ".join(f"{p['quantite']} × {p['ref_piece']}" for p in pieces) + (f". Report: {g.note}" if g.note else "")
        action = _action_facture(cur, v, ident, type_facture, formule, pieces, tech, g.note, ev.id, quoi)
    elif g.type == "devis_demande":
        action = _action_devis(cur, v, journal, tech, ev.id)
        consigne = REDACTION_DEVIS
    elif g.type == "controle_fait":
        journal.ajouter(
            "machine_completee",
            None,
            acteur,
            {"equipement_id": v["equipement_id"], "planif_id": g.planif_id, "valeurs": {"dernier_controle": str(jour)}, "source": f"leak check done by {tech}"},
        )
        if ident:
            action = _action_facture(cur, v, ident, "controle_etancheite", "HORS CONTRAT", [], tech, g.note, ev.id, "Leak check done")

    if action is not None:
        journal.ajouter("creee", action.id, acteur, {"action": action.model_dump(mode="json"), "planif_id": g.planif_id})
        journal.ajouter("redigee", action.id, "radar", {"document": document_gabarit(action, consigne).model_dump(mode="json")})
    geste = s.GesteFait(type=g.type, libelle=libelle, horodatage=ev.horodatage, action_id=action.id if action else None)
    return s.ReponseGeste(geste=geste, action=resume(action, journal.statut(action.id)) if action else None)


def jour_visite(v: dict) -> date:
    return fil._jour(v["date_prevue"])
