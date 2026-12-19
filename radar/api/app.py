"""Assemblage de l'API de Radar. Un seul service : l'API et le front compilé, sur une seule origine."""

from __future__ import annotations

import asyncio
import importlib
import json
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from radar import config
from radar.api import schemas as s
from radar.api.activite import routeur as activite
from radar.api.espace import routeur as espace
from radar.api.etat import Etat
from radar.contrats import Action, Document, Execution
from radar.redaction import RedactionEchouee, appels_du_jour, document_gabarit, rediger, routeur
from radar.registre import modules
from radar.registre import schema as schema_registre


@asynccontextmanager
async def _vie(app: FastAPI):
    app.state.etat = Etat()
    yield


from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402

app = FastAPI(title="Radar", version="1.0", description="Chaque euro que Brévane a gagné sans l'encaisser.", lifespan=_vie)


@app.exception_handler(RequestValidationError)
async def _validation(requete: Request, exc: RequestValidationError) -> JSONResponse:
    champs = ", ".join(str(e["loc"][-1]) for e in exc.errors()[:5])
    return JSONResponse(status_code=422, content={"detail": f"Requête incomplète ou invalide (champs : {champs})."})


def etat(requete: Request) -> Etat:
    return requete.app.state.etat


# ---------------------------------------------------------------- projections
def _resume(a: Action, statuts: dict, origines: dict, terrain: bool = False) -> s.ActionResume:
    return s.ActionResume(
        **a.model_dump(include=set(s.ActionResume.model_fields) & set(Action.model_fields)),
        code_module=modules()[a.module].manifeste.code,
        statut=statuts.get(a.id, "a_valider"),
        origine_document=origines.get(a.id),
        origine_terrain=terrain,
    )


def _detail(e: Etat, action_id: str) -> s.ActionDetail:
    a = e.action(action_id)
    if a is None or a.module not in modules():
        raise HTTPException(404, "Cette action n'existe pas ou n'existe plus.")
    mod = modules()[a.module]
    # Sans document au journal : le gabarit du module, rempli à l'instant par le code (et affiché comme gabarit).
    doc = e.journal.document(action_id) or document_gabarit(a, mod.redaction)
    cur = e.curseur()
    tables = {t for (t,) in cur.execute("SELECT table_name FROM information_schema.tables").fetchall()}
    preuves = []
    for p in a.preuves:
        ligne: dict = {}
        if p.negative and p.requete:
            # Preuve d'absence : la requête est rejouée en direct ; elle doit compter 0 ligne.
            (n,) = cur.execute(p.requete).fetchall()[0]
            preuves.append(s.PreuveRelue(**p.model_dump(), trouvee=n == 0, ligne_socle={"lignes trouvées": n}))
            continue
        if p.table in tables and p.ligne is not None:
            # La preuve est relue en direct dans le socle, par fichier et numéro de ligne.
            res = cur.execute(f'SELECT * FROM "{p.table}" WHERE src_fichier = ? AND src_ligne = ? LIMIT 1', [p.fichier, p.ligne])
            valeurs = (res.fetchall() or [None])[0]
            if valeurs:
                ligne = {d[0]: (v if isinstance(v, (int, float, bool)) or v is None else str(v)) for d, v in zip(res.description, valeurs)}
        preuves.append(s.PreuveRelue(**p.model_dump(), trouvee=bool(ligne), ligne_socle=ligne))
    return s.ActionDetail(
        action=a,
        statut=e.journal.statut(action_id),
        module=mod.manifeste,
        document=doc,
        preuves=preuves,
        evenements=[ev for ev in e.journal.evenements(action_id=action_id) if ev.type != "appel_ia_precalcule"],
    )


# ---------------------------------------------------------------- général
@app.get("/api/sante")
def sante() -> dict:
    return {"ok": True}


