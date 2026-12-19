"""English formatting of facts ("3 December 2026", "1,234", "€1,234.50"). Code, never the model, writes numbers and dates.

Function names (date_fr, euros, nombre) are kept for compatibility; output is English.
"""

from __future__ import annotations

import re
from datetime import date, datetime

from radar.contrats import Valeur

MOIS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
JOURS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
MILLIERS = ","  # thousands separator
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
    texte = MILLIERS.join(groupes) + (("." + dec) if decimales else "")
    return ("-" if v < 0 else "") + texte


def euros(v: float) -> str:
    return ("-" if v < 0 else "") + f"€{nombre(abs(v), 2)}"


def date_fr(d: date) -> str:
    return f"{d.day} {MOIS[d.month - 1]} {d.year}"


date_en = date_fr


def formater_fait(cle: str, valeur: Valeur) -> str:
    """English text of a fact, from its type and name."""
    if valeur is None:
        return ""
    if isinstance(valeur, bool):
        return "yes" if valeur else "no"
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
        return f"{nombre(float(valeur), 1)}%"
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


# English names of the equipment categories and quote subjects of the exports (categories, not proper names).
TYPES_EN = {
    "vitrine réfrigérée": "refrigerated display case",
    "chambre froide positive": "walk-in cooler",
    "chambre froide négative": "walk-in freezer",
    "saladette / table réfrigérée": "refrigerated prep table",
    "cellule de refroidissement": "blast chiller",
    "machine à glaçons": "ice machine",
    "four mixte": "combi oven",
    "lave-vaisselle à capot": "hood dishwasher",
    "hotte d\u2019extraction": "extraction hood",
    "hotte d\x27extraction": "extraction hood",
    "armoire réfrigérée": "refrigerated cabinet",
    "groupe de condensation": "condensing unit",
    "fourneau / plaque": "range / cooktop",
    "équipement": "equipment",
    "machine": "machine",
}
_OBJETS_EN = {
    "extension / ajout matériel": "Extension / additional equipment",
    "contrat de maintenance": "Maintenance contract",
    "réparation lourde": "Major repair",
    "installation chambre froide / cuisine complète": "Cold room / full kitchen installation",
}


def type_en(t: str | None) -> str | None:
    """English name of an equipment category (« Machine à glaçons » → « ice machine »); unknown values unchanged."""
    if not t:
        return t
    return TYPES_EN.get(t.strip().lower(), t)


def objet_en(o: str | None) -> str | None:
    """English quote subject (« Remplacement vitrine réfrigérée » → « Replacement: refrigerated display case »)."""
    if not o:
        return o
    cle = o.strip().lower()
    if cle in _OBJETS_EN:
        return _OBJETS_EN[cle]
    if cle.startswith("remplacement "):
        return f"Replacement: {type_en(cle[len('remplacement '):])}"
    return o
