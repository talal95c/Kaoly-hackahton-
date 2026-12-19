"""Routes du parcours de démo (/api/demo) : chaque chiffre affiché par les cinq chapitres vient d'ici.

Rien n'est écrit à la main : les sources et leurs lignes sont comptées dans le socle, les marchés sont la somme
des actions des modules (contribution × probabilité), le parc R404A est requêté, le script d'appel est composé
par le code à partir des faits de l'action M2. « Rejouer la démo » ajoute un événement au journal (ajout seul).
"""

from __future__ import annotations

import asyncio
import json
from datetime import date, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response, StreamingResponse

from radar import config
from radar.demo import etats, prechauffe
from radar.formats import date_fr, euros
from radar.registre import modules
from radar.terrain.regles import FIN_ENTRETIEN_R404A

routeur = APIRouter(prefix="/api/demo", tags=["démo"])

DEMO_PLANIF = "PLAN-2026-0023"
DEMO_TECHNICIEN = "E062"
DEMO_MACHINE = "EQ-207240"
NOTE_VOCALE_TEST = Path(__file__).parent / "note_vocale_test.wav"

# Les exports tels qu'ils s'appellent chez Brévane (outil d'origine, agence).
_SOURCES = {
    "data/crm/clients_idf_sellsy.csv": ("Clients", "Sellsy", "Paris"),
    "data/crm/clients_lyon_ebp.csv": ("Clients", "EBP", "Lyon"),
    "data/finance/factures_idf_sage.csv": ("Factures", "Sage", "Paris"),
    "data/finance/factures_lyon_ebp.csv": ("Factures", "EBP", "Lyon"),
    "data/interventions/interventions_idf.csv": ("Interventions", "appli terrain", "Paris"),
    "data/interventions/interventions_lyon.csv": ("Interventions", "bons papier ressaisis", "Lyon"),
    "data/interventions/interventions_planifiees.csv": ("Planning de la semaine", "dispatch", "Paris et Lyon"),
    "data/interventions/pieces_utilisees.csv": ("Pièces posées", "appli terrain", "Paris et Lyon"),
    "data/parc/parc_equipements.csv": ("Parc de machines", "export parc", "Paris et Lyon"),
    "data/contrats/contrats_maintenance.csv": ("Contrats de maintenance", "export contrats", "Paris et Lyon"),
    "data/commerce/devis.csv": ("Devis", "export commercial", "Paris et Lyon"),
    "data/stock/catalogue_pieces.csv": ("Catalogue de pièces", "stock", "Paris et Lyon"),
}
_TABLES_SOURCES = ("clients", "machines", "contrats", "interventions", "factures", "pieces_posees", "devis", "catalogue", "planifiees")
_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
_JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]


def _etat(requete: Request):
    return requete.app.state.etat


def _indicateurs(cur, ident: str) -> dict[str, float]:
    mod = modules().get(ident)
    if mod is None or not mod.indicateurs:
        return {}
    return {i.cle: i.valeur for i in mod.indicateurs(cur, config.date_reference())}


def _entretien(ident: str) -> dict | None:
    mod = modules().get(ident)
    if mod is None or mod.manifeste.entretien is None:
        return None
    return mod.manifeste.entretien.model_dump()


# ---------------------------------------------------------------- chapitre 2 : l'intégration
@routeur.get("/integration")
def integration(requete: Request) -> dict:
    cur = _etat(requete).curseur()
    union = " UNION ALL ".join(f"SELECT src_fichier, count(*) AS n FROM {t} GROUP BY 1" for t in _TABLES_SOURCES)
    lignes = dict(cur.execute(f"SELECT src_fichier, sum(n) FROM ({union}) GROUP BY 1").fetchall())
    sources = [
        {"fichier": f.split("/")[-1], "contenu": c, "outil": o, "agence": a, "lignes": int(lignes.get(f, 0))}
        for f, (c, o, a) in _SOURCES.items()
        if lignes.get(f)
    ]
    meta = dict(cur.execute("SELECT objet, lignes FROM socle_meta").fetchall())
    execs = [json.loads(j) for (j,) in cur.execute("SELECT json FROM executions").fetchall()]
    execs.sort(key=lambda x: x.get("debut") or "", reverse=True)
    derniere = [(execs[0].get("lignes_lues"), execs[0].get("duree_ms"))] if execs else []
    return {
        "sources": sources,
        "echanges": {k: int(meta.get(k, 0)) for k in ("appels", "courriels", "teams")},
        "lignes_lues": int(derniere[0][0]) if derniere else sum(s["lignes"] for s in sources),
        "duree_ms": int(derniere[0][1]) if derniere else None,
        "clients": int(cur.execute("SELECT count(*) FROM clients").fetchall()[0][0]),
        "machines": int(cur.execute("SELECT count(*) FROM machines").fetchall()[0][0]),
        "interventions": int(cur.execute("SELECT count(*) FROM interventions").fetchall()[0][0]),
        "date_reference": config.date_reference().isoformat(),
    }


