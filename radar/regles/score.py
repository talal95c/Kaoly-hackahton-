"""Le tri de la file : valeur × probabilité × urgence. Une seule formule pour tous les modules."""

from __future__ import annotations

from datetime import date


def urgence(echeance: date | None, date_reference: date, horizon_jours: int) -> float:
    """De 1 (échéance lointaine ou absente) à 2 (échéance aujourd'hui ou dépassée)."""
    if echeance is None or horizon_jours <= 0:
        return 1.0
    restant = (echeance - date_reference).days
    return 1.0 + min(1.0, max(0.0, 1.0 - restant / horizon_jours))


def score(montant: float, probabilite: float, echeance: date | None, date_reference: date, horizon_jours: int = 42) -> float:
    return round(montant * probabilite * urgence(echeance, date_reference, horizon_jours), 2)
