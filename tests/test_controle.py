"""Le contrôleur : aucun nombre, date ou identifiant hors des faits ne passe."""

from radar.controle import controler
from radar.formats import remplir

FAITS = {"montant_ht": 1105.0, "numero_bon": "LY26-5799", "date_intervention": "2026-11-26", "client_nom": "Le Bistrot Basilic Bis 74"}


def test_document_a_variables_conforme():
    corps = remplir("Facture du bon {{numero_bon}} du {{date_intervention}} : {{montant_ht}} pour {{client_nom}}.", FAITS)
    assert "1\u202f105,00\u00a0€" in corps and "26 novembre 2026" in corps
    assert controler("Facture", corps, FAITS).conforme


def test_chiffre_invente_rejete():
    v = controler("Facture", "Vous nous devez 1 250 € pour le bon LY26-5799.", FAITS)
    assert not v.conforme and any("250" in e for e in v.ecarts)


def test_identifiant_invente_rejete():
    assert not controler("Facture", "Bon LY26-9999.", FAITS).conforme


def test_variable_inconnue_rejetee():
    assert not controler("Facture", remplir("Total {{montant_ttc}}", FAITS), FAITS).conforme


def test_date_iso_n_autorise_pas_ses_morceaux():
    faits = {"date_intervention": "2026-11-26", "nb_pannes": 6}
    assert not controler("Objet", "Vous avez eu 11 pannes.", faits).conforme
    assert controler("Objet", "Intervention du 26 novembre 2026 : 6 pannes.", faits).conforme