# ---------------------------------------------------------------- chapitre 3 : le fil d'un devis
def _etapes(journal, planif: str) -> tuple[list[dict], str | None, str | None]:
    """La frise du dossier, lue dans le journal (depuis le dernier « Rejouer la démo »)."""
    gestes = [e for e in journal.evenements(type="geste_terrain") if e.donnees.get("planif_id") == planif]
    devis_id = next((f"{m}:terrain:{planif}" for m in ("m2", "m1") if journal.evenements(action_id=f"{m}:terrain:{planif}", type="creee")), None)
    facture_id = f"m3:terrain:{planif}" if journal.evenements(action_id=f"m3:terrain:{planif}", type="creee") else None

    def premier(action_id: str | None, types: tuple[str, ...]):
        if not action_id:
            return None
        evs = [e for e in journal.evenements(action_id=action_id) if e.type in types]
        return evs[0].horodatage.isoformat() if evs else None

    terrain = gestes[0].horodatage.isoformat() if gestes else None
    etapes = [
        {"cle": "terrain", "libelle": "Sur place", "fait_le": terrain},
        {"cle": "demande", "libelle": "Demande", "fait_le": premier(devis_id, ("creee",))},
        {"cle": "devis", "libelle": "Devis rédigé", "fait_le": premier(devis_id, ("redigee",))},
        {"cle": "validation", "libelle": "Validé", "fait_le": premier(devis_id, ("validee",))},
        {"cle": "envoi", "libelle": "Envoyé", "fait_le": premier(devis_id, ("deposee",))},
    ]
    return etapes, devis_id, facture_id


@routeur.get("/devis")
def devis(requete: Request) -> dict:
    e = _etat(requete)
    cur = e.curseur()
    ind = _indicateurs(cur, "m1")
    v = cur.execute(
        """SELECT p.planif_id, p.date_prevue, p.creneau_prevu, p.client_nom, p.equipement_id, s.prenom || ' ' || s.nom,
                  m.type_equipement, m.marque, m.fluide, m.age_ans
           FROM planifiees p LEFT JOIN salaries s ON s.matricule = p.technicien LEFT JOIN machines m USING (equipement_id)
           WHERE p.planif_id = ?""",
        [DEMO_PLANIF],
    ).fetchall()
    if not v:
        raise HTTPException(404, "Le dossier de démo est introuvable dans le planning.")
    p = v[0]
    etapes, devis_id, facture_id = _etapes(e.journal, DEMO_PLANIF)
    gestes = [g for g in e.journal.evenements(type="geste_terrain") if g.donnees.get("planif_id") == DEMO_PLANIF]
    dit = next((g.donnees.get("note") or g.donnees.get("transcription") for g in reversed(gestes) if g.donnees.get("note") or g.donnees.get("transcription")), None)
    metier = cur.execute("SELECT poste FROM salaries WHERE matricule = ?", [DEMO_TECHNICIEN]).fetchall()
    evenement = None
    if gestes:
        evenement = {
            "technicien_nom": p[5],
            "metier": (metier[0][0] if metier else None),
            "ou": f"la {(p[6] or 'machine').lower()}, chez {p[3]}",
            "dit": dit,
            "gestes": [g.donnees.get("libelle") for g in gestes if g.donnees.get("libelle")],
            "horodatage": gestes[-1].horodatage.isoformat(),
        }
    return {
        "evenement_terrain": evenement,
        "citation": _entretien("m1"),
        "mesures": {
            "part_devis_rapides_pct": ind.get("part_devis_rapides"),
            "delai_median_envoi_jours": ind.get("delai_median_envoi"),
            "signature_rapide_pct": ind.get("signature_rapide"),
            "signature_lente_pct": ind.get("signature_lente"),
            "source": "data/commerce/devis.csv, 12 derniers mois, mesuré par le module M1",
        },
        "dossier": {
            "planif_id": p[0],
            "date": p[1].isoformat() if hasattr(p[1], "isoformat") else str(p[1]),
            "creneau": p[2],
            "client_nom": p[3],
            "machine_id": p[4],
            "technicien_id": DEMO_TECHNICIEN,
            "technicien_nom": p[5],
            "machine": " ".join(x for x in (p[6], p[7]) if x),
            "fluide": p[8],
            "age_ans": float(p[9]) if p[9] is not None else None,
        },
        "etapes": etapes,
        "devis_action_id": devis_id,
        "facture_action_id": facture_id,
    }


