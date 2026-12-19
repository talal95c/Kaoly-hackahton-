"""Formes des réponses de l'API. Avec radar/contrats, c'est le contrat entre le back et le front :
FastAPI en tire l'OpenAPI, dont le front tire ses types TypeScript (web/src/api/types.ts)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

from radar.contrats import (
    Action,
    Document,
    Evenement,
    Execution,
    Indicateur,
    ManifesteModule,
    NatureMontant,
    Preuve,
    Site,
    Statut,
    Valeur,
)


class Meta(BaseModel):
    produit: str = "Radar"
    date_reference: date
    socle_construit_le: datetime | None
    clients: int
    machines: int
    actions: int
    ia_disponible: bool = Field(description="Une clé de modèle est configurée")
    appels_ia_du_jour: int
    plafond_ia_quotidien: int


class ActionResume(BaseModel):
    id: str
    module: str
    code_module: str
    type_action: str
    titre: str
    resume: str
    site: Site
    client_id: str
    client_nom: str
    machine_id: str | None
    montant: float
    unite_montant: Literal["HT", "TTC"]
    nature_montant: NatureMontant
    probabilite: float
    echeance: date | None
    echeance_libelle: str | None
    score: float
    statut: Statut
    origine_document: Literal["ia", "gabarit", "modifie"] | None = None
    origine_terrain: bool = Field(default=False, description="Action née d'un geste de technicien")


class TotalGroupe(BaseModel):
    """Un total de la file : par module, par statut ou par nature de montant."""

    cle: str
    libelle: str
    actions: int
    montant: float = Field(description="Somme des montants (HT ou TTC selon le module)")
    contribution: float = Field(description="Part qui va au résultat (marge pour un devis) ; trésorerie pour M7")
    attendu: float = Field(description="Contribution pondérée par la probabilité d'aboutir")


class Totaux(BaseModel):
    """Les montants de la file, sur le filtre courant. Le résultat (ponctuel, récurrent) et la trésorerie (M7)
    sont des natures différentes : à ne pas additionner."""

    par_module: list[TotalGroupe]
    par_statut: list[TotalGroupe]
    par_nature: list[TotalGroupe]


class PageActions(BaseModel):
    total: int
    montant_total: float
    totaux: Totaux
    page: int
    taille: int
    elements: list[ActionResume]


class PreuveRelue(Preuve):
    """Une preuve relue en direct dans le socle au moment de l'affichage."""

    trouvee: bool
    ligne_socle: dict[str, Valeur] = Field(default_factory=dict, description="La ligne complète relue dans le socle")


class ActionDetail(BaseModel):
    action: Action
    statut: Statut
    module: ManifesteModule
    document: Document | None
    preuves: list[PreuveRelue]
    evenements: list[Evenement]


class DocumentModifie(BaseModel):
    objet: str
    corps: str


class ModuleEtat(BaseModel):
    manifeste: ManifesteModule
    indicateurs: list[Indicateur]
    actions: int
    montant_detecte: float
    a_valider: int
    validees: int
    montant_valide: float
    montant_encaisse: float


class EnvoiDemo(BaseModel):
    """Un document validé, déposé dans la boîte d'envoi de démonstration. Rien n'est réellement envoyé."""

    action_id: str
    module: str
    code_module: str
    titre: str
    client_nom: str
    destinataire: str | None
    type_document: str
    objet: str
    corps: str
    montant: float
    depose_le: datetime
    origine: Literal["ia", "gabarit", "modifie"]


class UsageModele(BaseModel):
    modele: str
    niveau: str
    appels: int
    jetons_entree: int
    jetons_sortie: int
    cout_eur: float
    duree_moyenne_ms: float
    rejets_controleur: int


class UsageIA(BaseModel):
    appels: int
    documents: int
    cout_eur: float
    cout_moyen_par_document_eur: float
    appels_du_jour: int
    plafond_quotidien: int
    par_modele: list[UsageModele]


