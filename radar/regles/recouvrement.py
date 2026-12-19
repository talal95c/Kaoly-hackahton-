"""Règles du recouvrement (M7) — fonctions pures et constantes sourcées.

Une facture est en retard si elle n'est pas réglée et si son échéance est dépassée. Elle est « jamais relancée »
si `nb_relances` vaut 0. Entre professionnels, toute relance rappelle les pénalités de retard et l'indemnité
forfaitaire de recouvrement.
"""

from __future__ import annotations

from datetime import date
from statistics import median

# Code de commerce, art. L441-10 : le taux des pénalités de retard ne peut être inférieur à trois fois le taux d'intérêt légal.
MULTIPLE_TAUX_INTERET_LEGAL = 3
# Code de commerce, art. L441-10 II et D441-5 : indemnité forfaitaire pour frais de recouvrement due au créancier professionnel.
INDEMNITE_RECOUVREMENT_EUR = 40.0
REFERENCES_LEGALES = "articles L441-10 and D441-5 of the French Commercial Code"
# Au-delà de ce retard (jours après l'échéance), une facture est « ancienne » (mesure de probabilité, indicateur).
SEUIL_ANCIEN_JOURS = 90
SEUIL_TRES_ANCIEN_JOURS = 180
# Horizon pour l'urgence du score : au-delà de 180 jours de retard, urgence maximale.
HORIZON_SCORE_JOURS = SEUIL_TRES_ANCIEN_JOURS
# Écart minimal (euros HT) pour parler de trop-facturé (arrondis exclus).
TOLERANCE_TROP_FACTURE_EUR = 0.05

TON_CHAINE = "chaine"
TON_INDEPENDANT = "independant"


def ton(enseigne: str | None) -> str:
    """Chaîne (enseigne renseignée) : courrier factuel à la comptabilité fournisseurs. Sinon : cordial, au gérant."""
    return TON_CHAINE if enseigne and enseigne.strip() else TON_INDEPENDANT


def interlocuteur(enseigne: str | None) -> str:
    return "Accounts payable department" if ton(enseigne) == TON_CHAINE else "The manager"


def salutation(enseigne: str | None) -> str:
    return "Dear Sir or Madam," if ton(enseigne) == TON_CHAINE else "Hello,"


def phrase_ouverture(enseigne: str | None) -> str:
    if ton(enseigne) == TON_CHAINE:
        return "After checking our accounts, the invoice below remains unpaid to date, and its due date has passed."
    return "Unless we are mistaken, the invoice below has not been paid yet; it is most likely a simple oversight."


def phrase_cloture(enseigne: str | None) -> str:
    if ton(enseigne) == TON_CHAINE:
        return "Please arrange payment and confirm the payment date to us."
    return "If payment has already been sent, please disregard this message. We remain at your disposal for any questions."


def trop_facture(facture_ht: float, attendu_ht: float) -> float:
    """Montant HT facturé en trop, 0 si l'écart ne dépasse pas la tolérance."""
    ecart = round(facture_ht - attendu_ht, 2)
    return ecart if ecart > TOLERANCE_TROP_FACTURE_EUR else 0.0


def jours_de_retard(echeance: date, date_reference: date) -> int:
    return (date_reference - echeance).days


def mediane(valeurs: list[int]) -> float:
    return float(median(valeurs)) if valeurs else 0.0
