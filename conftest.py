"""Fixtures communes : le socle et les actions sont construits une fois par session, sur les données réelles."""

import duckdb
import pytest

from radar import config
from radar.registre.execution import executer


@pytest.fixture(scope="session")
def chemin_socle(tmp_path_factory):
    chemin = tmp_path_factory.mktemp("radar") / "socle.duckdb"
    executer(chemin, declencheur="tests")
    return chemin


@pytest.fixture(scope="session")
def con(chemin_socle):
    c = duckdb.connect(str(chemin_socle), read_only=True)
    yield c
    c.close()


@pytest.fixture(scope="session")
def date_ref():
    return config.date_reference()
