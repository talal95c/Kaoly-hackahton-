"""Le registre : il découvre les modules.

Un module est un dossier de radar/modules/ qui exporte MANIFESTE, detecter() et REDACTION.
Ajouter un huitième module, c'est ajouter un dossier : aucune liste centrale à modifier. Les routes de l'API,
la navigation, le compteur et le schéma d'architecture se déduisent de ce registre.
"""

from __future__ import annotations

import importlib
import pkgutil
from dataclasses import dataclass
from datetime import date
from typing import Callable

import duckdb

import radar.modules
from radar.contrats import Action, ConsigneRedaction, Indicateur, ManifesteModule


@dataclass(frozen=True)
class Module:
    manifeste: ManifesteModule
    detecter: Callable[[duckdb.DuckDBPyConnection, date], list[Action]]
    redaction: ConsigneRedaction
    indicateurs: Callable[[duckdb.DuckDBPyConnection, date], list[Indicateur]] | None = None


_cache: dict[str, Module] | None = None


def modules() -> dict[str, Module]:
    """Tous les modules découverts, par identifiant, dans l'ordre de leur manifeste."""
    global _cache
    if _cache is None:
        trouves = []
        for info in pkgutil.iter_modules(radar.modules.__path__):
            if not info.ispkg:
                continue
            paquet = importlib.import_module(f"radar.modules.{info.name}")
            if not hasattr(paquet, "MANIFESTE"):
                continue
            trouves.append(
                Module(paquet.MANIFESTE, paquet.detecter, paquet.REDACTION, getattr(paquet, "indicateurs", None))
            )
        _cache = {m.manifeste.id: m for m in sorted(trouves, key=lambda m: m.manifeste.ordre)}
    return _cache


def module(identifiant: str) -> Module:
    return modules()[identifiant]
