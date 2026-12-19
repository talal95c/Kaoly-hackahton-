"""Marge d'un devis de remplacement, après pose.

Source : docs/RADAR.md section 5, estimée d'après `data/documents/comptes_simplifies_2024-2026.md`.
"""

from __future__ import annotations

TAUX_MARGE_APRES_POSE = 0.31  # 31 % du montant HT d'un remplacement reste au résultat une fois la machine posée


def marge(montant_ht: float) -> float:
    """Part du montant HT qui va au résultat, arrondie au centime."""
    return round(montant_ht * TAUX_MARGE_APRES_POSE, 2)
