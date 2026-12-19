"""Règles des contrats de maintenance (M5) — fonctions pures.

Source des tarifs : `data/documents/conditions_contrats_2026.md` (tableau « Les trois formules »).
Prix annuel HT catalogue = prix de base + prix par équipement (jusqu'à 10 % de remise possible, non appliquée ici).
Ce que couvre chaque formule en dépannage : Essentiel = déplacement ; Confort = déplacement + main-d'œuvre ;
Premium = déplacement + main-d'œuvre + pièces.
"""

from __future__ import annotations

from dataclasses import dataclass

# (prix de base HT, prix HT par équipement) — conditions_contrats_2026.md
TARIFS_FORMULES: dict[str, tuple[float, float]] = {
    "Essentiel": (480.0, 60.0),
    "Confort": (890.0, 110.0),
    "Premium": (1450.0, 190.0),
}
ORDRE_PRIX = ("Essentiel", "Confort", "Premium")  # du moins cher au plus cher

# Ce que le contrat prend en charge en dépannage (même document).
COUVRE_MAIN_OEUVRE = {"Confort", "Premium"}
COUVRE_PIECES = {"Premium"}

# Reconduction expresse : contrats signés depuis le 1er janvier 2023 (même document).
HORIZON_RENOUVELLEMENT_JOURS = 183  # six mois

# Abonnement : au moins 3 dépannages hors contrat sur 12 mois (entretien 12, commercial terrain).
SEUIL_DEPANNAGES = 3
FENETRE_MOIS = 12

# HYPOTHÈSES de travail, pas des mesures (docs/RADAR.md, M5) : à dire telles quelles à l'écran.
PROBABILITE_RECONQUETE = 0.30
PROBABILITE_ABONNEMENT = 0.25


@dataclass(frozen=True)
class Offre:
    formule: str
    prix_base: float
    prix_equipement: float
    nb_equipements: int
    prix_annuel: float
    couvert: float
    economie: float


def prix_contrat(formule: str, nb_equipements: int) -> float:
    base, par_machine = TARIFS_FORMULES[formule]
    return round(base + par_machine * max(nb_equipements, 1), 2)


def couvert(formule: str, deplacement: float, main_oeuvre: float, pieces: float) -> float:
    """Ce que le client aurait économisé en dépannage s'il avait eu cette formule."""
    total = deplacement
    if formule in COUVRE_MAIN_OEUVRE:
        total += main_oeuvre
    if formule in COUVRE_PIECES:
        total += pieces
    return round(total, 2)


def formule_proposee(deplacement: float, main_oeuvre: float, pieces: float, nb_equipements: int) -> Offre | None:
    """La formule la moins chère dont le prix est inférieur à ce qu'elle aurait couvert ; None si aucune n'économise."""
    nb = max(nb_equipements, 1)
    for formule in ORDRE_PRIX:
        prix = prix_contrat(formule, nb)
        pris = couvert(formule, deplacement, main_oeuvre, pieces)
        if prix < pris:
            base, par_machine = TARIFS_FORMULES[formule]
            return Offre(formule, base, par_machine, nb, prix, pris, round(pris - prix, 2))
    return None


# Ce que chaque formule apporte, en clair (même document), pour la proposition écrite.
DESCRIPTIF_FORMULES: dict[str, str] = {
    "Essentiel": "1 visite préventive par an, déplacement de dépannage inclus, intervention sous 48 h ouvrées, contrôle d'étanchéité réglementaire inclus",
    "Confort": "2 visites préventives par an, déplacement et main-d'œuvre de dépannage inclus, intervention sous 24 h ouvrées, contrôle d'étanchéité réglementaire inclus",
    "Premium": "2 visites préventives par an, déplacement, main-d'œuvre et pièces de dépannage inclus, intervention sous 4 h pour les urgences, contrôle d'étanchéité inclus, portail client",
}