@routeur.get("/devis/etats")
def devis_etats(requete: Request) -> dict:
    """L'onglet Devis de la présidente : le devis de la démo en premier, puis les derniers devis de l'export."""
    e = _etat(requete)
    _, devis_id, _ = _etapes(e.journal, DEMO_PLANIF)
    return etats.devis_etats(e, devis_id)


# ---------------------------------------------------------------- chapitre 4 : le marché R404A
def _creneaux(cur, site: str) -> tuple[str, list[dict]]:
    """Le mois le plus creux de l'historique (dépannages et préventives, moyenne par mois calendaire),
    et deux demi-journées dans ce mois, après la date de référence."""
    rows = cur.execute(
        """SELECT month(date_intervention) AS m, count(*) / count(DISTINCT year(date_intervention)) AS n
           FROM interventions WHERE site = ? AND date_intervention < date_trunc('month', ?::DATE)
           GROUP BY 1 ORDER BY 2""",
        [site, config.date_reference()],
    ).fetchall()
    ref = config.date_reference()
    # Le mois en cours est exclu : on pose dans un mois à venir.
    mois = int(next(m for m, _ in rows if int(m) != ref.month))
    annee = ref.year if mois > ref.month else ref.year + 1
    jour = date(annee, mois, 1)
    choisis: list[dict] = []
    while len(choisis) < 2:
        if jour.weekday() in (1, 3):  # mardi, jeudi : jours sans astreinte de dépannage du lundi
            moment = "matin" if not choisis else "après-midi"
            choisis.append({"date": jour.isoformat(), "libelle": f"{_JOURS[jour.weekday()]} {date_fr(jour)}, {moment}"})
        jour += timedelta(days=1)
    return _MOIS[mois - 1], choisis


def _proposition(cur) -> dict | None:
    r = cur.execute(
        """SELECT a.json FROM actions a JOIN planifiees p ON p.equipement_id = a.machine_id
           WHERE a.module = 'm2' AND a.machine_id <> ? ORDER BY a.score DESC LIMIT 1""",
        [DEMO_MACHINE],
    ).fetchall()
    if not r:
        return None
    a = json.loads(r[0][0])
    f = a["faits"]
    mois_creux, creneaux = _creneaux(cur, a["site"])
    script = (
        f"Bonjour, ici {f['agence']}. Je vous appelle au sujet de votre {f['type_machine']} {f['marque']}. "
        f"Elle fonctionne au R404A, un fluide que le règlement européen 2024/573 ne permet plus d'entretenir "
        f"qu'avec du fluide recyclé, et plus du tout après le {date_fr(date.fromisoformat(f["date_fin_recyclage"]))}. "
        f"Elle a eu {f['nombre_pannes_24m']} pannes en deux ans, pour {euros(f['montant_reparations_24m'])} de réparations. "
        f"Nous vous proposons son remplacement, autour de {euros(f['montant_ht'])} hors taxes, au prix médian "
        f"des {f['nombre_devis_acceptes']} remplacements comparables que nos clients ont acceptés. "
        f"Nous pouvons la poser {creneaux[0]['libelle']} ou {creneaux[1]['libelle']}. Lequel vous convient le mieux ?"
    )
    return {
        "action_id": a["id"],
        "client_nom": a["client_nom"],
        "machine": f"{f['type_machine']} {f['marque']}",
        "machine_id": a["machine_id"],
        "pannes_24_mois": f["nombre_pannes_24m"],
        "montant_ht": a["montant"],
        "visite": (f"{f['visite_technicien']} y passe le {date_fr(date.fromisoformat(f['visite_date']))}." if f.get("visite_date") else None),
        "mois_creux": mois_creux,
        "creneaux": creneaux,
        "script": script,
        "preuves": [{"fichier": p["fichier"], "ligne": p.get("ligne"), "libelle": p["libelle"]} for p in a["preuves"][:4]],
    }


