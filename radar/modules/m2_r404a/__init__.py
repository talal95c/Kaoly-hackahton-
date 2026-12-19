"""M2 — R404A : un devis de remplacement argumenté pour chaque machine que la loi condamne et qui tombe en panne."""

from .detecteur import detecter, indicateurs
from .manifeste import MANIFESTE
from .redaction import REDACTION

__all__ = ["MANIFESTE", "REDACTION", "detecter", "indicateurs"]
