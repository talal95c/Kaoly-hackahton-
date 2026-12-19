"""Le contrôleur déterministe, entre l'IA et l'humain.

Avant d'entrer dans la file, un document rédigé est relu par du code : tout nombre, toute date et tout
identifiant du texte doit correspondre à un fait calculé de l'action. Sinon : rejet, nouvelle rédaction,
puis gabarit de secours (affiché comme tel). Aucun modèle n'intervient ici.
"""

from __future__ import annotations

import re

from radar.contrats import Controle, Valeur
from radar.formats import FINE, INSECABLE, formater_fait

# Un nombre tel que le code les écrit (milliers séparés par une espace insécable) ou tel qu'un modèle le taperait.
_NOMBRE = re.compile(rf"\d+(?:[{FINE}{INSECABLE}]\d{{3}})*(?:[.,]\d+)?")
# Un identifiant métier : LY26-5799, EQ-207240, CLI-18816, COMP-GLA-100, FA2026-01234…
_IDENTIFIANT = re.compile(r"\b[A-Z]{2,}[A-Z0-9]*(?:-[A-Z0-9]+)+\b|\b\d{3}[A-Z]{2}\d{4}\b")
_VARIABLE = re.compile(r"\{\{[^}]*\}\}")


def _normaliser(nombre: str) -> str:
    n = nombre.replace(FINE, "").replace(INSECABLE, "").replace(" ", "").replace(",", ".")
    if "." in n:
        n = n.rstrip("0").rstrip(".")
    return n.lstrip("0") or "0"


def _nombres(texte: str) -> list[str]:
    return [_normaliser(n) for n in _NOMBRE.findall(texte)]


def controler(objet: str, corps: str, faits: dict[str, Valeur]) -> Controle:
    """Vérifie que le document ne contient aucune valeur absente des faits."""
    texte = f"{objet}\n{corps}"
    autorises_nombres: set[str] = set()
    autorises_textes: list[str] = []
    for cle, valeur in faits.items():
        if valeur is None:
            continue
        for forme in (formater_fait(cle, valeur), str(valeur)):
            autorises_nombres.update(_nombres(forme))
            autorises_textes.append(forme)
    ecarts: list[str] = []
    for variable in _VARIABLE.findall(texte):
        ecarts.append(f"variable inconnue {variable}")
    verifies = 0
    for brut in _NOMBRE.findall(texte):
        verifies += 1
        if _normaliser(brut) not in autorises_nombres:
            ecarts.append(f"nombre « {brut} » absent des faits")
    reference = "\n".join(autorises_textes)
    for ident in _IDENTIFIANT.findall(texte):
        verifies += 1
        if ident not in reference:
            ecarts.append(f"identifiant « {ident} » absent des faits")
    return Controle(conforme=not ecarts, ecarts=list(dict.fromkeys(ecarts))[:20], verifies=verifies)