@routeur.get("/r404a")
def r404a(requete: Request) -> dict:
    cur = _etat(requete).curseur()
    ind = _indicateurs(cur, "m2")
    mod = modules().get("m2")
    villes = cur.execute(
        """SELECT c.ville, c.code_postal, count(*) AS n FROM machines m JOIN clients c USING (client_id)
           WHERE m.fluide = 'R404A' AND c.ville IS NOT NULL GROUP BY 1, 2 ORDER BY n DESC LIMIT 6"""
    ).fetchall()
    tournees = cur.execute(
        """SELECT p.date_prevue, p.client_nom, m.type_equipement, s.prenom || ' ' || s.nom
           FROM planifiees p JOIN machines m USING (equipement_id) LEFT JOIN salaries s ON s.matricule = p.technicien
           WHERE m.fluide = 'R404A' ORDER BY p.date_prevue, p.creneau_prevu"""
    ).fetchall()
    saison = cur.execute(
        """SELECT month(date_intervention) AS m, count(*) / count(DISTINCT year(date_intervention)) AS n
           FROM interventions WHERE date_intervention < date_trunc('month', ?::DATE) GROUP BY 1 ORDER BY 2 LIMIT 3""",
        [config.date_reference()],
    ).fetchall()
    return {
        "regle": mod.manifeste.regle if mod else None,
        "citation": _entretien("m2"),
        "machines_r404a": ind.get("machines_r404a"),
        "clients_r404a": ind.get("clients_r404a"),
        "machines_pannes": ind.get("machines_pannes"),
        "signature_rapide_pct": ind.get("signature_rapide"),
        "signature_lente_pct": ind.get("signature_lente"),
        "fin_entretien": FIN_ENTRETIEN_R404A.isoformat(),
        "villes": [{"ville": v, "code_postal": cp, "machines": int(n)} for v, cp, n in villes],
        "tournees": {
            "total": len(tournees),
            "exemples": [
                {"date": d.isoformat() if hasattr(d, "isoformat") else str(d), "client_nom": c, "machine": t, "technicien": s}
                for d, c, t, s in tournees[:4]
            ],
        },
        "mois_creux": [{"mois": _MOIS[int(m) - 1], "interventions_par_mois": int(n)} for m, n in saison],
        "parc_par_cp": etats.parc_par_cp(cur),
        **etats.plan_remplacement(cur, int(ind.get("machines_r404a") or 0), FIN_ENTRETIEN_R404A, {int(m) for m, _ in saison}),
        "proposition": _proposition(cur),
    }


@routeur.get("/r404a/voix", responses={200: {"content": {"audio/wav": {}}}})
def r404a_voix(requete: Request) -> Response:
    """Le script d'appel lu à voix haute (aperçu : rien n'est appelé ni envoyé)."""
    from radar.terrain import ia

    e = _etat(requete)
    prop = _proposition(e.curseur())
    if prop is None:
        raise HTTPException(404, "Aucune proposition R404A sur les tournées de la semaine.")
    try:
        audio, mime, cache, _ = ia.synthetiser(e.journal, prop["script"])
    except ia.IAIndisponible as err:
        raise HTTPException(503, str(err)) from err
    return Response(audio, media_type=mime, headers={"X-Radar-Cache": "oui" if cache else "non"})


# ---------------------------------------------------------------- chapitre 5 : le résumé
_LIBELLES = {
    "geste_terrain": lambda e: e.donnees.get("libelle") or "Geste du technicien",
    "machine_completee": lambda e: "Fiche machine complétée par la photo de la plaque",
    "creee": lambda e: f"Action créée : {e.donnees.get('action', {}).get('titre', '')}".rstrip(" :"),
    "redigee": lambda e: "Document rédigé par Radar et vérifié" if e.donnees.get("document", {}).get("origine") == "ia" else "Document préparé",
    "validee": lambda e: "Validé par le bureau",
    "deposee": lambda e: "Déposé dans les envoyés de démonstration (rien n'est parti)",
}