@app.get("/api/meta", response_model=s.Meta)
def meta(requete: Request) -> s.Meta:
    e = etat(requete)
    cur = e.curseur()
    compte = lambda t: cur.execute(f"SELECT count(*) FROM {t}").fetchone()[0]  # noqa: E731
    construit = cur.execute("SELECT json FROM executions").fetchone()
    return s.Meta(
        date_reference=config.date_reference(),
        socle_construit_le=Execution.model_validate_json(construit[0]).fin if construit else None,
        clients=compte("clients"),
        machines=compte("machines"),
        actions=compte("actions") + len(_terrain(e)),
        ia_disponible=routeur.ia_disponible(),
        appels_ia_du_jour=appels_du_jour(e.journal),
        plafond_ia_quotidien=config.PLAFOND_IA_QUOTIDIEN,
    )


def _terrain(e: Etat) -> list[Action]:
    """Les actions nées d'un geste de terrain, dont le module est en ligne (un module pas encore fusionné est ignoré)."""
    return [a for a in e.journal.actions_terrain() if a.module in modules()]


def _contribution(a: Action) -> float:
    """Ce que l'action apporte au résultat : la marge d'un devis, ou tout le montant."""
    return a.montant if a.contribution_resultat is None else a.contribution_resultat


def _montants_par_statut(e: Etat) -> dict[str, dict[str, float]]:
    """Par module : montants validés et encaissés, lus dans le journal puis chiffrés dans le socle."""
    statuts = e.journal.statuts()
    bouges = [a for a, st in statuts.items() if st in ("validee", "deposee", "encaissee")]
    res: dict[str, dict[str, float]] = {}
    if not bouges:
        return res
    lignes = e.curseur().execute("SELECT id, module, contribution FROM actions WHERE id IN (SELECT unnest(?))", [bouges]).fetchall()
    lignes += [(a.id, a.module, _contribution(a)) for a in _terrain(e) if a.id in bouges]
    for ident, mod, montant in lignes:
        r = res.setdefault(mod, {"valide": 0.0, "encaisse": 0.0, "validees": 0})
        r["valide"] += montant
        r["validees"] += 1
        if statuts[ident] == "encaissee":
            r["encaisse"] += montant
    return res


LIBELLES_STATUT = {
    "a_valider": "À valider",
    "validee": "Validées",
    "deposee": "Validées, dans la boîte d'envoi",
    "encaissee": "Encaissées ou signées",
    "ignoree": "Ignorées",
}
LIBELLES_NATURE = {
    "ponctuel": "Gagné une fois",
    "recurrent_annuel": "Récurrent, par an",
    "tresorerie": "Trésorerie à encaisser",
}


def _totaux(lignes: list[tuple], statuts: dict) -> s.Totaux:
    """Totaux de la file par module, statut et nature, sur les lignes (id, module, nature, montant, contribution, proba)."""
    def grouper(cle_de, libelle_de) -> list[s.TotalGroupe]:
        acc: dict[str, list[float]] = {}
        for ident, mod, nature, montant, contribution, proba in lignes:
            cle = cle_de(ident, mod, nature)
            g = acc.setdefault(cle, [0, 0.0, 0.0, 0.0])
            g[0] += 1
            g[1] += montant
            g[2] += contribution
            g[3] += contribution * proba
        return [
            s.TotalGroupe(cle=k, libelle=libelle_de(k), actions=int(v[0]), montant=round(v[1], 2), contribution=round(v[2], 2), attendu=round(v[3], 2))
            for k, v in acc.items()
        ]

    mods = modules()
    par_module = grouper(lambda i, m, n: m, lambda k: f"{mods[k].manifeste.code} {mods[k].manifeste.nom}" if k in mods else k)
    par_module.sort(key=lambda g: mods[g.cle].manifeste.ordre if g.cle in mods else 99)
    par_statut = grouper(lambda i, m, n: statuts.get(i, "a_valider"), lambda k: LIBELLES_STATUT.get(k, k))
    par_statut.sort(key=lambda g: list(LIBELLES_STATUT).index(g.cle) if g.cle in LIBELLES_STATUT else 99)
    par_nature = grouper(lambda i, m, n: n, lambda k: LIBELLES_NATURE.get(k, k))
    return s.Totaux(par_module=par_module, par_statut=par_statut, par_nature=par_nature)


