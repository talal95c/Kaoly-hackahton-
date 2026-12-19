"""TVA applicable aux prestations de dépannage et aux pièces (taux normal)."""

TAUX_TVA = 0.20
DELAI_PAIEMENT_JOURS = 30  # conditions de règlement de la grille tarifaire 2026


def ttc(montant_ht: float) -> float:
    return round(montant_ht * (1 + TAUX_TVA), 2)
