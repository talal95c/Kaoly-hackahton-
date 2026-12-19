"""Mise en forme française des faits. C'est le code, jamais le modèle, qui écrit les nombres et les dates."""

from __future__ import annotations

import re
from datetime import date, datetime

from radar.contrats import Valeur

MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
FINE = "\u202f"  # espace fine insécable : séparateur de milliers
INSECABLE = "\u00a0"
_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}")
_EUROS = ("montant", "prix", "total", "tarif", "cout", "economie", "depense", "facture_ht", "facture_ttc", "encours")


def nombre(v: float, decimales: int = 0) -> str:
    entier, _, dec = f"{abs(v):.{decimales}f}".partition(".")
    groupes = []
    while len(entier) > 3:
        groupes.insert(0, entier[-3:])
        entier = entier[:-3]
    groupes.insert(0, entier)
    texte = FINE.join(groupes) + (("," + dec) if decimales else "")
    return ("-" if v < 0 else "") + texte


def euros(v: float) -> str:
    return f"{nombre(v, 2)}{INSECABLE}€"


def date_fr(d: date) -> str:
    return f"{'1er' if d.day == 1 else d.day} {MOIS[d.month - 1]} {d.year}"


def formater_fait(cle: str, valeur: Valeur) -> str:
    """Texte français d'un fait, d'après son type et son nom."""
    if valeur is None:
        return ""
    if isinstance(valeur, bool):
        return "oui" if valeur else "non"
    if isinstance(valeur, (date, datetime)):
        return date_fr(valeur)
    if isinstance(valeur, str):
        if _ISO.match(valeur):
            try:
                return date_fr(date.fromisoformat(valeur[:10]))
            except ValueError:
                return valeur
        return valeur
    if any(m in cle for m in _EUROS):
        return euros(float(valeur))
    if cle.startswith("taux") or cle.endswith("_pct"):
        return f"{nombre(float(valeur), 1)}{INSECABLE}%"
    if isinstance(valeur, int) or float(valeur).is_integer():
        # Une année ou un identifiant numérique ne prend pas de séparateur de milliers.
        if "annee" in cle or cle.endswith("_id"):
            return str(int(valeur))
        return nombre(float(valeur))
    return nombre(float(valeur), 1)


_VARIABLE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")


def remplir(gabarit: str, faits: dict[str, Valeur]) -> str:
    """Remplace chaque {{fait}} par sa valeur formatée. Une variable inconnue ou sans valeur reste telle quelle :
    le contrôleur la verra et rejettera le document."""
    return _VARIABLE.sub(
        lambda m: formater_fait(m.group(1), faits[m.group(1)]) if faits.get(m.group(1)) is not None else m.group(0), gabarit
    )