def _marches(cur) -> list[dict]:
    rows = dict(
        (m, (int(n), float(a or 0)))
        for m, n, a in cur.execute(
            "SELECT module, count(*), sum(contribution * probabilite) FROM actions WHERE module IN ('m1', 'm2') GROUP BY 1"
        ).fetchall()
    )
    libelles = {"m1": "Les devis qui partent à temps", "m2": "Le remplacement du parc R404A"}
    return [
        {"module": m, "libelle": libelles[m], "actions": rows[m][0], "resultat_attendu": round(rows[m][1], 2)}
        for m in ("m1", "m2")
        if m in rows
    ]


@routeur.get("/marches")
def marches(requete: Request) -> dict:
    ms = _marches(_etat(requete).curseur())
    return {
        "marches": ms,
        "total": round(sum(m["resultat_attendu"] for m in ms), 2),
        "definition": "Somme, sur les actions préparées par Radar, de la marge après pose multipliée par la probabilité de signature mesurée.",
    }


@routeur.get("/resume")
def resume(requete: Request) -> dict:
    e = _etat(requete)
    cur = e.curseur()
    ind = _indicateurs(cur, "m3")
    faits = []
    for ev in e.journal.evenements():
        if ev.id <= e.journal.coupure() or ev.type not in _LIBELLES:
            continue
        # Ce qui vient d'être fait pendant la démo : le dossier de terrain et les décisions du bureau, pas les brouillons de la nuit.
        if not (":terrain:" in (ev.action_id or "") or ev.type in ("geste_terrain", "machine_completee")):
            continue
        faits.append({"horodatage": ev.horodatage.isoformat(), "libelle": _LIBELLES[ev.type](ev), "acteur": ev.acteur})
    return {
        "marches": marches(requete),
        "pendant_la_demo": faits[-12:],
        "m3": {
            "encore_facturables": ind.get("encore_facturables"),
            "montant_encore_facturable": ind.get("montant_encore_facturable"),
            "perdues_lyon": ind.get("perdues_lyon"),
            "montant_perdu_lyon": ind.get("montant_perdu_lyon"),
            "citation": _entretien("m3"),
        },
    }


# ---------------------------------------------------------------- relais et répétition
_SUIVIS = ("geste_terrain", "machine_completee", "creee", "redigee", "validee", "deposee", "demo_rejouee")


