"""Routes de la version technicien, sous /api/terrain. Branchées par radar/api/app.py (découverte de `routeur`)."""

from __future__ import annotations

import json
import mimetypes
from datetime import date
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, Response

from radar import config
from radar.api import schemas as s
from radar.regles import fluides
from radar.terrain import fil, gestes, ia, regles
from radar.terrain.schemas import (
    ConfirmationPlaque,
    Dictee,
    GesteTerrain,
    LecturePlaque,
    PhotoTest,
    PieceDictee,
    ReponseConfirmationPlaque,
)

routeur = APIRouter(prefix="/api/terrain", tags=["terrain"])

DEBUT_SEMAINE, FIN_SEMAINE = date(2026, 12, 1), date(2026, 12, 5)
DOSSIER_PHOTOS = config.RACINE / "radar" / "terrain" / "photos_test"


def _etat(requete: Request):
    return requete.app.state.etat


def _visite(cur, planif_id: str, technicien_id: str) -> dict:
    v = fil.planifiee(cur, planif_id)
    if v is None:
        raise HTTPException(404, "This job does not exist.")
    if fil.technicien(cur, technicien_id) is None:
        raise HTTPException(404, "This technician does not exist or has no jobs this week.")
    if v.get("technicien") and v["technicien"] != technicien_id:
        raise HTTPException(403, "This job is assigned to another technician.")
    return v


# ---------------------------------------------------------------- fil
@routeur.get("/techniciens", response_model=list[s.Technicien])
def lire_techniciens(requete: Request) -> list[s.Technicien]:
    return fil.techniciens(_etat(requete).curseur())


@routeur.get("/profil/{technicien_id}", response_model=s.ProfilTerrain)
def lire_profil(requete: Request, technicien_id: str) -> s.ProfilTerrain:
    e = _etat(requete)
    profil = fil.profil(e.curseur(), e.journal, technicien_id)
    if profil is None:
        raise HTTPException(404, "Profile not found.")
    return profil


@routeur.get("/fil", response_model=s.FilTerrain)
def lire_fil(requete: Request, technicien_id: str, jour: date | None = None) -> s.FilTerrain:
    if jour is not None and not DEBUT_SEMAINE <= jour <= FIN_SEMAINE:
        raise HTTPException(422, "The feed covers the week of 1–5 December 2026.")
    e = _etat(requete)
    res = fil.fil(e.curseur(), e.journal, technicien_id, jour)
    if res is None:
        raise HTTPException(404, "This technician does not exist or has no jobs this week.")
    return res


@routeur.get("/cartes/{planif_id}", response_model=s.CarteIntervention)
def lire_carte(requete: Request, planif_id: str) -> s.CarteIntervention:
    e = _etat(requete)
    c = fil.carte(e.curseur(), e.journal, planif_id)
    if c is None:
        raise HTTPException(404, "This job does not exist.")
    return c


@routeur.get("/pieces", response_model=list[s.PieceCatalogue])
def chercher_pieces(requete: Request, q: str = Query("", max_length=80)) -> list[s.PieceCatalogue]:
    cond, params = ["1=1"], []
    for mot in q.lower().split()[:5]:
        cond.append("(lower(ref) LIKE ? OR lower(strip_accents(libelle)) LIKE strip_accents(?))")
        params += [f"%{mot}%", f"%{mot}%"]
    rows = _etat(requete).curseur().execute(
        f"SELECT ref, libelle, prix_vente_ht FROM catalogue WHERE {' AND '.join(cond)} ORDER BY ref LIMIT 20", params
    ).fetchall()
    return [s.PieceCatalogue(ref=r, designation=lib, prix_vente_ht=p) for r, lib, p in rows]


# ---------------------------------------------------------------- gestes
@routeur.post("/gestes", response_model=s.ReponseGeste)
def faire_geste(requete: Request, geste: GesteTerrain) -> s.ReponseGeste:
    e = _etat(requete)
    cur = e.curseur()
    _visite(cur, geste.planif_id, geste.technicien_id)
    try:
        return gestes.appliquer(cur, e.journal, geste)
    except gestes.GesteInvalide as err:
        raise HTTPException(422, str(err)) from err