def _detecte(e: Etat) -> dict[str, tuple[int, float, float]]:
    d = {
        m: (n, tot or 0.0, att or 0.0)
        for m, n, tot, att in e.curseur()
        .execute("SELECT module, count(*), sum(contribution), sum(contribution * probabilite) FROM actions GROUP BY 1")
        .fetchall()
    }
    for a in _terrain(e):
        n, tot, att = d.get(a.module, (0, 0.0, 0.0))
        d[a.module] = (n + 1, tot + _contribution(a), att + _contribution(a) * a.probabilite)
    return d


@app.get("/api/modules", response_model=list[s.ModuleEtat])
def lire_modules(requete: Request) -> list[s.ModuleEtat]:
    e = etat(requete)
    detecte, bouges = _detecte(e), _montants_par_statut(e)
    ignorees: dict[str, int] = {}
    for ident, st in e.journal.statuts().items():
        if st == "ignoree":
            ignorees[ident.split(":")[0]] = ignorees.get(ident.split(":")[0], 0) + 1
    cur = e.curseur()
    res = []
    for ident, mod in modules().items():
        n, tot, _ = detecte.get(ident, (0, 0.0, 0.0))
        b = bouges.get(ident, {})
        validees = int(b.get("validees", 0))
        res.append(
            s.ModuleEtat(
                manifeste=mod.manifeste,
                indicateurs=mod.indicateurs(cur, config.date_reference()) if mod.indicateurs else [],
                actions=n,
                montant_detecte=round(tot, 2),
                a_valider=n - validees - ignorees.get(ident, 0),
                validees=validees,
                montant_valide=round(b.get("valide", 0.0), 2),
                montant_encaisse=round(b.get("encaisse", 0.0), 2),
            )
        )
    return res


# ---------------------------------------------------------------- file d'actions
@app.get("/api/actions", response_model=s.PageActions)
def lire_actions(
    requete: Request,
    module: str | None = None,
    site: Literal["paris", "lyon"] | None = None,
    statut: Literal["a_valider", "validee", "deposee", "encaissee", "ignoree"] | None = None,
    q: str | None = None,
    tri: Literal["score", "montant", "echeance"] = "score",
    page: int = Query(1, ge=1),
    taille: int = Query(25, ge=1, le=100),
) -> s.PageActions:
    e = etat(requete)
    statuts, origines = e.journal.statuts(), e.journal.origines_documents()
    cond, params = ["1=1"], []
    choisis = [m.strip() for m in (module or "").split(",") if m.strip()]
    if choisis:
        cond.append("module IN (SELECT unnest(?::VARCHAR[]))")
        params.append(choisis)
    if site:
        cond.append("site = ?")
        params.append(site)
    if q and q.strip():
        for mot in q.lower().split()[:5]:
            cond.append("recherche LIKE ?")
            params.append(f"%{mot}%")
    if statut == "a_valider":
        cond.append("id NOT IN (SELECT unnest(?::VARCHAR[]))")
        params.append([a for a, st in statuts.items() if st != "a_valider"])
    elif statut:
        cond.append("id IN (SELECT unnest(?::VARCHAR[]))")
        params.append([a for a, st in statuts.items() if st == statut])
    ordre = {"score": "score DESC, montant DESC", "montant": "montant DESC", "echeance": "echeance ASC NULLS LAST, score DESC"}[tri]
    where = " AND ".join(cond)
    cur = e.curseur()
    total, somme = cur.execute(f"SELECT count(*), coalesce(sum(montant), 0) FROM actions WHERE {where}", params).fetchall()[0]
    groupes = cur.execute(
        f"SELECT id, module, nature_montant, montant, contribution, probabilite FROM actions WHERE {where}", params
    ).fetchall()

    # Les actions nées d'un geste de terrain vivent dans le journal : elles passent en tête de la première page.
    def garde(a: Action) -> bool:
        st = statuts.get(a.id, "a_valider")
        mots = (q or "").lower().split()
        texte = f"{a.id} {a.titre} {a.client_nom} {a.client_id} {a.machine_id or ''}".lower()
        return (not choisis or a.module in choisis) and (not site or a.site == site) and (not statut or st == statut) and all(m in texte for m in mots)

    terrain = [a for a in reversed(_terrain(e)) if a.module in modules() and garde(a)]
    lignes = cur.execute(
        f"SELECT json FROM actions WHERE {where} ORDER BY {ordre}, id LIMIT ? OFFSET ?", [*params, taille, (page - 1) * taille]
    ).fetchall()
    elements = [_resume(Action.model_validate_json(j), statuts, origines) for (j,) in lignes]
    if page == 1:
        elements = [_resume(a, statuts, origines, terrain=True) for a in terrain] + elements
    groupes += [(a.id, a.module, a.nature_montant, a.montant, _contribution(a), a.probabilite) for a in terrain]
    return s.PageActions(
        total=total + len(terrain),
        montant_total=round(somme + sum(a.montant for a in terrain), 2),
        totaux=_totaux(groupes, statuts),
        page=page,
        taille=taille,
        elements=elements,
    )


