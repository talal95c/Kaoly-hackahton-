"""Valeurs de référence de M2, recalculées sur les fichiers bruts (docs/research/compte_a_rebours_radar.py)."""

import json

from radar.formats import remplir
from radar.modules.m2_r404a import MANIFESTE, REDACTION


def _action(con, id_):
    (brut,) = con.execute("SELECT json FROM actions WHERE id = ?", [id_]).fetchall()[0]
    return json.loads(brut)


def test_nombre_d_actions(con):
    (n,) = con.execute("SELECT count(*) FROM actions WHERE module = 'm2'").fetchall()[0]
    # ECART: référence 1 980 machines / 1 597 clients. Obtenu 1 964 / 1 585 : le script de recherche compte à Lyon aussi les
    # visites annulées ou « client absent » comme des pannes (il ne filtre le statut « terminée » que pour Paris). Seuls les
    # dépannages réellement faits comptent ici ; 16 machines passent sous le seuil de 3.
    assert n == 1964


def test_indicateurs(con, date_ref):
    from radar.modules.m2_r404a import indicateurs

    ind = {i.cle: i.valeur for i in indicateurs(con, date_ref)}
    assert ind["machines_r404a"] == 8781
    assert ind["clients_r404a"] == 4197
    assert ind["machines_pannes"] == 1964  # ECART: référence 1 980, voir test_nombre_d_actions
    assert ind["clients_pannes"] == 1585  # ECART: référence 1 597, même cause
    assert ind["rdv_semaine_r404a"] == 57
    assert ind["signature_rapide"] == 49.8
    assert ind["signature_lente"] == 34.2


def test_chambre_froide_de_l_hotel_le_opale(con):
    a = _action(con, "m2:EQ-207240")
    assert a["client_id"] == "CLI-18816"
    assert a["faits"]["nombre_pannes_24m"] == 6
    assert round(a["faits"]["charge_kg"], 1) == 18.6
    assert round(a["faits"]["tonnes_eq_co2"]) == 73
    assert a["faits"]["age_ans"] == 16.5  # ECART: référence « ≈ 17 ans » ; le socle donne 16,5 ans au 1er décembre 2026
    assert a["echeance"] == "2026-12-03"
    assert a["echeance_libelle"].startswith("Un technicien y passe le")
    assert any(p["cle"] == "PLAN-2026-0023" for p in a["preuves"])
    assert a["nature_montant"] == "ponctuel" and a["unite_montant"] == "HT"
    assert round(a["contribution_resultat"], 2) == round(a["montant"] * 0.31, 2)
    (rang,) = con.execute(
        "SELECT count(*) + 1 FROM actions WHERE module = 'm2' AND score > ?", [a["score"]]
    ).fetchall()[0]
    assert rang <= 10


def test_chaque_action_a_ses_preuves_et_son_calcul(con):
    for (brut,) in con.execute("SELECT json FROM actions WHERE module = 'm2'").fetchall():
        a = json.loads(brut)
        assert a["preuves"] and a["calcul"]
        assert round(sum(ligne["montant"] for ligne in a["calcul"]), 2) == a["montant"]
        assert a["faits"]["nombre_pannes_24m"] >= 3
        assert all(p["fichier"].startswith("data/") for p in a["preuves"])


def test_manifeste():
    assert (MANIFESTE.id, MANIFESTE.code, MANIFESTE.ordre) == ("m2", "M2", 2)
    assert MANIFESTE.niveau_redaction == "argumente" and MANIFESTE.type_document == "devis"


def test_gabarit_complet_sur_le_cas_de_demo(con):
    a = _action(con, "m2:EQ-207240")
    texte = remplir(REDACTION.gabarit_corps, a["faits"])
    assert "{{" not in texte
    assert "Pourquoi maintenant" in texte
    assert "passe chez vous le" in texte
    from radar.contrats import Action
    from radar.redaction import document_gabarit

    assert document_gabarit(Action.model_validate(a), REDACTION).controle.conforme