# ---------------------------------------------------------------- photos de test
def _photos() -> list[dict]:
    chemin = DOSSIER_PHOTOS / "photos.json"
    if not chemin.exists():
        return []
    brut = json.loads(chemin.read_text(encoding="utf-8"))
    liste = brut.get("photos", []) if isinstance(brut, dict) else brut
    res = []
    for p in liste:
        fichier = p.get("fichier") or p.get("file") or p.get("chemin") or p.get("nom")
        if not p.get("id") or not fichier:
            continue
        res.append({**p, "_fichier": DOSSIER_PHOTOS / Path(fichier).name})
    return res


@routeur.get("/photos-test", response_model=list[PhotoTest])
def lire_photos_test() -> list[PhotoTest]:
    return [
        PhotoTest(
            id=str(p["id"]),
            url=f"/api/terrain/photos-test/{p['id']}",
            legende=p.get("legende") or p.get("titre") or str(p["id"]),
            source=p.get("source") or p.get("url_source") or "",
            licence=p.get("licence") or p.get("license") or "",
        )
        for p in _photos()
        if p["_fichier"].exists()
    ]


def _photo(ident: str) -> dict:
    p = next((p for p in _photos() if str(p["id"]) == ident), None)
    if p is None or not p["_fichier"].exists():
        raise HTTPException(404, "Unknown test photo.")
    return p


@routeur.get("/photos-test/{ident}", response_class=FileResponse)
def servir_photo_test(ident: str) -> FileResponse:
    return FileResponse(_photo(ident)["_fichier"])


# ---------------------------------------------------------------- plaque
def _ecarts(v: dict, lu: dict, teq: float | None, freq: int | None) -> list[str]:
    ecarts = []
    if lu["fluide"] and v.get("fluide") and lu["fluide"].upper() != str(v["fluide"]).upper():
        ecarts.append(f"The record says {v['fluide']}, the plate says {lu['fluide']}.")
    if lu["fluide"] and not v.get("fluide"):
        ecarts.append(f"Refrigerant missing from the record: the plate says {lu['fluide']}.")
    if lu["charge_kg"] is not None:
        if v.get("charge_kg") is None:
            ecarts.append(f"Charge missing from the record: the plate says {lu['charge_kg']:g} kg.")
        elif abs(float(v["charge_kg"]) - lu["charge_kg"]) > 0.05:
            ecarts.append(f"The record says {float(v['charge_kg']):g} kg, the plate says {lu['charge_kg']:g} kg.")
    if lu["marque"] and v.get("marque") and fil._norm_simple(lu["marque"]) != fil._norm_simple(v["marque"]):
        ecarts.append(f"The record says {v['marque']}, the plate says {lu['marque']}.")
    if lu["annee"] and v.get("date_mise_en_service") and fil._jour(v["date_mise_en_service"]).year != lu["annee"]:
        ecarts.append(f"Commissioned in {fil._jour(v['date_mise_en_service']).year} per the record, plate dated {lu['annee']}.")
    if freq and v.get("frequence_controle_mois") != freq:
        ecarts.append(f"With these values: {teq:.1f} t CO2e, leak check every {freq} months.")
    return ecarts


@routeur.post("/plaque", response_model=LecturePlaque)
async def lire_plaque(
    requete: Request,
    planif_id: Annotated[str, Form()],
    technicien_id: Annotated[str, Form()],
    photo: Annotated[UploadFile | None, File()] = None,
    photo_test: Annotated[str | None, Form()] = None,
) -> LecturePlaque:
    e = _etat(requete)
    cur = e.curseur()
    v = _visite(cur, planif_id, technicien_id)
    if photo is not None and photo.filename:
        image = await photo.read(regles.TAILLE_MAX_PHOTO_OCTETS + 1)
        mime = photo.content_type or "image/jpeg"
        origine = "photo"
    elif photo_test:
        p = _photo(photo_test)
        image = p["_fichier"].read_bytes()
        mime = mimetypes.guess_type(p["_fichier"].name)[0] or "image/jpeg"
        origine = f"test photo {photo_test}"
    else:
        raise HTTPException(422, "Send a photo of the nameplate, or pick a test photo.")
    if len(image) > regles.TAILLE_MAX_PHOTO_OCTETS:
        raise HTTPException(413, "Photo too large (8 MB max).")
    if not image:
        raise HTTPException(422, "The photo is empty.")
    if not mime.startswith("image/"):
        raise HTTPException(415, "This file is not an image.")
    try:
        lu, appel = ia.lire_plaque(e.journal, image, mime)
    except ia.IAIndisponible as err:
        raise HTTPException(503, str(err)) from err
    teq = fluides.teq_co2(lu["charge_kg"], lu["fluide"])
    freq = fluides.frequence_controle_mois(teq)
    ecarts = _ecarts(v, lu, teq, freq)
    e.journal.ajouter(
        "geste_terrain",
        None,
        f"technicien:{technicien_id}",
        {"planif_id": planif_id, "type": "photo_plaque", "libelle": "Nameplate photographed" + (f" : {lu['fluide']}" if lu["fluide"] else ""),
         "technicien_id": technicien_id, "origine": origine, "lecture": lu, "ecarts": ecarts, "modele": appel.modele},
    )
    return LecturePlaque(**lu, modele_ia=appel.modele, duree_ms=appel.duree_ms, teq_co2=round(teq, 2) if teq is not None else None, frequence_controle_mois=freq, ecarts=ecarts)


