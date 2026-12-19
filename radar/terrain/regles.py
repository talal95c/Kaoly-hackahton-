"""Règles de la version technicien : constantes nommées et sourcées.

- Garanties constructeurs : `data/documents/garanties_fabricants.md` (mémo achats, mars 2025), durée des
  pièces comptée depuis la mise en service ; demande au fabricant sous 60 jours après le remplacement.
- Échéance du R404A : règlement (UE) 2024/573, art. 13 (voir `radar/regles/fluides.py`) : entretien au gaz
  recyclé seulement, jusqu'à fin 2029.
- Marge après pose d'un remplacement : `docs/RADAR.md`, section 5.
- Facturation d'un geste de terrain : `radar/regles/facturation.py` (grille 2026), durée par défaut annoncée.
"""

from __future__ import annotations

from datetime import date

# Durée de garantie des pièces, en mois depuis la mise en service (garanties_fabricants.md).
GARANTIE_MOIS_PAR_MARQUE: dict[str, int] = {
    "Polarys": 24,
    "Glacéo": 24,
    "Vulcane": 24,
    "Frigonord": 12,
    "Thermaline": 12,
    "Inoxa": 12,
    "Kalda": 12,
}
SOURCE_GARANTIES = "data/documents/garanties_fabricants.md"
DELAI_DEMANDE_GARANTIE_JOURS = 60  # garanties_fabricants.md : au-delà, refus systématique

# Fin de l'entretien des machines au R404A (règlement UE 2024/573, art. 13 ; mémo fluides 2026).
FIN_ENTRETIEN_R404A = date(2029, 12, 31)
FLUIDE_A_REMPLACER = "R404A"

# Marge après pose estimée d'un remplacement de machine (docs/RADAR.md, section 5).
from radar.regles.marge import TAUX_MARGE_APRES_POSE as MARGE_APRES_POSE_ESTIMEE  # noqa: F401

# Durée de main-d'œuvre quand le technicien ne la saisit pas : annoncée comme telle dans le calcul.
DUREE_PAR_DEFAUT_MIN = 60

# Taux de signature : devis envoyés vite (moins de 2 jours après la demande).
DELAI_DEVIS_RAPIDE_JOURS = 2

# Historique de pannes pris en compte sur la carte.
FENETRE_PANNES_MOIS = 24

# Pièces à emporter : nombre de pièces proposées, et nombre minimal d'interventions comparables pour
# retenir un groupe (sinon on élargit : même type et marque, puis même type de machine).
PIECES_PROPOSEES = 3
MIN_INTERVENTIONS_COMPARABLES = 5

# Taille maximale d'une photo ou d'un enregistrement envoyé depuis le téléphone.
TAILLE_MAX_PHOTO_OCTETS = 8 * 1024 * 1024
TAILLE_MAX_AUDIO_OCTETS = 20 * 1024 * 1024

SITES_AGENCES = {"Gennevilliers": "paris", "Vénissieux": "lyon"}


def site_agence(agence: str | None) -> str:
    return SITES_AGENCES.get(agence or "", "paris" if (agence or "").lower().startswith("genn") else "lyon")
