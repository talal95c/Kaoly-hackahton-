"""Le contrôleur déterministe, entre l'IA et l'humain.

Avant d'entrer dans la file, un document rédigé est relu par du code : tout nombre, toute date et tout
identifiant du texte doit correspondre à un fait calculé de l'action. Sinon : rejet, nouvelle rédaction,
puis gabarit de secours (affiché comme tel). Aucun modèle n'intervient ici.

Les faits courts (montants, dates, compteurs) autorisent leurs nombres partout dans le texte. Les faits
longs (texte libre d'un technicien, détail des lignes) n'autorisent leurs nombres que cités mot pour mot :
un chiffre isolé pris dans une note de technicien ne peut pas servir de caution à un chiffre inventé.
"""

from __future__ import annotations

import re

from radar.contrats import Controle, Valeur
from radar.formats import FINE, INSECABLE, formater_fait

# Un nombre tel que le code les écrit (milliers séparés par une espace insécable) ou tel qu'un modèle le taperait.
_NOMBRE = re.compile(rf"\d{{1,3}}(?:[,{FINE}{INSECABLE}]\d{{3}})+(?:\.\d+)?(?!\d)|\d+(?:[.,]\d+)?")
_MILLIERS_EN = re.compile(r"\d{1,3}(?:,\d{3})+(?:\.\d+)?")
# Un identifiant métier : LY26-5799, EQ-207240, CLI-18816, COMP-GLA-100, PLAN-2026-0023, 411LY0374…
_IDENTIFIANT = re.compile(r"\b[A-Z]{2,}[A-Z0-9]*(?:-[A-Z0-9]+)+\b|\b\d{3}LY\d{4}\b")
_VARIABLE = re.compile(r"\{\{[^}]*\}\}")
# Ce qui contient des chiffres sans être un nombre : noms de fluides, CO2, ordinal « 1er ».
_NEUTRES = re.compile(r"\bR\d{2,4}[A-Za-z]?\b|\bCO2\b|\b1er\b|\b(?:1st|2nd|3rd)\b")
_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}")
FAIT_LONG = 40  # caractères : au-delà, un fait textuel n'autorise que des citations exactes


def _normaliser(nombre: str) -> str:
    n = nombre.replace(FINE, "").replace(INSECABLE, "").replace(" ", "")
    # English thousands (1,234.50) lose their commas; otherwise a comma is a decimal point (3,5).
    n = n.replace(",", "") if _MILLIERS_EN.fullmatch(n) else n.replace(",", ".")
    if "." in n:
        n = n.rstrip("0").rstrip(".")
    return n.lstrip("0") or "0"


def controler(objet: str, corps: str, faits: dict[str, Valeur]) -> Controle:
    """Vérifie que le document ne contient aucune valeur absente des faits."""
    texte = f"{objet}\n{corps}"
    nombres_ok: set[str] = set()
    identifiants_ok: set[str] = set()
    for cle, valeur in faits.items():
        if valeur is None:
            continue
        formes = {formater_fait(cle, valeur)}
        # La forme brute d'une date ISO (2026-12-03) n'est pas une forme d'écriture : elle autoriserait 12, 3…
        if not (isinstance(valeur, str) and _ISO.match(valeur)):
            formes.add(str(valeur))
        for forme in formes:
            identifiants_ok.update(_IDENTIFIANT.findall(forme))
            # Citation exacte d'un fait long : retirée du texte avant le contrôle des nombres.
            if len(forme) > FAIT_LONG:
                if forme in texte:
                    texte = texte.replace(forme, " ")
                continue
            nombres_ok.update(_normaliser(n) for n in _NOMBRE.findall(_NEUTRES.sub(" ", forme)))
    ecarts: list[str] = [f"variable inconnue ou sans valeur {v}" for v in _VARIABLE.findall(texte)]
    verifies = 0
    for ident in _IDENTIFIANT.findall(texte):
        verifies += 1
        if ident not in identifiants_ok:
            ecarts.append(f"identifiant « {ident} » absent des faits")
    sans_ident = _NEUTRES.sub(" ", _IDENTIFIANT.sub(" ", texte))
    for brut in _NOMBRE.findall(sans_ident):
        verifies += 1
        if _normaliser(brut) not in nombres_ok:
            ecarts.append(f"nombre « {brut} » absent des faits")
    return Controle(conforme=not ecarts, ecarts=list(dict.fromkeys(ecarts))[:20], verifies=verifies)
