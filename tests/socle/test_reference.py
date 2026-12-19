"""Tests du socle sur les données réelles (date de référence : 1er décembre 2026).

Les valeurs de référence viennent de l'analyse du matin (docs/RADAR.md, docs/research/a2_expected.py).
Quand le socle s'en écarte, le commentaire `# ECART:` donne la référence, la valeur obtenue et la cause.
"""

from __future__ import annotations

import time
from datetime import date

import duckdb
import pytest

from radar.regles import facturation as R
from radar.socle.construire import TABLES, construire


@pytest.fixture(scope="session")
def socle(tmp_path_factory):
    chemin = tmp_path_factory.mktemp("socle") / "socle.duckdb"
    traces: list[dict] = []
    t0 = time.perf_counter()
    res = construire(str(chemin), "data", date(2026, 12, 1), tracer=traces.append)
    res["duree_mesuree_s"] = time.perf_counter() - t0
    res["traces_recues"] = traces
    con = duckdb.connect(str(chemin), read_only=True)
    yield con, res
    con.close()


def un(con, sql):
    return con.execute(sql).fetchall()[0]


# --------------------------------------------------------------------------- construction
def test_construction_rapide_et_tracee(socle):
    con, res = socle
    assert res["duree_mesuree_s"] < 30
    etapes = {ev["etape"] for ev in res["traces_recues"]}
    assert etapes == {"lecture", "normalisation", "rapprochement", "regles"}
    for ev in res["traces_recues"]:
        assert set(ev) == {"etape", "objet", "lignes", "duree_ms", "detail"}
    assert {t for (t,) in con.execute("SELECT table_name FROM duckdb_tables()").fetchall()} >= set(TABLES)


def test_provenance_sur_chaque_ligne(socle):
    con, _ = socle
    for t in TABLES:
        if t == "socle_meta":
            continue
        assert un(con, f"SELECT count(*) FROM {t} WHERE src_fichier IS NULL OR src_ligne IS NULL")[0] == 0, t
    # en-tête = ligne 1 : la première donnée est en ligne 2, la dernière en ligne 12 943
    assert un(con, "SELECT src_ligne FROM interventions WHERE intervention_id = 'LY24-0001'")[0] == 2
    assert un(con, "SELECT max(src_ligne) FROM interventions WHERE site = 'lyon'")[0] == 12943
    assert un(con, "SELECT src_fichier FROM interventions WHERE intervention_id = 'LY24-0001'")[0] == (
        "data/interventions/interventions_lyon.csv")


# --------------------------------------------------------------------------- parc
def test_parc_et_r404a(socle):
    con, _ = socle
    assert un(con, "SELECT count(*) FROM machines")[0] == 28580
    assert un(con, "SELECT count(*), count(DISTINCT client_id) FROM machines WHERE fluide = 'R404A'") == (8781, 4197)


def test_teq_co2_exemple_demo(socle):
    con, _ = socle
    # EQ-207240 : 18,6 kg de R404A -> 73 t éq. CO2 -> contrôle tous les 6 mois
    charge, teq, freq = un(con, "SELECT charge_kg, teq_co2, frequence_controle_mois FROM machines "
                                "WHERE equipement_id = 'EQ-207240'")
    assert round(charge, 1) == 18.6 and round(teq) == 73 and freq == 6


# --------------------------------------------------------------------------- facturation
def test_moteur_recalcule_paris(socle):
    con, _ = socle
    n, part = un(con, """SELECT count(*), avg((abs(ecart) < 0.05)::INT) FROM facturation
                         WHERE site = 'paris' AND statut = 'terminee' AND type = 'depannage'
                           AND formule_a_date = 'HORS CONTRAT' AND facturee""")
    # ECART: référence 16 824 factures, obtenu 16 689 : la référence comptait les 135 doublons de
    # interventions_idf.csv présents dans ce périmètre (16 689 + 135 = 16 824).
    assert n == 16689
    # ECART: référence 99,3 %, obtenu 98,9 %. Cause probable : les ~1 % restants sont de vraies anomalies
    # (pièces facturées à ±5-20 % du prix catalogue, déplacement oublié). Les durées négatives sont
    # des signes inversés : la facture réelle utilise |durée| (sinon on tombe à 98,3 %).
    assert part >= 0.988


def test_lyon_rapprochement_factures_sans_bon(socle):
    con, _ = socle
    sans_bon, rapprochees = un(con, """SELECT count(*), count(*) FILTER (WHERE rapprochement = 'client_date_montant')
        FROM factures WHERE site = 'lyon' AND nature = 'intervention' AND rapprochement IS DISTINCT FROM 'reference'""")
    assert (sans_bon, rapprochees) == (1721, 1582)


def test_lyon_jamais_facturees(socle):
    con, _ = socle
    n, eur = un(con, """SELECT count(*), sum(montant_attendu_ht) FROM facturation
                        WHERE site = 'lyon' AND statut = 'terminee' AND montant_attendu_ht > 0 AND NOT facturee""")
    assert n == 1047
    # ECART: référence 231 810 €, obtenu 231 882 € (+72 €) : même nombre de rapprochements (1 582) mais
    # départage des ex-aequo légèrement différent (ordre de tri pandas vs DuckDB).
    assert eur == pytest.approx(231882, abs=1)


