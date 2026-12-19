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
from radar.formats import euros, nombre, remplir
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
        "Rédige le courrier qui accompagne un devis de remplacement demandé par le technicien le jour de sa visite. "
        "Rappelle la machine, son âge, ses pannes récentes et, si le fluide est le R404A, l'échéance d'entretien. "
        "Annonce le montant estimé hors taxes, à confirmer par le devis détaillé. Six à dix lignes."
    ),
    gabarit_objet="Remplacement de votre {{materiel}} — proposition",
    gabarit_corps=(
        "Madame, Monsieur,\n\n"
        "Lors de sa visite du {{date_visite}}, notre technicien {{technicien}} a examiné votre {{materiel}} "
        "({{marque}}, mise en service il y a {{age_ans}} ans), qui a connu {{pannes_24_mois}} interventions en deux ans.\n"
        "{{phrase_fluide}}\n\n"
        "Nous vous proposons son remplacement, pour un montant estimé à {{montant_ht}} hors taxes, "
        "à confirmer par le devis détaillé.\n\n"
        "Cordialement,\n{{agence}}"
    ),
)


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
        libelle="La visite planifiée",
        extrait={"Visite": v["planif_id"], "Date": str(fil._jour(v["date_prevue"])), "Créneau": v["creneau_prevu"], "Type": v["type"], "Technicien": v["technicien"]},
    )


def _preuve_journal(ev_id: int | None, technicien: str, quoi: str) -> Preuve:
    return Preuve(
        fichier="var/journal.sqlite",
        ligne=ev_id,
        table="journal",
        cle=f"evenement {ev_id}",
        libelle=f"Déclaré par {technicien} depuis son téléphone",
        extrait={"Déclaration": quoi},
    )