class LigneConstruction(BaseModel):
    """Une exécution de sous-agent pendant la construction (orchestration/registre-construction.jsonl)."""

    horodatage: str | None = None
    role: str | None = None
    modele: str | None = None
    tache: str | None = None
    resultat: str | None = None
    duree_s: float | None = None


class Architecture(BaseModel):
    schema_execution: str = Field(description="Diagramme Mermaid généré par le registre : comment l'IA fait tourner Radar")
    schema_construction: str = Field(description="Diagramme Mermaid : comment l'IA a construit Radar")
    modules: list[ManifesteModule]
    executions: list[Execution]
    usage_ia: UsageIA
    construction: list[LigneConstruction]


class JourTerrain(BaseModel):
    date: date
    astreinte: bool
    planifiees: int
    en_cours: int
    en_attente: int


class Technicien(BaseModel):
    id: str
    prenom: str
    nom: str
    site: Site
    metier: str | None
    interventions_semaine: int
    planning: list[JourTerrain]


class Signal(BaseModel):
    """Ce que Radar sait d'un client ou d'une machine, dit simplement au technicien."""

    type: Literal["r404a", "garantie", "etancheite", "contrat", "impaye", "piece", "historique"]
    ton: Literal["alerte", "opportunite", "info"]
    titre: str
    detail: str
    action_id: str | None = None


class PieceAEmporter(BaseModel):
    ref: str
    designation: str
    probabilite: float
    en_stock_vehicule: bool | None = None


class GesteFait(BaseModel):
    note: str | None = None
    type: str
    libelle: str
    horodatage: datetime
    action_id: str | None = None


class CarteIntervention(BaseModel):
    planif_id: str
    jour: date
    creneau: str | None
    client_id: str
    client_nom: str
    adresse: str | None
    ville: str | None
    machine_id: str | None
    machine_libelle: str | None
    type: str
    priorite: str | None
    statut: str
    notes: str | None
    piece_attendue: str | None
    signaux: list[Signal]
    pieces_a_emporter: list[PieceAEmporter]
    gestes: list[GesteFait]


class VisiteArchivee(BaseModel):
    intervention_id: str
    date_intervention: date | None
    client_nom: str | None
    type: str
    statut: str
    resultat: str | None
    symptome: str | None
    machine: str | None
    equipement_id: str | None
    duree_min: int | None
    compte_rendu: str | None
    rapport: str | None
    attribution: str | None


class ProfilTerrain(BaseModel):
    technicien: Technicien
    semaine: list[CarteIntervention]
    historique: list[VisiteArchivee]


class FilTerrain(BaseModel):
    technicien: Technicien
    jour: date
    jours: list[date]
    cartes: list[CarteIntervention]


class PieceCatalogue(BaseModel):
    ref: str
    designation: str
    prix_vente_ht: float


class Geste(BaseModel):
    """Un geste de terrain. Il s'ajoute au même journal que la supervision."""

    planif_id: str
    technicien_id: str
    type: Literal["piece_posee", "devis_demande", "controle_fait"]
    ref_piece: str | None = None
    quantite: int = 1
    note: str | None = None


class ReponseGeste(BaseModel):
    geste: GesteFait
    action: ActionResume | None = Field(description="L'action apparue dans la file du bureau")


class TraceExecution(BaseModel):
    """Un message du flux en direct de « Relancer Radar » (événements SSE sur /api/executions/flux)."""

    execution_id: str
    type: Literal["etape", "fin", "erreur"]
    etape: str | None = None
    objet: str | None = None
    lignes: int | None = None
    actions: int | None = None
    euros: float | None = None
    duree_ms: int | None = None
    detail: str | None = None


class ReponseRelance(BaseModel):
    execution_id: str
    deja_en_cours: bool = False


class Erreur(BaseModel):
    detail: str
    donnees: dict[str, Any] | None = None