@routeur.get("/flux")
async def flux(requete: Request, depuis: int = 0) -> StreamingResponse:
    """Flux SSE des événements du journal : la carte du fil apparaît quand le technicien a fait son geste."""
    journal = _etat(requete).journal

    async def generer():
        dernier = depuis
        yield "retry: 2000\n\n"
        attente = 0
        while not await requete.is_disconnected():
            nouveaux = [ev for ev in journal.evenements() if ev.id > dernier and ev.type in _SUIVIS] if dernier else []
            if not dernier:
                tous = journal.evenements()
                dernier = tous[-1].id if tous else 0
                yield f"event: pret\ndata: {json.dumps({'id': dernier})}\n\n"
            for ev in nouveaux:
                dernier = max(dernier, ev.id)
                yield f"data: {json.dumps({'id': ev.id, 'type': ev.type, 'action_id': ev.action_id}, ensure_ascii=False)}\n\n"
            attente += 1
            if attente % 15 == 0:
                yield ": ping\n\n"
            await asyncio.sleep(1)

    return StreamingResponse(generer(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@routeur.post("/rejouer")
def rejouer(requete: Request) -> dict:
    """Remet le dossier de démo dans son état de départ : un événement de plus au journal, rien n'est effacé."""
    ev = _etat(requete).journal.ajouter("demo_rejouee", None, "demo", {"planif_id": DEMO_PLANIF})
    return {"coupure": ev.id, "horodatage": ev.horodatage.isoformat()}


@routeur.post("/demarrer")
def demarrer(requete: Request) -> dict:
    """Le bouton « Démo » : remet le dossier Opale à zéro (comme « Rejouer ») et préchauffe, en tâche de fond,
    la rédaction IA du devis et la voix du script R404A, pour que le parcours n'attende jamais un modèle."""
    e = _etat(requete)
    depart = rejouer(requete)
    try:
        devis_chaud = prechauffe.prechauffer_devis(e, DEMO_PLANIF, DEMO_TECHNICIEN)
    except Exception:  # noqa: BLE001
        devis_chaud = False
    try:
        prop = _proposition(e.curseur())
        voix_chaude = prechauffe.prechauffer_voix(e, prop["script"] if prop else None)
    except Exception:  # noqa: BLE001
        voix_chaude = False
    return {**depart, "prechauffe": {"devis": devis_chaud, "r404a": voix_chaude}}


@routeur.get("/note-vocale-test", responses={200: {"content": {"audio/wav": {}}}})
def note_vocale_test() -> Response:
    """Une note vocale enregistrée à l'avance, qui passe ensuite par la vraie dictée (secours si le micro ou la salle lâche)."""
    if not NOTE_VOCALE_TEST.exists():
        raise HTTPException(404, "La note vocale de test n'est pas disponible.")
    return Response(NOTE_VOCALE_TEST.read_bytes(), media_type="audio/wav")


# ---------------------------------------------------------------- le marché R404A à trois échelles
_EXTERNE = Path(__file__).parent / "marche_externe.json"


@routeur.get("/echelles")
def echelles(requete: Request) -> dict:
    """Brévane (calculé sur ses données), puis la France et l'Europe en ordre de grandeur :
    valeur de remplacement R404A par client de Brévane × nombre d'établissements comparables."""
    cur = _etat(requete).curseur()
    r = cur.execute(
        """WITH prix AS (
               SELECT objet, count(*) AS n,
                      quantile_cont(montant_ht, 0.25) AS p25, quantile_cont(montant_ht, 0.5) AS p50, quantile_cont(montant_ht, 0.75) AS p75
               FROM devis WHERE statut = 'accepte' AND objet ILIKE 'Remplacement%' GROUP BY objet),
           parc AS (
               SELECT m.client_id, coalesce(t.p25, g.p25) AS p25, coalesce(t.p50, g.p50) AS p50, coalesce(t.p75, g.p75) AS p75
               FROM machines m
               LEFT JOIN prix t ON t.objet = 'Remplacement ' || lower(m.type_equipement) AND t.n >= 5
               CROSS JOIN (SELECT p25, p50, p75 FROM prix WHERE objet = 'Remplacement équipement') g
               WHERE m.fluide = 'R404A')
           SELECT count(*), count(DISTINCT client_id), sum(p25), sum(p50), sum(p75), (SELECT count(*) FROM clients) FROM parc"""
    ).fetchall()[0]
    machines, clients_r404a, v25, v50, v75, clients = (float(x) for x in r)
    ext = json.loads(_EXTERNE.read_text(encoding="utf-8"))
    par_client = {k: v / clients for k, v in (("bas", v25), ("median", v50), ("haut", v75))}

    def echelle(cle: str, libelle: str) -> dict:
        c = ext[cle]
        return {
            "libelle": libelle,
            "etablissements": c["valeur"],
            "valeur": round(par_client["median"] * c["valeur"]),
            "bas": round(par_client["bas"] * c["valeur"]),
            "haut": round(par_client["haut"] * c["valeur"]),
            "estimation": True,
            "source": {k: c[k] for k in ("libelle", "annee_donnee", "source", "url", "consulte_le")},
        }

    return {
        "nature": "valeur de remplacement hors taxes (chiffre d'affaires), pas de la marge",
        "methode": (
            "Brévane : chaque machine au R404A de son parc, au prix médian des remplacements acceptés du même type "
            "(fourchette : 1er et 3e quartiles). France et Europe : cette valeur par client de Brévane, multipliée par le "
            "nombre d'établissements comparables. Ordre de grandeur."
        ),
        "breve": {
            "libelle": "Chez les clients de Brévane",
            "machines": int(machines),
            "clients": int(clients_r404a),
            "valeur": round(v50),
            "bas": round(v25),
            "haut": round(v75),
            "estimation": False,
            "source": {"libelle": "parc_equipements.csv et devis acceptés (devis.csv)", "url": None},
        },
        "france": echelle("etablissements_france", "En France"),
        "europe": echelle("entreprises_restauration_ue", "Dans l'Union européenne"),
        "reglement": ext["reglement"],
    }