@routeur.post("/plaque/confirmer", response_model=ReponseConfirmationPlaque)
def confirmer_plaque(requete: Request, corps: ConfirmationPlaque) -> ReponseConfirmationPlaque:
    e = _etat(requete)
    cur = e.curseur()
    v = _visite(cur, corps.planif_id, corps.technicien_id)
    if not v["equipement_id"]:
        raise HTTPException(422, "No machine on this job.")
    tech = gestes.nom_technicien(cur, corps.technicien_id)
    fluide = ia.normaliser_fluide(corps.fluide) if corps.fluide else None
    valeurs = {"fluide": fluide, "charge_kg": corps.charge_kg, "annee": corps.annee}
    teq = fluides.teq_co2(corps.charge_kg, fluide)
    valeurs.update(teq_co2=round(teq, 3) if teq is not None else None, frequence_controle_mois=fluides.frequence_controle_mois(teq))
    acteur = f"technicien:{corps.technicien_id}"
    e.journal.ajouter("machine_completee", None, acteur, {"equipement_id": v["equipement_id"], "planif_id": corps.planif_id, "valeurs": valeurs, "source": f"nameplate photo confirmed by {tech}"})
    ev = e.journal.ajouter(
        "geste_terrain", None, acteur,
        {"planif_id": corps.planif_id, "type": "plaque_confirmee", "libelle": "Nameplate confirmed" + (f" : {fluide}" if fluide else "") + (f", {corps.charge_kg:g} kg" if corps.charge_kg else ""),
         "technicien_id": corps.technicien_id, "valeurs": valeurs},
    )
    carte = fil.carte(cur, e.journal, corps.planif_id)
    geste = s.GesteFait(type="plaque_confirmee", libelle=ev.donnees["libelle"], horodatage=ev.horodatage)
    return ReponseConfirmationPlaque(signaux=carte.signaux, carte=carte, geste=geste, action=None)


