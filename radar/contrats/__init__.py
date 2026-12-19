"""Contrats partagés de Radar.

Tout ce qui circule entre le socle, les modules, la rédaction, le contrôleur, le journal,
l'API et le front est décrit ici. Fichier partagé : seul l'orchestrateur le modifie
(voir orchestration/COORDINATION.md, « Changer un contrat »).

Règle d'or : le code calcule, l'IA rédige. Tout nombre d'un document vient de `Action.faits`.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

Site = Literal["paris", "lyon"]
NatureMontant = Literal["recurrent_annuel", "ponctuel", "tresorerie"]
"""recurrent_annuel : revient chaque année (contrat, marge récurrente) ;
ponctuel : gagné une fois (facture oubliée, garantie, devis) ;
tresorerie : déjà facturé, à encaisser (M7) — jamais additionné au résultat."""

NiveauRedaction = Literal["masse", "argumente"]
"""masse : modèle rapide et peu cher (relances) ; argumente : modèle fort (devis R404A, litiges)."""

Statut = Literal["a_valider", "validee", "deposee", "encaissee", "ignoree"]
Valeur = str | int | float | bool | None


class Preuve(BaseModel):
    """Une ligne de fichier brut qui justifie l'action. Relue en direct dans le socle à l'affichage."""

    fichier: str = Field(description="Chemin relatif du fichier brut, ex. data/interventions/interventions_lyon.csv")
    ligne: int | None = Field(default=None, description="Numéro de ligne dans le fichier (en-tête = 1)")
    table: str = Field(description="Table du socle où relire la ligne")
    cle: str = Field(description="Identifiant de la ligne (n° de bon, n° de facture, equipement_id…)")
    libelle: str = Field(description="Ce que prouve cette ligne, en français, pour l'écran")
    extrait: dict[str, Valeur] = Field(default_factory=dict, description="Colonnes utiles → valeur")
    negative: bool = Field(
        default=False,
        description="Preuve d'absence : `requete` doit rendre 0 ligne dans le socle (ex. aucune facture pour ce bon)",
    )
    requete: str | None = Field(default=None, description="Pour une preuve d'absence : SELECT count(*) relu en direct")


class LigneCalcul(BaseModel):
    """Une ligne du détail de calcul d'un montant."""

    libelle: str
    quantite: float | None = None
    unite: str | None = None
    prix_unitaire: float | None = None
    montant: float
    source: str | None = Field(default=None, description="D'où vient le prix : grille 2026, catalogue, contrat…")


class Action(BaseModel):
    """Une action chiffrée produite par un détecteur. Immuable : son état vit dans le journal."""

    id: str = Field(description="Identifiant stable : '<module>:<cle>', ex. 'm3:LY26-5799'")
    module: str = Field(description="Identifiant du module, ex. 'm3'")
    type_action: str = Field(description="ex. facture_a_emettre, relance_impaye, devis_remplacement")
    titre: str
    resume: str = Field(description="Une phrase : quoi faire et pourquoi")
    site: Site
    client_id: str
    client_nom: str
    machine_id: str | None = None
    technicien_id: str | None = None
    montant: float = Field(description="Montant en euros, calculé par les règles")
    unite_montant: Literal["HT", "TTC"] = "HT"
    nature_montant: NatureMontant
    contribution_resultat: float | None = Field(
        default=None,
        description="Part du montant qui va au résultat (marge d'un devis). None : tout le montant y va.",
    )
    probabilite: float = Field(default=1.0, ge=0, le=1, description="Chance d'aboutir, mesurée sur l'historique")
    echeance: date | None = None
    echeance_libelle: str | None = Field(default=None, description="ex. 'Règle des 6 semaines'")
    score: float = Field(default=0, description="Tri de la file : valeur × probabilité × urgence")
    regle_id: str = Field(description="Identifiant de la règle appliquée, ex. 'facturation.hors_contrat.depannage'")
    calcul: list[LigneCalcul] = Field(default_factory=list)
    preuves: list[Preuve] = Field(default_factory=list)
    faits: dict[str, Valeur] = Field(
        default_factory=dict,
        description="Faits typés passés à la rédaction ; le contrôleur n'accepte dans le document que ces valeurs",
    )
    question: str | None = Field(default=None, description="Question fermée à l'utilisateur en cas de doute")


