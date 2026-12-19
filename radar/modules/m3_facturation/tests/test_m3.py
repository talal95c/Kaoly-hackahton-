"""Valeurs de référence de M3, recalculées le matin sur les fichiers bruts (docs/research/a2_expected.py)."""

import json


def test_encore_facturables(con):
    n, total = con.execute("SELECT count(*), sum(montant) FROM actions WHERE module = 'm3'").fetchone()
    # ECART: référence 293 interventions / 66 716 € (analyse du matin). Obtenu 295 / ≈ 66 787 € : la référence
    # comptait un doublon de interventions_idf.csv (Paris 98 → 97) et ignorait 3 visites lyonnaises « client absent »
    # hors contrat, dont le déplacement reste dû (Lyon 195 → 198). Voir tests/socle/test_reference.py.
    assert n == 295
    assert round(total) == 66787
    par_site = dict(con.execute("SELECT site, count(*) FROM actions WHERE module = 'm3' GROUP BY 1").fetchall())
    assert par_site == {"lyon": 198, "paris": 97}


def test_bon_du_bistrot_basilic(con):
    (brut,) = con.execute("SELECT json FROM actions WHERE id = 'm3:LY26-5799'").fetchone()
    a = json.loads(brut)
    # RADAR.md arrondit à 1 105 € : 86 € de main-d'œuvre (retour, 18 min → 1 h) + COMP-GLA-100 à 1 019,48 €.
    assert a["montant"] == 1105.48
    assert a["client_id"] == "411LY0374"
    assert a["technicien_id"] == "E092"
    assert any("COMP-GLA-100" in ligne["libelle"] for ligne in a["calcul"])
    assert sum(ligne["montant"] for ligne in a["calcul"]) == a["montant"]
    assert all(p["fichier"].startswith("data/") for p in a["preuves"])


def test_chaque_action_a_ses_preuves_et_son_calcul(con):
    for (brut,) in con.execute("SELECT json FROM actions WHERE module = 'm3'").fetchall():
        a = json.loads(brut)
        assert a["preuves"] and a["calcul"]
        assert round(sum(ligne["montant"] for ligne in a["calcul"]), 2) == a["montant"]