# ---------------------------------------------------------------- dictée
@routeur.post("/dictee", response_model=Dictee)
async def dicter(
    requete: Request, planif_id: Annotated[str, Form()], technicien_id: Annotated[str, Form()], audio: Annotated[UploadFile, File()]
) -> Dictee:
    e = _etat(requete)
    cur = e.curseur()
    _visite(cur, planif_id, technicien_id)
    donnees = await audio.read(regles.TAILLE_MAX_AUDIO_OCTETS + 1)
    if len(donnees) > regles.TAILLE_MAX_AUDIO_OCTETS:
        raise HTTPException(413, "Recording too long (20 MB max).")
    if not donnees:
        raise HTTPException(422, "The recording is empty.")
    mime = (audio.content_type or "audio/webm").split(";")[0]
    if not mime.startswith(("audio/", "video/")):
        raise HTTPException(415, "This file is not an audio recording.")
    if mime.startswith("video/"):
        mime = "audio/" + mime.split("/", 1)[1]
    catalogue = cur.execute("SELECT ref, libelle, prix_vente_ht FROM catalogue").fetchall()
    marques = sorted({m for (m,) in cur.execute("SELECT DISTINCT marque FROM catalogue WHERE marque IS NOT NULL").fetchall()})
    familles = sorted({lib.rsplit(" ", 2)[0] for _, lib, _ in catalogue if lib})[:40]
    try:
        tr = ia.transcrire(e.journal, donnees, mime, marques, familles)
        extraites, ex = ia.extraire_pieces(e.journal, tr.texte, marques, familles) if tr.texte else ([], None)
    except ia.IAIndisponible as err:
        raise HTTPException(503, str(err)) from err
    par_ref = {r: (lib, p) for r, lib, p in catalogue}
    paires = [(r, lib) for r, lib, _ in catalogue]
    pieces: dict[str, PieceDictee] = {}
    hors: list[PieceDictee] = []
    # 1) Références dites, reconnues par le code.
    for ref in ia.refs_dans_texte(tr.texte):
        if ref in par_ref and ref not in pieces:
            pieces[ref] = PieceDictee(ref=ref, designation=par_ref[ref][0], quantite=1, prix_vente_ht=par_ref[ref][1], trouvee_au_catalogue=True)
    # 2) Pièces dites en langage naturel, extraites par le modèle puis validées au catalogue.
    for p in extraites:
        q = max(1, min(99, int(p.get("quantite") or 1)))
        ref = (p.get("ref") or "").upper().replace(" ", "-") or None
        if ref not in par_ref:
            ref = ia.rapprocher(str(p.get("designation") or ""), paires) or (ia.refs_dans_texte(ref or "") or [None])[0]
        if ref in par_ref:
            if ref in pieces:
                pieces[ref].quantite = max(pieces[ref].quantite, q)
            else:
                pieces[ref] = PieceDictee(ref=ref, designation=par_ref[ref][0], quantite=q, prix_vente_ht=par_ref[ref][1], trouvee_au_catalogue=True)
        else:
            hors.append(PieceDictee(ref=None, designation=str(p.get("designation") or "Unrecognised part"), quantite=q, prix_vente_ht=None, trouvee_au_catalogue=False))
    duree = tr.duree_ms + (ex.duree_ms if ex else 0)
    modeles = tr.modele if ex is None or ex.modele == tr.modele else f"{tr.modele} + {ex.modele}"
    return Dictee(transcription=tr.texte, pieces=[*pieces.values(), *hors], modele_ia=modeles, duree_ms=duree)


# ---------------------------------------------------------------- voix
def texte_parle(carte: s.CarteIntervention, libelles: dict[str, str]) -> str:
    """Trois phrases au plus, composées par le code à partir de la carte."""
    phrases = []
    if carte.piece_attendue:
        phrases.append(f"Part to bring: {libelles.get(carte.piece_attendue, carte.piece_attendue)}.")
    elif carte.pieces_a_emporter:
        phrases.append(f"Part to bring: {carte.pieces_a_emporter[0].designation}.")
    types = {sg.type: sg for sg in carte.signaux}
    if "r404a" in types:
        phrases.append("This machine runs on R 404 A: offer a replacement.")
    if "garantie" in types:
        phrases.append("Machine under warranty: keep the replaced part.")
    if "etancheite" in types:
        phrases.append("A leak check is due.")
    if not phrases:
        phrases.append(f"{carte.client_nom}: nothing special to report.")
    return " ".join(phrases[:3])


@routeur.get("/voix", responses={200: {"content": {"audio/wav": {}}, "description": "Spoken summary of the job card"}})
def voix(requete: Request, planif_id: str, technicien_id: str) -> Response:
    e = _etat(requete)
    cur = e.curseur()
    _visite(cur, planif_id, technicien_id)
    carte = fil.carte(cur, e.journal, planif_id)
    refs = [carte.piece_attendue] if carte.piece_attendue else []
    libelles = dict(cur.execute("SELECT ref, libelle FROM catalogue WHERE ref IN (SELECT unnest(?::VARCHAR[]))", [refs]).fetchall())
    texte = texte_parle(carte, libelles)
    try:
        audio, mime, cache, duree = ia.synthetiser(e.journal, texte)
    except ia.IAIndisponible as err:
        raise HTTPException(503, str(err)) from err
    e.journal.ajouter("geste_terrain", None, f"technicien:{technicien_id}", {"planif_id": planif_id, "type": "voix_ecoutee", "libelle": "Summary played", "technicien_id": technicien_id, "texte": texte})
    from urllib.parse import quote

    return Response(content=audio, media_type=mime, headers={"X-Dara-Texte": quote(texte), "X-Dara-Cache": "oui" if cache else "non", "X-Dara-Duree-Ms": str(duree), "Cache-Control": "no-store"})
