"""Fluides frigorigènes : PRG et fréquence des contrôles d'étanchéité.

Source : `data/documents/memo_fluides_frigorigenes_2026.md` (mémo QHSE, janvier 2026).
"""

from __future__ import annotations

PRG: dict[str, int] = {
    "R404A": 3922,
    "R134a": 1430,
    "R452A": 2140,
    "R449A": 1397,
    "R290": 3,
    "R744": 1,
}
SEUIL_PRG_INTERDIT = 2500  # règlement (UE) 2024/573 art. 13 : entretien au gaz recyclé seulement, fin 2029


def teq_co2(charge_kg: float | None, fluide: str | None) -> float | None:
    """Tonnes équivalent CO2 = charge (kg) × PRG ÷ 1 000."""
    if charge_kg is None or fluide not in PRG:
        return None
    return charge_kg * PRG[fluide] / 1000.0


def frequence_controle_mois(teq: float | None) -> int | None:
    """Contrôle d'étanchéité : tous les 12 mois dès 5 t éq. CO2, tous les 6 mois dès 50 t."""
    if teq is None:
        return None
    if teq >= 50:
        return 6
    if teq >= 5:
        return 12
    return None
