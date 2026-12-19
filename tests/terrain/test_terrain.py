"""Tests de la version technicien, sur les données réelles (socle construit par `python -m radar.registre.execution`)."""

from __future__ import annotations

import os

import pytest
from fastapi.testclient import TestClient

from radar import config

pytestmark = pytest.mark.skipif(not config.CHEMIN_SOCLE.exists(), reason="socle absent : lancer python -m radar.registre.execution")


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "CHEMIN_JOURNAL", tmp_path / "journal.sqlite")
    from radar.api.app import app

    with TestClient(app) as c:
        yield c


def test_cartes_de_la_semaine(client):
    from radar.terrain import fil

    e = client.app.state.etat
    toutes = fil.cartes(e.curseur(), e.journal)
    assert len(toutes) == e.curseur().execute("SELECT count(*) FROM planifiees").fetchall()[0][0] == 190
    assert sum(1 for c in toutes if any(sg.type == "r404a" for sg in c.signaux)) == 57
    techs = client.get("/api/terrain/techniciens").json()
    assert sum(t["interventions_semaine"] for t in techs) == 190
    assert all(t["site"] in ("paris", "lyon") for t in techs)


def test_planning_equipe(client):
    profils = client.get("/api/terrain/techniciens").json()
    assert len({t["id"] for t in profils}) == len(profils) == 62
    assert sum(t["interventions_semaine"] == 0 for t in profils) == 3
    for t in profils:
        jours = t["planning"]
        assert [j["date"] for j in jours] == [f"2026-12-0{i}" for i in range(1, 6)]
        assert sum(j["planifiees"] + j["en_cours"] + j["en_attente"] for j in jours) == t["interventions_semaine"]
    assert sum(j["en_cours"] for t in profils for j in t["planning"]) == 16
    assert sum(j["en_attente"] for t in profils for j in t["planning"]) == 43


def test_profil_terrain(client):
    cur = client.app.state.etat.curseur()
    assert client.get("/api/terrain/profil/inconnu").status_code == 404
    for t in client.get("/api/terrain/techniciens").json():
        profil = client.get("/api/terrain/profil/" + t["id"]).json()
        assert len(profil["semaine"]) == t["interventions_semaine"]
        attendues = cur.execute(
            "SELECT intervention_id FROM interventions WHERE technicien_id = ?", [t["id"]]
        ).fetchall()
        assert sorted(v["intervention_id"] for v in profil["historique"]) == sorted(r[0] for r in attendues)


def test_carte_de_demo(client):
    r = client.get("/api/terrain/fil", params={"technicien_id": "E062", "jour": "2026-12-03"})
    assert r.status_code == 200, r.text
    fil = r.json()
    assert fil["technicien"]["nom"] == "Bourgeois"
    assert all("2026-12-01" <= j <= "2026-12-05" for j in fil["jours"])
    carte = next(c for c in fil["cartes"] if c["planif_id"] == "PLAN-2026-0023")
    types = {sg["type"]: sg for sg in carte["signaux"]}
    assert "r404a" in types and "etancheite" in types
    assert "17-year-old" in types["r404a"]["detail"] and "6 breakdowns" in types["r404a"]["detail"]
    assert "6 months" in types["etancheite"]["detail"]
    assert carte["client_nom"] == "Hôtel Le Opale Centre 62"
    assert len(carte["pieces_a_emporter"]) >= 1
    # Sans jour : premier jour où il a des interventions.
    defaut = client.get("/api/terrain/fil", params={"technicien_id": "E062"}).json()
    assert defaut["jour"] == defaut["jours"][0]


def test_jour_hors_semaine(client):
    r = client.get("/api/terrain/fil", params={"technicien_id": "E062", "jour": "2026-12-10"})
    assert r.status_code == 422 and "December" in r.json()["detail"]


def test_recherche_pieces(client):
    r = client.get("/api/terrain/pieces", params={"q": "compresseur glaceo"}).json()
    assert any(p["ref"] == "COMP-GLA-100" for p in r) and len(r) <= 20