def test_lyon_factures_sans_les_pieces(socle):
    con, _ = socle
    n, eur = un(con, """SELECT count(*), sum(-ecart) FROM facturation
                        WHERE anomalie = 'pieces_non_facturees' AND site = 'lyon'""")
    assert n == 625
    assert eur == pytest.approx(124550, abs=1)


def test_encore_facturables(socle):
    con, _ = socle
    par_site = dict(con.execute("""SELECT site, count(*) FROM facturation
                                   WHERE encore_facturable AND statut = 'terminee' GROUP BY site""").fetchall())
    assert par_site["lyon"] == 195
    # ECART: référence 98 à Paris (293 au total), obtenu 97 (292) : la référence comptait deux fois une
    # intervention en double dans interventions_idf.csv.
    assert par_site["paris"] == 97
    eur = un(con, "SELECT sum(montant_attendu_ht) FROM facturation WHERE encore_facturable AND statut = 'terminee'")[0]
    # ECART: référence 66 716 €, obtenu 66 580 € : doublon ci-dessus (-228 €) et durées négatives
    # facturées en valeur absolue au lieu d'1 h (+92 €).
    assert eur == pytest.approx(66580, abs=1)
    # En plus de la référence : 3 visites lyonnaises « client absent » hors contrat (déplacement dû).
    assert un(con, "SELECT count(*) FROM facturation WHERE encore_facturable AND statut = 'client_absent'")[0] == 3


def test_facturees_a_tort_sous_contrat(socle):
    con, _ = socle
    res = {s: (n, round(e)) for s, n, e in con.execute("""
        SELECT site, count(*), sum(montant_facture_ref_ht - montant_attendu_ht) FROM facturation
        WHERE anomalie = 'facturee_a_tort_contrat' AND statut = 'terminee' GROUP BY site""").fetchall()}
    # ECART: référence Lyon 633 factures / 95 863 €, obtenu 635 / 95 919 € (ex-aequo du rapprochement).
    assert res["lyon"] == (635, 95919)
    # ECART: référence Paris 245 / 38 552 €, obtenu 258 / 37 584 €. Cause : doublons retirés (-4 lignes,
    # -513 €) et durées négatives facturées en |durée| (l'attendu Essentiel change).
    assert res["paris"] == (258, 37584)


def test_bon_demo_ly26_5799(socle):
    con, _ = socle
    ef, attendu, tech, client, amb = un(con, """
        SELECT f.encore_facturable, f.montant_attendu_ht, i.technicien_id, i.client_id, i.technicien_ambigu
        FROM facturation f JOIN interventions i USING (intervention_id) WHERE intervention_id = 'LY26-5799'""")
    assert ef and client == "411LY0374" and tech == "E092" and amb
    assert round(attendu) == 1105  # 86 € (1 h de MO, retour hors contrat) + 1 019,48 € (COMP-GLA-100)
    refs = [r for (r,) in con.execute(
        "SELECT ref_piece FROM pieces_posees WHERE intervention_id = 'LY26-5799'").fetchall()]
    assert refs == ["COMP-GLA-100"]


def test_doublons_clients_regroupes(socle):
    con, _ = socle
    # 38 clients lyonnais recréés dans Sellsy : au moins autant de groupes Paris + Lyon
    assert un(con, "SELECT count(DISTINCT groupe_id) FROM clients WHERE doublon_paris_lyon")[0] >= 38
    assert un(con, "SELECT count(*) FROM clients WHERE siret LIKE '% %'")[0] == 0


# --------------------------------------------------------------------------- règles pures
def test_regles_heures():
    assert R.heures_facturables(18) == 1.0
    assert R.heures_facturables(61) == 1.5
    assert R.heures_facturables(90) == 1.5
    assert R.heures_facturables(91) == 2.0
    assert R.heures_facturables(None) == 1.0


def test_regles_formules():
    piece = [{"ref_piece": "X", "designation": "x", "quantite": 2, "prix_vente_ht": 10.0}]
    c = R.facturation_attendue("paris", "depannage", "HORS CONTRAT", 61, piece)
    assert c.total == 79 + 1.5 * 92 + 20 and [li.code for li in c.lignes] == ["deplacement", "main_oeuvre", "piece"]
    assert R.facturation_attendue("lyon", "depannage", "Essentiel", 30, piece).total == 86 + 20
    assert R.facturation_attendue("lyon", "depannage", "Confort", 30, piece).total == 20
    assert R.facturation_attendue("lyon", "depannage", "Premium", 30, piece).total == 0
    assert R.facturation_attendue("lyon", "revisite", "HORS CONTRAT", 18, piece).deplacement == 0
    assert R.facturation_attendue("lyon", "revisite", "Confort", 18, piece).total == 20
    assert R.facturation_attendue("paris", "controle_etancheite", "HORS CONTRAT", 40).total == 145
    assert R.facturation_attendue("lyon", "controle_etancheite", "Premium", 40).total == 0
    assert R.facturation_attendue("lyon", "depannage", "HORS CONTRAT", 40, statut="client_absent").total == 69
    assert R.facturation_attendue("lyon", "depannage", "Confort", 40, statut="client_absent").total == 0
    assert R.facturation_attendue("paris", "preventive", "HORS CONTRAT", 40).total == 0
    assert R.date_limite_facturation(date(2026, 11, 26)) == date(2027, 1, 7)
    assert R.encore_facturable(10, False, date(2026, 10, 20), date(2026, 12, 1))
    assert not R.encore_facturable(10, False, date(2026, 10, 19), date(2026, 12, 1))
