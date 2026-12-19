from radar.controle import controler
from radar.formats import remplir
from radar.modules.m1_devis import REDACTION, detecter


def test_gabarit_conforme_pour_les_deux_types(con, date_ref):
    vus = set()
    for a in detecter(con, date_ref):
        if a.type_action in vus:
            continue
        vus.add(a.type_action)
        objet = remplir(REDACTION.gabarit_objet, a.faits)
        corps = remplir(REDACTION.gabarit_corps, a.faits)
        verdict = controler(objet, corps, a.faits)
        assert verdict.conforme, verdict.ecarts
    assert vus == {"devis_a_envoyer", "relance_devis"}
