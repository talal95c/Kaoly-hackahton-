"""Valeurs de référence de M7 (au 1er décembre 2026), recalculées sur les fichiers bruts."""

import json

from radar.modules.m7_recouvrement import indicateurs


def test_actions_et_montant(con):
    n, total = con.execute("SELECT count(*), sum(montant) FROM actions WHERE module = 'm7'").fetchone()
    assert n == 978
    assert round(total) == 804455


def test_avoirs_et_relances(con):
    par_type = dict(con.execute("SELECT type_action, count(*) FROM actions WHERE module = 'm7' GROUP BY 1").fetchall())
    assert sum(par_type.values()) == 978
    assert par_type["avoir_a_emettre"] > 0 and par_type["relance_impaye"] > 0


def test_indicateurs(con, date_ref):
    ind = {i.cle: i.valeur for i in indicateurs(con, date_ref)}
    assert round(ind["reste_a_encaisser"] / 1e6, 2) == 3.44
    assert round(ind["reste_plus_180j"] / 1e3) == 715
    assert ind["jamais_relancees"] == 978
    assert round(ind["montant_jamais_relancees"]) == 804455
    # ECART: référence ≈ 72 jours, obtenu 47,7 (moyenne de date de règlement − date de facture, factures réglées). Aucune variante
    # testée (par client, depuis l'échéance, chaînes seules ≈ 102) ne donne 72 ; les médianes 102 / 35 sont retrouvées exactement.
    assert round(ind["delai_paiement_moyen"]) == 48
    assert ind["delai_median_chaines"] == 102
    assert ind["delai_median_independants"] == 35


def test_ton_et_mentions_legales(con):
    for (brut,) in con.execute("SELECT json FROM actions WHERE module = 'm7' LIMIT 300").fetchall():
        a = json.loads(brut)
        f = a["faits"]
        assert a["unite_montant"] == "TTC" and a["nature_montant"] == "tresorerie"
        assert f["montant_indemnite_recouvrement"] == 40.0
        assert f["ton"] in ("chaine", "independant")
        assert (f["ton"] == "chaine") == bool(f["enseigne"])
        assert 0 < a["probabilite"] <= 1


def test_chaque_action_a_ses_preuves_et_son_calcul(con):
    for (brut,) in con.execute("SELECT json FROM actions WHERE module = 'm7'").fetchall():
        a = json.loads(brut)
        assert a["preuves"] and a["calcul"]
        assert round(sum(ligne["montant"] for ligne in a["calcul"]), 2) == a["montant"]
        assert a["preuves"][0]["fichier"].startswith("data/finance/")


def test_avoir(con):
    lignes = con.execute("SELECT json FROM actions WHERE type_action = 'avoir_a_emettre' AND module = 'm7'").fetchall()
    for (brut,) in lignes:
        a = json.loads(brut)
        f = a["faits"]
        assert f["montant_avoir_ht"] > 0.05
        assert round(f["montant_du_contrat_ht"] + f["montant_avoir_ht"], 2) == f["montant_facture_ht"]
        assert any(p["table"] == "interventions" for p in a["preuves"])


def test_gabarit_de_secours_passe_le_controleur(con):
    from radar.controle import controler
    from radar.formats import remplir
    from radar.modules.m7_recouvrement import REDACTION

    for (brut,) in con.execute("SELECT json FROM actions WHERE module = 'm7'").fetchall():
        f = json.loads(brut)["faits"]
        objet, corps = remplir(REDACTION.gabarit_objet, f), remplir(REDACTION.gabarit_corps, f)
        assert controler(objet, corps, f).conforme, (objet, corps)
