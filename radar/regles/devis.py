"""Règles du module M1 — Devis. Fonctions pures ; les chiffres viennent du socle, les constantes sont sourcées."""

from __future__ import annotations

import statistics
from datetime import date, timedelta

# Un devis demandé doit partir dans les deux jours. Source : mesure de M1 sur le socle (devis.csv) — les devis
# partis en deux jours au plus sont signés nettement plus souvent que les autres ; verbatim du commercial terrain
# (data/entretiens/12_commercial_terrain.md : « Nos devis partent en 48 heures »).
DELAI_ENVOI_JOURS = 2

# Une relance part quand un devis envoyé est resté sans réponse plus de sept jours, et tant que l'envoi
# date de moins de quatre-vingt-dix jours (au-delà, le devis est considéré comme perdu).
DELAI_RELANCE_JOURS = 7
FENETRE_RELANCE_JOURS = 90

# Fenêtres de mesure (jours).
FENETRE_INDICATEURS_JOURS = 365
FENETRE_HISTORIQUE_JOURS = 730

# Un historique plus petit que cela pour un même objet de devis ne donne pas un taux fiable : on prend le taux global.
HISTORIQUE_MINI = 30

# Marge d'un devis après le salaire des monteurs. Source : docs/RADAR.md section 5, d'après
# data/documents/comptes_simplifies_2024-2026.md (≈ 38 % avant la pose, ≈ 31 % après).
# À confirmer avec la DAF ; l'orchestrateur unifiera avec radar/regles/marge.py (module M2).
TAUX_MARGE_APRES_POSE = 0.31

# Validité d'un devis envoyé (usage de la maison, en jours).
VALIDITE_DEVIS_JOURS = 30

# Lignes types d'un devis de matériel ou de travaux (libellés, sans prix : le prix est celui des devis acceptés).
LIGNES_TYPES = (
    "Fourniture du matériel",
    "Pose et raccordement",
    "Mise en service et essais",
    "Reprise et évacuation de l'ancien matériel",
)

STATUTS_SANS_REPONSE = ("en_attente", "sans_reponse")


def echeance_envoi(date_demande: date) -> date:
    return date_demande + timedelta(days=DELAI_ENVOI_JOURS)


def delai_envoi(date_demande: date, date_envoi: date) -> int:
    return (date_envoi - date_demande).days


def est_rapide(date_demande: date, date_envoi: date) -> bool:
    return delai_envoi(date_demande, date_envoi) <= DELAI_ENVOI_JOURS


def marge(montant: float) -> float:
    return round(montant * TAUX_MARGE_APRES_POSE, 2)


def fourchette(montants: list[float]) -> tuple[float, float, float] | None:
    """(bas, médiane, haut) : premier quartile, médiane, troisième quartile. None sans historique."""
    if len(montants) < 4:
        return None
    q1, _, q3 = statistics.quantiles(montants, n=4, method="inclusive")
    return round(q1, 2), round(statistics.median(montants), 2), round(q3, 2)
