"""M3 — Tout facturer : rien de ce qui est fait ne se perd."""

from .detecteur import detecter, indicateurs
from .manifeste import MANIFESTE
from .redaction import REDACTION

__all__ = ["MANIFESTE", "REDACTION", "detecter", "indicateurs"]