class Controle(BaseModel):
    """Verdict du contrôleur déterministe sur un document."""

    conforme: bool
    ecarts: list[str] = Field(default_factory=list, description="Nombres, dates, identifiants absents des faits")
    verifies: int = Field(default=0, description="Nombre de valeurs vérifiées dans le texte")


class Document(BaseModel):
    """Le document prêt à partir, attaché à une action."""

    action_id: str
    type_document: str = Field(description="facture, relance, devis, proposition, dossier_garantie, avoir…")
    destinataire: str | None = None
    objet: str
    corps: str
    origine: Literal["ia", "gabarit", "modifie"] = Field(description="ia : rédigé par le modèle ; gabarit : modèle rempli par le code")
    modele: str | None = None
    version_prompt: str | None = None
    precalcule: bool = Field(default=False, description="Rédigé à l'avance par le vrai modèle, servi depuis le journal")
    redige_le: datetime | None = None
    jetons_entree: int = 0
    jetons_sortie: int = 0
    duree_ms: int = 0
    cout_eur: float = 0
    tentatives: int = 1
    controle: Controle | None = None


class Evenement(BaseModel):
    """Une ligne du journal en ajout seul."""

    id: int | None = None
    horodatage: datetime
    action_id: str | None = None
    type: str = Field(
        description="creee, redigee, controlee, validee, modifiee, ignoree, deposee, encaissee, geste_terrain, execution…"
    )
    acteur: str = Field(default="radar", description="radar, bureau, technicien:<id>, ia:<modele>")
    donnees: dict[str, Any] = Field(default_factory=dict)


class Entretien(BaseModel):
    """Ce qui est dit en entretien, à confronter au chiffre mesuré."""

    qui: str
    citation: str
    fichier: str


class Indicateur(BaseModel):
    """Un chiffre mesuré par le module sur le socle, affiché en tête d'écran."""

    cle: str
    libelle: str
    valeur: float
    unite: Literal["eur", "nombre", "pourcent", "jours"] = "nombre"


class ManifesteModule(BaseModel):
    """La carte d'identité d'un module. Le registre découvre les dossiers qui en exportent un."""

    id: str = Field(description="ex. 'm3'")
    code: str = Field(description="ex. 'M3'")
    nom: str = Field(description="ex. 'Tout facturer'")
    promesse: str = Field(description="Une phrase pour l'écran")
    ordre: int
    lit: list[str] = Field(description="Tables du socle lues par le détecteur")
    regle: str = Field(description="La règle métier, en une ou deux phrases")
    source_regle: str | None = Field(default=None, description="Référence : grille 2026, règlement UE 2024/573…")
    types_action: list[str]
    type_document: str
    niveau_redaction: NiveauRedaction
    nature_montant: NatureMontant
    entretien: Entretien | None = None


class EtapeExecution(BaseModel):
    etape: str
    objet: str
    lignes: int | None = None
    actions: int | None = None
    euros: float | None = None
    duree_ms: int = 0
    detail: str | None = None


class Execution(BaseModel):
    """Une exécution complète de la chaîne (fichiers bruts → actions)."""

    id: str
    debut: datetime
    fin: datetime | None = None
    declencheur: str = Field(description="fabrication de l'image, bouton Relancer Radar…")
    date_reference: date
    etapes: list[EtapeExecution] = Field(default_factory=list)
    lignes_lues: int = 0
    actions: int = 0
    euros: float = 0
    duree_ms: int = 0


class ConsigneRedaction(BaseModel):
    """Ce qu'un module demande à la rédaction. Le modèle écrit avec des variables {{fait}} :
    il ne tape jamais un chiffre, c'est le code qui les remplace puis le contrôleur qui vérifie."""

    type_document: str
    version: str = Field(description="Version du prompt : entre dans la clé de cache des brouillons")
    destinataire: str = Field(default="{{client_nom}}", description="Gabarit du destinataire")
    consigne: str = Field(description="Ce que le document doit dire, pour le modèle")
    gabarit_objet: str = Field(description="Objet de secours, avec variables {{fait}}")
    gabarit_corps: str = Field(description="Corps de secours, avec variables {{fait}} : affiché comme gabarit")
