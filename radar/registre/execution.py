"""Une exécution complète de la chaîne : fichiers bruts → socle → règles → détecteurs → actions.

Lancée à la fabrication de l'image (python -m radar.registre.execution) et par le bouton « Relancer Radar ».
Chaque étape est tracée : ce sont ces traces qui défilent en direct à l'écran et alimentent la page Architecture.
"""

from __future__ import annotations

import json
import tempfile
import time
import uuid
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Callable

import duckdb

from radar import config
from radar.contrats import Action, EtapeExecution, Execution
from radar.registre import modules
from radar.socle.construire import construire

Traceur = Callable[[dict], None]

COLONNES = [
    "id", "module", "type_action", "titre", "resume", "site", "client_id", "client_nom", "machine_id",
    "technicien_id", "montant", "unite_montant", "nature_montant", "probabilite", "echeance",
    "echeance_libelle", "score",
]  # fmt: skip


def _ecrire_actions(con: duckdb.DuckDBPyConnection, actions: list[Action]) -> None:
    """Range les actions dans le socle : colonnes de tri et de filtre + l'action complète en JSON."""
    with tempfile.TemporaryDirectory() as tmp:
        chemin = Path(tmp) / "actions.jsonl"
        with chemin.open("w", encoding="utf-8") as f:
            for a in actions:
                d = a.model_dump(mode="json")
                ligne = {c: d[c] for c in COLONNES}
                ligne["contribution"] = a.montant if a.contribution_resultat is None else a.contribution_resultat
                ligne["recherche"] = " ".join(
                    str(x).lower() for x in (a.id, a.titre, a.client_nom, a.client_id, a.machine_id, a.resume) if x
                )
                ligne["json"] = json.dumps(d, ensure_ascii=False)
                f.write(json.dumps(ligne, ensure_ascii=False) + "\n")
        con.execute("DROP TABLE IF EXISTS actions")
        con.execute(
            f"""CREATE TABLE actions AS SELECT * FROM read_json('{chemin.as_posix()}', format='newline_delimited',
                columns={{id:'VARCHAR', module:'VARCHAR', type_action:'VARCHAR', titre:'VARCHAR', resume:'VARCHAR',
                site:'VARCHAR', client_id:'VARCHAR', client_nom:'VARCHAR', machine_id:'VARCHAR', technicien_id:'VARCHAR',
                montant:'DOUBLE', unite_montant:'VARCHAR', nature_montant:'VARCHAR', probabilite:'DOUBLE',
                echeance:'DATE', echeance_libelle:'VARCHAR', score:'DOUBLE', contribution:'DOUBLE', recherche:'VARCHAR', json:'VARCHAR'}})"""
        )


def executer(
    chemin_db: str | Path | None = None,
    declencheur: str = "fabrication de l'image",
    tracer: Traceur | None = None,
    date_ref: date | None = None,
) -> Execution:
    chemin_db = Path(chemin_db or config.CHEMIN_SOCLE)
    chemin_db.parent.mkdir(parents=True, exist_ok=True)
    date_ref = date_ref or config.date_reference()
    execution = Execution(id=uuid.uuid4().hex[:12], debut=datetime.now(UTC), declencheur=declencheur, date_reference=date_ref)
    t0 = time.monotonic()

    def trace(d: dict) -> None:
        champs = {k: d.get(k) for k in EtapeExecution.model_fields if d.get(k) is not None}
        if "duree_ms" in champs:
            champs["duree_ms"] = int(round(champs["duree_ms"]))
        etape = EtapeExecution(**champs)
        execution.etapes.append(etape)
        if etape.etape == "lecture" and etape.lignes:
            execution.lignes_lues += etape.lignes
        if tracer:
            tracer(etape.model_dump(mode="json"))

    for suffixe in ("", ".wal"):
        Path(str(chemin_db) + suffixe).unlink(missing_ok=True)
    construire(str(chemin_db), str(config.DOSSIER_DATA), date_ref, trace)

    con = duckdb.connect(str(chemin_db))
    try:
        toutes: list[Action] = []
        for mod in modules().values():
            t = time.monotonic()
            actions = mod.detecter(con, date_ref)
            toutes.extend(actions)
            trace(
                {
                    "etape": "detection",
                    "objet": f"{mod.manifeste.code} — {mod.manifeste.nom}",
                    "actions": len(actions),
                    "euros": round(sum(a.montant for a in actions), 2),
                    "duree_ms": int((time.monotonic() - t) * 1000),
                    "detail": mod.manifeste.regle,
                }
            )
        doublons = len(toutes) - len({a.id for a in toutes})
        if doublons:
            raise ValueError(f"{doublons} identifiants d'action en double")
        t = time.monotonic()
        _ecrire_actions(con, toutes)
        trace({"etape": "file", "objet": "file d'actions", "actions": len(toutes), "duree_ms": int((time.monotonic() - t) * 1000)})
        execution.actions = len(toutes)
        execution.euros = round(sum(a.montant for a in toutes), 2)
        execution.fin = datetime.now(UTC)
        execution.duree_ms = int((time.monotonic() - t0) * 1000)
        con.execute("CREATE OR REPLACE TABLE executions (id VARCHAR, json VARCHAR)")
        con.execute("INSERT INTO executions VALUES (?, ?)", [execution.id, execution.model_dump_json()])
    finally:
        con.close()
    return execution


if __name__ == "__main__":
    e = executer(tracer=lambda d: print(f"  {d['etape']:<14} {d['objet']:<42} {d.get('lignes') or d.get('actions') or '':>8} {d.get('duree_ms', 0):>6} ms"))
    print(f"Exécution {e.id} : {e.lignes_lues} lignes lues, {e.actions} actions, {e.euros:.2f} €, {e.duree_ms} ms")
