"""Configuration de Radar : tout ce qui se règle sans toucher au code."""

from __future__ import annotations

import os
from datetime import date
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_DATA = Path(os.environ.get("RADAR_DATA", RACINE / "data"))
DOSSIER_VAR = Path(os.environ.get("RADAR_VAR", RACINE / "var"))
CHEMIN_SOCLE = Path(os.environ.get("RADAR_SOCLE", DOSSIER_VAR / "socle.duckdb"))
CHEMIN_JOURNAL = Path(os.environ.get("RADAR_JOURNAL", DOSSIER_VAR / "journal.sqlite"))
DOSSIER_WEB = RACINE / "web" / "dist"


def date_reference() -> date:
    """Le « aujourd'hui » de Radar. Par défaut la date de l'export des données, pour des chiffres stables."""
    return date.fromisoformat(os.environ.get("RADAR_DATE_REFERENCE", "2026-12-01"))


# Objectif fixé par le tribunal (plan de sauvegarde) : résultat supplémentaire par an, en euros.
OBJECTIF_ANNUEL = float(os.environ.get("RADAR_OBJECTIF_ANNUEL", "1000000"))

# Routeur de modèles : deux niveaux, déclarés par chaque module dans son manifeste.
MODELES = {
    "masse": os.environ.get("RADAR_MODELE_MASSE", "gemini-flash-lite-latest"),
    "argumente": os.environ.get("RADAR_MODELE_ARGUMENTE", "gemini-pro-latest"),
}
# L'application est publique : plafond d'appels au modèle par jour, au-delà on sert les gabarits.
PLAFOND_IA_QUOTIDIEN = int(os.environ.get("RADAR_PLAFOND_IA", "300"))
# Délai minimal entre deux « Relancer Radar » (secondes).
DELAI_RELANCE_S = int(os.environ.get("RADAR_DELAI_RELANCE", "20"))