def test_compte_rendu_cree_une_facture_m3(client):
    corps = {"planif_id": "PLAN-2026-0023", "technicien_id": "E062", "type": "compte_rendu", "note": "Compresseur remplacé", "pieces": [{"ref_piece": "COMP-GLA-100", "quantite": 1}]}
    r = client.post("/api/terrain/gestes", json=corps)
    assert r.status_code == 200, r.text
    profil = client.get("/api/terrain/profil/E062").json()
    mission = next(c for c in profil["semaine"] if c["planif_id"] == corps["planif_id"])
    assert mission["gestes"][-1]["note"] == corps["note"]
    a = r.json()["action"]
    assert a["id"] == "m3:terrain:PLAN-2026-0023" and a["origine_terrain"] and a["code_module"] == "M3"
    e = client.app.state.etat
    action = next(x for x in e.journal.actions_terrain() if x.id == a["id"])
    assert action.montant == pytest.approx(round(sum(li.montant for li in action.calcul), 2)) == pytest.approx(a["montant"])
    prix = e.curseur().execute("SELECT prix_vente_ht FROM catalogue WHERE ref = 'COMP-GLA-100'").fetchall()[0][0]
    assert any(li.montant == prix for li in action.calcul)
    assert any("Reported by Maxime Bourgeois" in p.libelle for p in action.preuves)
    assert e.journal.document(a["id"]) is not None
    # Rejoué : la carte garde le geste, l'action est remplacée (même id).
    client.post("/api/terrain/gestes", json=corps)
    carte = client.get("/api/terrain/cartes/PLAN-2026-0023").json()
    assert sum(1 for g in carte["gestes"] if g["type"] == "compte_rendu") == 2


def test_devis_r404a_et_controle(client):
    r = client.post("/api/terrain/gestes", json={"planif_id": "PLAN-2026-0023", "technicien_id": "E062", "type": "devis_demande"}).json()
    a = r["action"]
    assert a["id"] == "m2:terrain:PLAN-2026-0023" and a["echeance"] == "2026-12-03" and 0 < a["probabilite"] < 1
    r = client.post("/api/terrain/gestes", json={"planif_id": "PLAN-2026-0023", "technicien_id": "E062", "type": "controle_fait"}).json()
    assert r["action"]["id"] == "m3:terrain-ctrl:PLAN-2026-0023"  # client sans contrat : forfait


def test_piece_inconnue_refusee(client):
    r = client.post("/api/terrain/gestes", json={"planif_id": "PLAN-2026-0023", "technicien_id": "E062", "type": "piece_posee", "pieces": [{"ref_piece": "XXXX-YYY-999"}]})
    assert r.status_code == 422 and "catalogue" in r.json()["detail"]


def test_confirmer_plaque_recalcule_la_carte(client):
    r = client.post("/api/terrain/plaque/confirmer", json={"planif_id": "PLAN-2026-0023", "technicien_id": "E062", "fluide": "R-134a", "charge_kg": 4.0, "annee": 2010})
    assert r.status_code == 200, r.text
    types = {sg["type"] for sg in r.json()["signaux"]}
    assert "r404a" not in types


def test_rapprochement_catalogue():
    from radar.terrain import ia

    cat = [("COMP-GLA-100", "Compresseur hermétique Glacéo 100"), ("COMP-GLA-107", "Compresseur hermétique Glacéo 107"), ("REGUL-GLA-100", "Régulateur électronique Glacéo 100")]
    assert ia.rapprocher("compresseur Glacéo 100", cat) == "COMP-GLA-100"
    assert ia.rapprocher("joint de porte", cat) is None
    assert ia.refs_dans_texte("j'ai posé le comp-gla-100 et REGUL GLA 100") == ["COMP-GLA-100", "REGUL-GLA-100"]


@pytest.mark.skipif(not (os.environ.get("GEMINI_API_KEY") and os.environ.get("GRADIUM_API_KEY")), reason="clés Gemini et Gradium absentes")
def test_dictee_sur_audio_synthetise(client):
    from radar.terrain import ia

    e = client.app.state.etat
    audio, mime, _, _ = ia.synthetiser(e.journal, "Compte rendu : j'ai remplacé le compresseur hermétique Glacéo cent. Remise en route, contrôle OK.")
    r = client.post("/api/terrain/dictee", data={"planif_id": "PLAN-2026-0023", "technicien_id": "E062"}, files={"audio": ("cr.wav", audio, mime)})
    assert r.status_code == 200, r.text
    d = r.json()
    assert any(p["ref"] == "COMP-GLA-100" and p["trouvee_au_catalogue"] for p in d["pieces"]), d
