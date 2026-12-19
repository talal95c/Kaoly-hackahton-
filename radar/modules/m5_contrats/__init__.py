"""M5 — Contrats : renouveler, reconquérir, abonner."""

from .detecteur import detecter, indicateurs
from .manifeste import MANIFESTE
from .redaction import REDACTION

__all__ = ["MANIFESTE", "REDACTION", "detecter", "indicateurs"]