def _pieces_catalogue(cur, pieces) -> list[dict]:
    if not pieces:
        return []
    refs = [p.ref_piece for p in pieces]
    cat = {r["ref"]: r for r in fil.lignes(cur, "SELECT * FROM catalogue WHERE ref IN (SELECT unnest(?::VARCHAR[]))", [refs])}
    inconnues = [r for r in refs if r not in cat]
    if inconnues:
        raise GesteInvalide(f"Pièce absente du catalogue : {', '.join(inconnues)}.")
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
            libelle += f" — durée non saisie : {regles.DUREE_PAR_DEFAUT_MIN} min par défaut"
        lignes_calcul.append(
            LigneCalcul(libelle=libelle, quantite=li.quantite, unite="h" if li.code == "main_oeuvre" else None, prix_unitaire=li.prix_unitaire, montant=li.montant, source=SOURCES.get(li.code))
        )
    preuves = [_preuve_planif(v)]
    for p in pieces:
        c = p["_ligne"]
        preuves.append(
            Preuve(fichier=c["src_fichier"], ligne=c["src_ligne"], table="catalogue", cle=c["ref"], libelle="Prix de vente au catalogue", extrait={"Référence": c["ref"], "Désignation": c["libelle"], "Prix de vente HT": c["prix_vente_ht"]})
        )
    preuves.append(_preuve_journal(ev_id, tech, quoi))
    detail = "\n".join(f"- {li.libelle} : {nombre(li.quantite, 1 if li.quantite % 1 else 0)} × {euros(li.prix_unitaire)} = {euros(li.montant)}" for li in calcul.lignes)
    montant = calcul.total
    nom = v["client_nom"] or v["p_client_nom"] or v["client_ref"]
    libelle_type = TYPES.get(type_facture, type_facture)
    return Action(
        id=ident,
        module="m3",
        type_action="facture_a_emettre",
        titre=f"Facturer le {libelle_type} {v['planif_id']} (terrain)",
        resume=f"Déclaré depuis le téléphone par {tech} le {jour.strftime('%d/%m/%Y')} chez {nom}. {calcul.regle}",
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
        echeance_libelle="Règle des six semaines : après cette date, l'intervention n'est plus facturée",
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
            "materiel": " ".join(x for x in (v["type_equipement"], v["marque"]) if x) or (v["equipement_id"] or "le matériel"),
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
    contribution = round(montant * regles.MARGE_APRES_POSE_ESTIMEE, 2)
    pannes = fil.lignes(
        cur,
        """SELECT * FROM interventions WHERE equipement_id = ? AND type IN ('depannage', 'revisite') AND date_intervention >= ?
           ORDER BY date_intervention DESC""",
        [v["equipement_id"], fil.ajouter_mois(jour, -regles.FENETRE_PANNES_MOIS)],
    )
    age = fil.age_ans(m, jour)
    site = regles.site_agence(v["agence"])
    nom = v["client_nom"] or v["p_client_nom"] or v["client_ref"]
    materiel = (v["type_equipement"] or "machine").lower()
    preuves = [_preuve_planif(v)]
    if v.get("m_fichier"):
        preuves.append(
            Preuve(
                fichier=v["m_fichier"], ligne=v["m_ligne"], table="machines", cle=v["equipement_id"], libelle="La machine",
                extrait={"Machine": v["equipement_id"], "Type": v["type_equipement"], "Marque": m.get("marque"), "Fluide": m.get("fluide"), "Mise en service": str(fil._jour(m.get("date_mise_en_service")) or "")},
            )
        )
    for p in pannes[:6]:
        preuves.append(
            Preuve(fichier=p["src_fichier"], ligne=p["src_ligne"], table="interventions", cle=p["intervention_id"], libelle="Une panne récente sur cette machine",
                   extrait={"Bon": p["intervention_id"], "Date": str(fil._jour(p["date_intervention"])), "Symptôme": p["symptome"], "Code panne": p["code_panne"]})
        )
    for d in acceptes[:5]:
        preuves.append(
            Preuve(fichier=d["src_fichier"], ligne=d["src_ligne"], table="devis", cle=d["devis_id"], libelle="Un devis comparable accepté",
                   extrait={"Devis": d["devis_id"], "Objet": d["objet"], "Montant HT": d["montant_ht"], "Réponse": str(d["date_reponse"] or "")})
        )
    preuves.append(_preuve_journal(ev_id, tech, "« C'est fait, lance le devis »"))
    phrase_fluide = (
        "Elle fonctionne au R404A, dont l'entretien ne sera plus possible après le {{fin_entretien_r404a}}." if r404a else ""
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
    return Action(
        id=f"{module}:terrain:{v['planif_id']}",
        module=module,
        type_action="devis_remplacement",
        titre=f"Devis de remplacement : {materiel} {m.get('marque') or ''}".strip() + (" au R404A" if r404a else ""),
        resume=f"Demandé par {tech} sur place le {jour.strftime('%d/%m/%Y')} chez {nom} : le devis part le jour même.",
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
        echeance_libelle="Le devis part le jour de la visite",
        score=score(contribution, proba, jour, jour),
        regle_id=f"terrain.devis_remplacement.{'r404a' if r404a else 'machine'}",
        calcul=[
            LigneCalcul(libelle=f"Prix médian de {len(acceptes)} devis acceptés « {objet} »", montant=montant, source="table devis"),
            LigneCalcul(libelle="Marge après pose estimée", quantite=regles.MARGE_APRES_POSE_ESTIMEE, prix_unitaire=montant, montant=contribution, source="docs/RADAR.md, section 5"),
            LigneCalcul(libelle=f"Taux de signature des devis envoyés en moins de {regles.DELAI_DEVIS_RAPIDE_JOURS} jours ({signes} sur {envoyes}, 12 mois)", montant=round(contribution * proba, 2), source="table devis"),
        ],
        preuves=preuves,
        faits=faits,
    )


def appliquer(cur, journal: Journal, g: GesteTerrain) -> s.ReponseGeste:
    v = fil.planifiee(cur, g.planif_id)
    if v is None:
        raise GesteInvalide("Cette intervention n'existe pas.")
    tech = nom_technicien(cur, g.technicien_id)
    acteur = f"technicien:{g.technicien_id}"
    jour = fil._jour(v["date_prevue"])
    pieces = _pieces_catalogue(cur, g.pieces)
    if g.type in ("compte_rendu", "piece_posee") and not pieces and not (g.note or "").strip():
        raise GesteInvalide("Rien à enregistrer : ajouter au moins une pièce ou un compte rendu.")

    ident: str | None = None
    if g.type in ("compte_rendu", "piece_posee") and pieces:
        ident = f"m3:terrain:{g.planif_id}"
    elif g.type == "devis_demande":
        if not v["equipement_id"]:
            raise GesteInvalide("Aucune machine sur cette intervention : pas de devis de remplacement possible.")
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
        quoi = "Pièces posées : " + ", ".join(f"{p['quantite']} × {p['ref_piece']}" for p in pieces) + (f". Compte rendu : {g.note}" if g.note else "")
        action = _action_facture(cur, v, ident, type_facture, formule, pieces, tech, g.note, ev.id, quoi)
    elif g.type == "devis_demande":
        action = _action_devis(cur, v, journal, tech, ev.id)
        consigne = REDACTION_DEVIS
    elif g.type == "controle_fait":
        journal.ajouter(
            "machine_completee",
            None,
            acteur,
            {"equipement_id": v["equipement_id"], "planif_id": g.planif_id, "valeurs": {"dernier_controle": str(jour)}, "source": f"contrôle d'étanchéité fait par {tech}"},
        )
        if ident:
            action = _action_facture(cur, v, ident, "controle_etancheite", "HORS CONTRAT", [], tech, g.note, ev.id, "Contrôle d'étanchéité fait")

    if action is not None:
        journal.ajouter("creee", action.id, acteur, {"action": action.model_dump(mode="json"), "planif_id": g.planif_id})
        journal.ajouter("redigee", action.id, "radar", {"document": document_gabarit(action, consigne).model_dump(mode="json")})
    geste = s.GesteFait(type=g.type, libelle=libelle, horodatage=ev.horodatage, action_id=action.id if action else None)
    return s.ReponseGeste(geste=geste, action=resume(action, journal.statut(action.id)) if action else None)


def jour_visite(v: dict) -> date:
    return fil._jour(v["date_prevue"])
