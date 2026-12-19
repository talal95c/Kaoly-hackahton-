"""Formes propres à la version technicien. Les formes partagées (Technicien, CarteIntervention, FilTerrain,
Signal, GesteFait, ReponseGeste, ActionResume…) restent dans radar/api/schemas.py."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from radar.api.schemas import ActionResume, CarteIntervention, GesteFait, Signal


class LecturePlaque(BaseModel):
    """Ce que le modèle a lu sur la plaque signalétique, et ce que le code en déduit."""

    fluide: str | None = Field(description="Fluide frigorigène lu, normalisé (R404A, R134a…) ; null si illisible")
    charge_kg: float | None
    annee: int | None
    marque: str | None
    modele: str | None
    numero_serie: str | None
    confiance: float = Field(ge=0, le=1, description="Confiance du modèle dans sa lecture, de 0 à 1")
    modele_ia: str
    duree_ms: int
    teq_co2: float | None = Field(description="Calculé par le code : charge × PRG ÷ 1 000")
    frequence_controle_mois: int | None = Field(description="Calculée par le code d'après les t éq. CO2")
    ecarts: list[str] = Field(description="Différences avec la fiche de la machine, en phrases courtes")


class ConfirmationPlaque(BaseModel):
    planif_id: str
    technicien_id: str
    fluide: str | None = None
    charge_kg: float | None = None
    annee: int | None = None


class ReponseConfirmationPlaque(BaseModel):
    signaux: list[Signal]
    carte: CarteIntervention
    geste: GesteFait | None = None
    action: ActionResume | None = None


class PhotoTest(BaseModel):
    id: str
    url: str = Field(description="URL relative servie par l'API : /api/terrain/photos-test/<id>")
    legende: str
    source: str
    licence: str


class PieceDictee(BaseModel):
    ref: str | None = Field(description="Référence du catalogue ; null si la pièce dite ne s'y rattache pas")
    designation: str
    quantite: int = 1
    prix_vente_ht: float | None = Field(description="Prix du catalogue, jamais celui du modèle")
    trouvee_au_catalogue: bool


class Dictee(BaseModel):
    transcription: str
    pieces: list[PieceDictee]
    modele_ia: str
    duree_ms: int


class PiecePosee(BaseModel):
    ref_piece: str
    quantite: int = Field(default=1, ge=1, le=99)


class GesteTerrain(BaseModel):
    """Un geste de terrain. Il s'ajoute au même journal que le bureau."""

    planif_id: str
    technicien_id: str
    type: Literal["compte_rendu", "piece_posee", "devis_demande", "controle_fait"]
    note: str | None = Field(default=None, max_length=4000)
    pieces: list[PiecePosee] = Field(default_factory=list)
