"""Valeurs de référence de M7 (au 1er décembre 2026), recalculées sur les fichiers bruts."""

import json

from radar.modules.m7_recouvrement import indicateurs


def test_actions_et_montant(con):
    n, total = con.execute("SELECT count(*), sum(montant) FROM actions WHERE module = 'm7'").fetchone()
    assert n == 978
    # 804 455 € TTC = factures en retard jamais relancées (indicateur). Le montant des actions est plus bas : pour un avoir,
    # le montant est le reliquat à encaisser (facture moins avoir, jamais encaissé), pas le TTC complet de la facture.
    ref = con.execute(
        "SELECT sum(montant_ttc) FROM factures WHERE date_reglement IS NULL AND date_echeance < date '2026-12-01' AND coalesce(nb_relances,0)=0"
    ).fetchall()[0][0]
    assert round(ref) == 804455
    avoirs = con.execute("SELECT sum(coalesce(json_extract(json, '$.faits.montant_avoir_ttc')::DOUBLE, 0)) FROM actions WHERE module='m7'").fetchall()[0][0]
    assert round(total + avoirs, 2) == round(ref, 2)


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
    assert round(ind["dso"]) == 72  # référence ≈ 72 : encours ÷ facturé TTC sur douze mois × 365
    assert round(ind["delai_paiement_moyen"]) == 48  # délai moyen des seules factures réglées (47,7 jours)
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


def test_lettre_d_avoir_sans_penalites(con):
    from radar.formats import remplir
    from radar.modules.m7_recouvrement import REDACTION

    n = 0
    for (brut,) in con.execute("SELECT json FROM actions WHERE type_action = 'avoir_a_emettre' AND module = 'm7'").fetchall():
        f = json.loads(brut)["faits"]
        corps = remplir(REDACTION.gabarit_corps, f)
        n += 1
        assert "penalties" not in corps and "recovery fee" not in corps and "days late" not in corps
        assert "credit note" in corps
        assert ("remains payable" in corps) == (f["montant_reliquat_ttc"] > 0)
    assert n > 0
