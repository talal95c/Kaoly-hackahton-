"""Parcours de démonstration, avec un journal isolé."""
import pytest
from fastapi.testclient import TestClient

from radar import config
from radar.api.app import app

pytestmark = pytest.mark.skipif(not config.CHEMIN_SOCLE.exists(), reason="socle absent")


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "CHEMIN_JOURNAL", tmp_path / "journal.sqlite")
    with TestClient(app) as c:
        yield c


def test_priorites_par_fonction(client):
    for ident, modules in [("E022", {"m1", "m3"}), ("E004", {"m1", "m5", "m7"}),
                           ("E001", {"m1", "m3", "m5", "m7"})]:
        espace = client.get("/api/espace", params={"profil": ident}).json()
        assert espace["profil"]["id"] == ident
        assert {s["module"] for s in espace["insights"]} == modules
        for sujet in espace["insights"]:
            params = {"module": sujet["module"], "statut": "a_valider"}
            if ident == "E022":
                params["site"] = "paris"
            file = client.get("/api/actions", params=params).json()
            assert sujet["total"] == file["total"]
            assert sujet["montant"] == file["montant_total"]


@pytest.mark.parametrize("decision", ["valider", "ignorer"])
def test_decision_adv(client, decision):
    def devis():
        sujets = client.get("/api/espace?profil=E022").json()["insights"]
        return next(s for s in sujets if s["module"] == "m1")

    avant = devis()
    url = "/api/actions/" + avant["dossiers"][0]["id"]
    assert client.get(url).json()["document"]["corps"]
    assert client.post(url + "/" + decision).is_success
    assert devis()["total"] == avant["total"] - 1


@pytest.mark.parametrize("statut", ["en_cours", "en_attente_piece"])
def test_volumes_activite(client, statut):
    def visites(site):
        return client.get("/api/activite", params={"site": site, "statut": statut}).json()

    toutes = visites("")
    debut = toutes["elements"][0]
    for site in ("paris", "lyon"):
        assert debut[site] == visites(site)["total"]
    assert debut["paris"] + debut["lyon"] == toutes["total"]
    if statut == "en_attente_piece":
        assert debut["piece"]
