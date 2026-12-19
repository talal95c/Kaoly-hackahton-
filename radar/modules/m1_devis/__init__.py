"""M1 — Devis le jour même : chaque devis part vite, aucun ne reste sans relance."""

from .detecteur import detecter, indicateurs
from .manifeste import MANIFESTE
from .redaction import REDACTION

__all__ = ["MANIFESTE", "REDACTION", "detecter", "indicateurs"]
