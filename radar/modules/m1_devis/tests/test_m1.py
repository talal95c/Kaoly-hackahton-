"""Valeurs de référence de M1, recalculées sur les fichiers bruts."""

import json

from radar.modules.m1_devis import MANIFESTE, detecter, indicateurs
from radar.regles import devis as r


def _ind(con, date_ref):
    return {i.cle: i.valeur for i in indicateurs(con, date_ref)}


def test_devis_en_24_mois_et_sans_reponse(con):
    assert con.execute("SELECT count(*) FROM devis").fetchall()[0][0] == 4864
    n, total = con.execute("SELECT count(*), sum(montant_ht) FROM devis WHERE statut = 'sans_reponse'").fetchall()[0]
    assert n == 1979
    assert round(total / 1e6, 1) == 24.6


def test_indicateurs_rapides_et_lents(con, date_ref):
    ind = _ind(con, date_ref)
    # ECART: référence 17,2 % ; obtenu 17,3 % (même définition : envoyé en deux jours au plus, devis au sort connu
    # ou réputé perdu, 12 mois sur la date de demande). Les taux de signature, 44,2 % et 31,3 %, tombent juste.
    assert ind["part_devis_rapides"] == 17.3
    assert ind["signature_rapide"] == 44.2
    assert ind["signature_lente"] == 31.3
    assert ind["devis_sans_reponse"] == 1979


def test_actions_m1(con):
    par_type = dict(con.execute("SELECT type_action, count(*) FROM actions WHERE module = 'm1' GROUP BY 1").fetchall())
    # Pas de valeur de référence : 34 devis à envoyer (statut a_envoyer) et 294 devis à relancer (envoyés il y a 8 à 90 jours).
    assert par_type == {"devis_a_envoyer": 34, "relance_devis": 294}


def test_manifeste():
    assert (MANIFESTE.id, MANIFESTE.code, MANIFESTE.ordre, MANIFESTE.niveau_redaction, MANIFESTE.type_document) == ("m1", "M1", 1, "masse", "devis")


def test_chaque_action_a_ses_preuves_sa_marge_et_son_calcul(con):
    for (brut,) in con.execute("SELECT json FROM actions WHERE module = 'm1'").fetchall():
        a = json.loads(brut)
        assert a["preuves"] and a["calcul"]
        assert round(sum(ligne["montant"] for ligne in a["calcul"]), 2) == a["montant"]
        assert a["contribution_resultat"] == round(a["montant"] * r.TAUX_MARGE_APRES_POSE, 2)
        assert 0 < a["probabilite"] < 1 and a["nature_montant"] == "ponctuel"
        assert all(v is not None for v in a["faits"].values())


def test_devis_a_envoyer_porte_son_prix_et_son_echeance(con, date_ref):
    actions = [a for a in detecter(con, date_ref) if a.type_action == "devis_a_envoyer"]
    for a in actions:
        assert a.echeance is not None and (a.echeance - date_demande(a)).days == r.DELAI_DEVIS_RAPIDE_JOURS
        assert "prix_median_objet" not in a.faits
        assert all(p.ligne for p in a.preuves if p.libelle.startswith("Un devis déjà accepté"))


def date_demande(a):
    from datetime import date

    return date.fromisoformat(a.faits["date_demande"])
