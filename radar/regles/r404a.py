"""R404A : échéances légales, critère de choix des machines et classement.

Sources : règlement (UE) 2024/573 (gaz à effet de serre fluorés), article 13 ;
`docs/research/compte_a_rebours_radar.py` (classement, objets de devis) ; mémo QHSE `data/documents/memo_fluides_frigorigenes_2026.md`.
"""

from __future__ import annotations

from datetime import date

from radar.regles.fluides import PRG, SEUIL_PRG_INTERDIT

FLUIDE = "R404A"
PRG_R404A = PRG[FLUIDE]
SEUIL_PRG = SEUIL_PRG_INTERDIT  # PRG >= 2 500 : entretien au fluide régénéré ou recyclé seulement
DATE_FIN_FLUIDE_NEUF = date(2025, 1, 1)  # règlement (UE) 2024/573 art. 13 : plus de fluide neuf pour l'entretien
DATE_FIN_FLUIDE_RECYCLE = date(2029, 12, 31)  # art. 13 : plus aucun entretien au R404A après cette date

SEUIL_PANNES = 3  # une machine qui tombe en panne 3 fois en 24 mois mérite un devis de remplacement
FENETRE_PANNES_MOIS = 24
DELAI_RAPIDE_JOURS = 2  # devis envoyé en moins de 2 jours : « rapide » (recherche compte_a_rebours_radar.py)
HORIZON_VISITE_JOURS = 7  # la semaine du technicien : horizon d'urgence quand une visite est planifiée

# Type de machine -> objet du devis de remplacement (table `devis`) ; sinon objet générique.
OBJET_DEVIS = {
    "Armoire réfrigérée": "Remplacement armoire réfrigérée",
    "Vitrine réfrigérée": "Remplacement vitrine réfrigérée",
    "Saladette / table réfrigérée": "Remplacement saladette / table réfrigérée",
    "Chambre froide positive": "Remplacement chambre froide positive",
    "Chambre froide négative": "Remplacement chambre froide négative",
    "Groupe de condensation": "Remplacement groupe de condensation",
    "Cellule de refroidissement": "Remplacement cellule de refroidissement",
}
OBJET_GENERIQUE = "Remplacement équipement"

# Points du classement : chaque critère pèse comme dans la recherche ; une visite planifiée cette semaine pèse net.
POINTS_PAR_PANNE = 2.0
EUROS_REPARATIONS_PAR_POINT = 500.0
ANS_PAR_POINT = 5.0
SEUIL_TEQ_GROS = 50.0  # tonnes éq. CO2 : contrôle tous les 6 mois au-dessus
POINTS_GROS_TEQ = 2.0
POINTS_CONTROLE_EN_RETARD = 1.0
POINTS_VISITE_SEMAINE = 3.0
POINTS_REFERENCE = 10.0  # un classement de 10 points = facteur 1 sur le score d'euros


def objet_devis(type_machine: str | None) -> str:
    return OBJET_DEVIS.get(type_machine or "", OBJET_GENERIQUE)


def points(pannes: int, montant_reparations: float, age_ans: float | None, teq: float | None, controle_en_retard: bool, visite_semaine: bool) -> float:
    total = POINTS_PAR_PANNE * pannes + montant_reparations / EUROS_REPARATIONS_PAR_POINT + (age_ans or 0.0) / ANS_PAR_POINT
    if teq is not None and teq >= SEUIL_TEQ_GROS:
        total += POINTS_GROS_TEQ
    if controle_en_retard:
        total += POINTS_CONTROLE_EN_RETARD
    if visite_semaine:
        total += POINTS_VISITE_SEMAINE
    return round(total, 2)


def facteur_priorite(points_classement: float) -> float:
    """Multiplie le score d'euros : les machines les plus malades remontent dans la file."""
    return max(0.5, min(2.0, points_classement / POINTS_REFERENCE))