@app.get("/api/actions/{action_id}", response_model=s.ActionDetail)
def lire_action(requete: Request, action_id: str) -> s.ActionDetail:
    return _detail(etat(requete), action_id)


def _document_courant(e: Etat, a: Action) -> Document:
    """Exactement le document affiché à l'utilisateur : celui du journal, sinon le gabarit du module.
    Valider n'appelle jamais le modèle : on ne dépose que ce qui a été lu."""
    doc = e.journal.document(a.id)
    if doc is None:
        doc = document_gabarit(a, modules()[a.module].redaction)
        e.journal.ajouter("redigee", a.id, "radar", {"document": doc.model_dump(mode="json")})
    return doc


@app.post("/api/actions/{action_id}/valider", response_model=s.ActionDetail)
def valider(requete: Request, action_id: str) -> s.ActionDetail:
    e = etat(requete)
    a = e.action(action_id)
    if a is None:
        raise HTTPException(404, "Cette action n'existe pas ou n'existe plus.")
    if e.journal.statut(action_id) in ("deposee", "encaissee"):
        raise HTTPException(409, "Cette action est déjà validée.")
    doc = _document_courant(e, a)
    e.journal.ajouter("validee", action_id, "bureau", {"montant": a.montant})
    # Radar n'envoie rien à personne : le document validé est déposé dans la boîte d'envoi de démonstration.
    e.journal.ajouter("deposee", action_id, "radar", {"document": doc.model_dump(mode="json")})
    return _detail(e, action_id)


def _transition(type_evenement: str, interdits: tuple[str, ...], message: str):
    def route(requete: Request, action_id: str) -> s.ActionDetail:
        e = etat(requete)
        a = e.action(action_id)
        if a is None:
            raise HTTPException(404, "Cette action n'existe pas ou n'existe plus.")
        if e.journal.statut(action_id) in interdits:
            raise HTTPException(409, message)
        e.journal.ajouter(type_evenement, action_id, "bureau", {"montant": a.montant})
        return _detail(e, action_id)

    return route


app.post("/api/actions/{action_id}/ignorer", response_model=s.ActionDetail)(
    _transition("ignoree", ("ignoree", "encaissee"), "Cette action ne peut plus être ignorée.")
)
app.post("/api/actions/{action_id}/encaisser", response_model=s.ActionDetail)(
    _transition("encaissee", ("a_valider", "ignoree", "encaissee"), "Seule une action validée peut être marquée encaissée ou signée.")
)
app.post("/api/actions/{action_id}/retablir", response_model=s.ActionDetail)(
    _transition("retablie", ("a_valider",), "Cette action est déjà à valider.")
)


