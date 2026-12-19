"""Socle de données Radar : un fichier DuckDB construit à partir des 20 fichiers bruts.

Usage :
    from radar.socle import connexion
    con = connexion()                      # lecture seule, var/socle.duckdb (ou $RADAR_SOCLE)
    con.sql("select * from facturation where encore_facturable").fetchall()

Construction : `uv run python -m radar.socle.construire` (contrat des tables : radar/socle/VUES.md).
"""

from __future__ import annotations

import os
from pathlib import Path

import duckdb

RACINE = Path(__file__).resolve().parents[2]


def chemin_socle() -> str:
    """Chemin du fichier DuckDB : $RADAR_SOCLE, sinon <racine du dépôt>/var/socle.duckdb."""
    return os.environ.get("RADAR_SOCLE") or str(RACINE / "var" / "socle.duckdb")


def connexion(chemin: str | None = None, lecture_seule: bool = True) -> duckdb.DuckDBPyConnection:
    """Ouvre le socle. Lève FileNotFoundError s'il n'a pas encore été construit."""
    p = chemin or chemin_socle()
    if lecture_seule and not Path(p).exists():
        raise FileNotFoundError(f"Socle absent : {p}. Lancer `uv run python -m radar.socle.construire`.")
    return duckdb.connect(p, read_only=lecture_seule)
