"""Rédige à l'avance, avec le vrai modèle, les documents du haut de la file (cran 2 de l'échelle de repli).

L'application est publique et la clé AI Studio a des quotas : on ne fait pas rédiger 1 000 documents en direct
devant le jury. Ce script prend les N premières actions de chaque module (par score), les fait rédiger par le
modèle de leur niveau, les passe au contrôleur, et écrit les événements du journal (appels et documents) dans
radar/redaction/brouillons.jsonl, versionné. Au démarrage, l'API rejoue ce fichier dans son journal :
chaque document affiche alors « rédigé à l'avance par <modèle> le <date> », et « Régénérer » reste en direct.

    uv run python -m radar.redaction.precalculer --par-module 12
"""

from __future__ import annotations

import argparse
import json
import tempfile
import time
from pathlib import Path

import duckdb

from radar import config
from radar.contrats import Action
from radar.journal import Journal
from radar.redaction import rediger
from radar.registre import modules

SORTIE = Path(__file__).with_name("brouillons.jsonl")
# Cas de démo : toujours rédigés à l'avance, quel que soit leur rang.
TOUJOURS = ["m3:LY26-5799", "m2:EQ-207240"]


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--par-module", type=int, default=12)
    p.add_argument("--pause", type=float, default=0.5, help="secondes entre deux appels (quota par minute)")
    args = p.parse_args()

    con = duckdb.connect(str(config.CHEMIN_SOCLE), read_only=True)
    ids: list[str] = []
    for ident in modules():
        ids += [r[0] for r in con.execute(
            "SELECT id FROM actions WHERE module = ? ORDER BY score DESC, id LIMIT ?", [ident, args.par_module]
        ).fetchall()]
    ids += [i for i in TOUJOURS if i not in ids]

    with tempfile.TemporaryDirectory() as tmp:
        journal = Journal(Path(tmp) / "journal.sqlite")
        for n, ident in enumerate(ids, 1):
            lignes = con.execute("SELECT json FROM actions WHERE id = ?", [ident]).fetchall()
            if not lignes:
                continue
            a = Action.model_validate_json(lignes[0][0])
            mod = modules()[a.module]
            debut = time.monotonic()
            doc = rediger(a, mod.manifeste, mod.redaction, journal, precalcule=True)
            print(f"{n:>3}/{len(ids)} {ident:<28} {doc.origine:<8} {doc.modele or '':<24} "
                  f"{time.monotonic() - debut:5.1f} s  contrôle : {doc.controle.verifies if doc.controle else 0} valeurs")
            time.sleep(args.pause)
        evenements = [e for e in journal.evenements() if e.type in ("redigee", "appel_ia_precalcule", "erreur_ia", "quota_ia")]
        with SORTIE.open("w", encoding="utf-8") as f:
            for e in evenements:
                if e.type == "redigee" and e.donnees["document"]["origine"] != "ia":
                    continue  # un gabarit n'a pas besoin d'être stocké : il est rempli à la volée
                f.write(json.dumps(e.model_dump(mode="json", exclude={"id"}), ensure_ascii=False) + "\n")
    ia = sum(1 for e in evenements if e.type == "redigee" and e.donnees["document"]["origine"] == "ia")
    print(f"{ia} documents rédigés par le modèle sur {len(ids)} actions → {SORTIE.relative_to(config.RACINE)}")


if __name__ == "__main__":
    main()