@app.post("/api/actions/{action_id}/rediger", response_model=s.ActionDetail)
def regenerer(requete: Request, action_id: str) -> s.ActionDetail:
    """Régénère le document en direct avec le modèle du niveau déclaré par le module."""
    e = etat(requete)
    a = e.action(action_id)
    if a is None:
        raise HTTPException(404, "Cette action n'existe pas ou n'existe plus.")
    mod = modules()[a.module]
    manifeste, consigne = mod.manifeste, mod.redaction
    if ":terrain:" in a.id and a.type_action == "devis_remplacement":
        # Devis demandé sur place : sa propre consigne, et le modèle rapide (le bureau l'attend en direct).
        from radar.terrain.gestes import REDACTION_DEVIS

        manifeste, consigne = manifeste.model_copy(update={"niveau_redaction": "masse"}), REDACTION_DEVIS
    try:
        rediger(a, manifeste, consigne, e.journal, forcer=True)
    except routeur.QuotaAtteint as err:
        raise HTTPException(429, f"Le modèle n'est pas disponible pour l'instant ({err}). Le document actuel reste utilisable.") from err
    except RedactionEchouee as err:
        raise HTTPException(502, str(err)) from err
    return _detail(e, action_id)


@app.put("/api/actions/{action_id}/document", response_model=s.ActionDetail)
def modifier_document(requete: Request, action_id: str, corps: s.DocumentModifie) -> s.ActionDetail:
    e = etat(requete)
    a = e.action(action_id)
    if a is None:
        raise HTTPException(404, "Cette action n'existe pas ou n'existe plus.")
    from radar.controle import controler

    base = _document_courant(e, a)
    doc = base.model_copy(
        update={
            "objet": corps.objet.strip(),
            "corps": corps.corps.strip(),
            "origine": "modifie",
            "redige_le": datetime.now(UTC),
            "controle": controler(corps.objet, corps.corps, a.faits),
        }
    )
    e.journal.ajouter("modifiee", action_id, "bureau", {"document": doc.model_dump(mode="json")})
    return _detail(e, action_id)


# ---------------------------------------------------------------- boîte d'envoi
@app.get("/api/boite-envoi", response_model=list[s.EnvoiDemo])
def boite_envoi(requete: Request) -> list[s.EnvoiDemo]:
    e = etat(requete)
    statuts = e.journal.statuts()
    envois = []
    for ev in reversed(e.journal.evenements(type="deposee")):
        if statuts.get(ev.action_id) not in ("deposee", "encaissee") or any(x.action_id == ev.action_id for x in envois):
            continue
        a = e.action(ev.action_id)
        if a is None:
            continue
        doc = Document.model_validate(ev.donnees["document"])
        envois.append(
            s.EnvoiDemo(
                action_id=a.id,
                module=a.module,
                code_module=modules()[a.module].manifeste.code,
                titre=a.titre,
                client_nom=a.client_nom,
                destinataire=doc.destinataire,
                type_document=doc.type_document,
                objet=doc.objet,
                corps=doc.corps,
                montant=a.montant,
                depose_le=ev.horodatage,
                origine=doc.origine,
            )
        )
    return envois


# ---------------------------------------------------------------- architecture et exécutions
def _usage(e: Etat) -> s.UsageIA:
    appels = e.journal.evenements(type="appel_ia") + e.journal.evenements(type="appel_ia_precalcule")
    par: dict[str, list[dict]] = {}
    for ev in appels:
        par.setdefault(ev.donnees.get("modele", "?"), []).append(ev.donnees)
    lignes = [
        s.UsageModele(
            modele=m,
            niveau=ds[0].get("niveau", ""),
            appels=len(ds),
            jetons_entree=sum(d.get("jetons_entree", 0) for d in ds),
            jetons_sortie=sum(d.get("jetons_sortie", 0) for d in ds),
            cout_eur=round(sum(d.get("cout_eur", 0) for d in ds), 5),
            duree_moyenne_ms=round(sum(d.get("duree_ms", 0) for d in ds) / len(ds), 0),
            rejets_controleur=sum(1 for d in ds if not d.get("conforme", True)),
        )
        for m, ds in sorted(par.items())
    ]
    documents = sum(1 for ev in appels if ev.donnees.get("conforme"))
    cout = round(sum(li.cout_eur for li in lignes), 5)
    return s.UsageIA(
        appels=len(appels),
        documents=documents,
        cout_eur=cout,
        cout_moyen_par_document_eur=round(cout / documents, 5) if documents else 0.0,
        appels_du_jour=appels_du_jour(e.journal),
        plafond_quotidien=config.PLAFOND_IA_QUOTIDIEN,
        par_modele=lignes,
    )


