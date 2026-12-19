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


# Routeur de modèles : deux niveaux, déclarés par chaque module dans son manifeste.
MODELES = {
    # Testés par un appel réel le 19 décembre 2026 (orchestration/notes-infra.md) : les alias « -latest » et Pro
    # ne sont pas ouverts à notre clé. Flash-Lite répond en moins d'une seconde ; Flash raisonne mieux mais met
    # de 20 à 40 s : il rédige à l'avance les documents argumentés, et le direct retombe sur Flash-Lite.
    "masse": os.environ.get("RADAR_MODELE_MASSE", "gemini-3.5-flash-lite"),
    "argumente": os.environ.get("RADAR_MODELE_ARGUMENTE", "gemini-3.8-flash"),
}
# Délai maximal d'un appel au modèle (secondes), puis repli sur le modèle de masse.
DELAI_IA_S = int(os.environ.get("RADAR_DELAI_IA", "40"))
# L'application est publique : plafond d'appels au modèle par jour, au-delà on sert les gabarits.
PLAFOND_IA_QUOTIDIEN = int(os.environ.get("RADAR_PLAFOND_IA", "300"))
# Délai minimal entre deux « Relancer Radar » (secondes).
DELAI_RELANCE_S = int(os.environ.get("RADAR_DELAI_RELANCE", "20"))