def _construction() -> list[s.LigneConstruction]:
    chemin = config.RACINE / "orchestration" / "registre-construction.jsonl"
    lignes = []
    if chemin.exists():
        for brut in chemin.read_text(encoding="utf-8").splitlines():
            try:
                lignes.append(s.LigneConstruction.model_validate(json.loads(brut)))
            except ValueError:
                continue
    return lignes


@app.get("/api/architecture", response_model=s.Architecture)
def architecture(requete: Request) -> s.Architecture:
    e = etat(requete)
    return s.Architecture(
        schema_execution=schema_registre.schema_execution(),
        schema_construction=schema_registre.schema_construction(),
        modules=[m.manifeste for m in modules().values()],
        executions=e.executions(),
        usage_ia=_usage(e),
        construction=_construction(),
    )


@app.get("/api/executions", response_model=list[Execution])
def lire_executions(requete: Request) -> list[Execution]:
    return etat(requete).executions()


@app.post("/api/executions", response_model=s.ReponseRelance)
def relancer(requete: Request) -> s.ReponseRelance:
    """Rejoue toute la chaîne sur les fichiers bruts. Suivre /api/executions/flux pour les traces en direct."""
    ident, deja = etat(requete).relancer()
    return s.ReponseRelance(execution_id=ident, deja_en_cours=deja)


@app.get(
    "/api/executions/flux",
    responses={200: {"model": s.TraceExecution, "description": "Flux SSE : chaque message `data:` est une TraceExecution ; le dernier a l'événement `fin`."}},
)
async def flux_execution(requete: Request, execution_id: str) -> StreamingResponse:
    e = etat(requete)
    if execution_id not in e.flux:
        raise HTTPException(404, "Exécution inconnue.")
    flux = e.flux[execution_id]

    async def emettre():
        envoyes, attente = 0, 0.0
        yield "retry: 86400000\n\n"  # pas de reconnexion automatique : le flux a une fin
        while True:
            traces = flux["traces"]
            while envoyes < len(traces):
                trace = traces[envoyes]
                evenement = "fin" if trace.get("type") in ("fin", "erreur") else "message"
                yield f"event: {evenement}\ndata: {json.dumps(trace, ensure_ascii=False, default=str)}\n\n"
                envoyes += 1
                attente = 0.0
            if flux["fini"] and envoyes >= len(flux["traces"]):
                break
            await asyncio.sleep(0.1)  # on attend la prochaine trace réelle du calcul en cours
            attente += 0.1
            if attente >= 15:
                yield ": ping\n\n"  # garde la connexion ouverte derrière le proxy
                attente = 0.0

    return StreamingResponse(emettre(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ---------------------------------------------------------------- routes découvertes (terrain, carte, veille…)
# Un paquet radar/<nom>/api.py qui exporte `routeur` est branché sans modifier ce fichier.
for _paquet in ("terrain", "demo", "carte", "veille", "fiches"):
    try:
        app.include_router(importlib.import_module(f"radar.{_paquet}.api").routeur)
    except ModuleNotFoundError:
        pass


app.include_router(activite)
app.include_router(espace)

# ---------------------------------------------------------------- front compilé (même origine)
if config.DOSSIER_WEB.exists():
    if (config.DOSSIER_WEB / "assets").exists():
        app.mount("/assets", StaticFiles(directory=config.DOSSIER_WEB / "assets"), name="assets")

    @app.get("/{chemin:path}", include_in_schema=False)
    def front(chemin: str):
        if chemin.startswith("api/"):
            raise HTTPException(404, "Route inconnue.")
        # Chapitre 1 de la démo : la landing est la porte d'entrée du site.
        if chemin == "" and (config.DOSSIER_WEB / "landing.html").is_file():
            return FileResponse(config.DOSSIER_WEB / "landing.html")
        fichier = config.DOSSIER_WEB / chemin
        if chemin and fichier.is_file() and config.DOSSIER_WEB in fichier.resolve().parents:
            return FileResponse(fichier)
        return FileResponse(config.DOSSIER_WEB / "index.html")
