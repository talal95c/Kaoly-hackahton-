#!/usr/bin/env python3
"""Échoue si une PR modifie un fichier hors de son « Périmètre d'écriture ».

Le périmètre est lu dans le corps de la PR, sinon dans celui de l'issue liée (« Closes #N »),
sur une ligne « Périmètre d'écriture : chemin, glob/**, ... ».
Variables GitHub Actions : GITHUB_EVENT_PATH (ou PR_NUMBER), GITHUB_REPOSITORY. Utilise `gh`.
Sans périmètre déclaré : avertit et passe.
Option : --fichiers a,b,c et --corps "texte" pour tester sans gh.
"""
import fnmatch
import json
import os
import re
import subprocess
import sys

LIGNE = re.compile(r"p[ée]rim[èe]tre d['’]?[ée]criture\s*:\s*(.+)", re.IGNORECASE)
CLOSES = re.compile(r"(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)", re.IGNORECASE)


def gh(*args: str) -> str:
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def lire_perimetre(texte: str) -> list[str] | None:
    m = LIGNE.search(texte or "")
    if not m:
        return None
    bruts = [x.strip().strip("` ").rstrip(".") for x in m.group(1).split(",")]
    return [b for b in bruts if b]


def correspond(chemin: str, motif: str) -> bool:
    motif = motif.lstrip("./")
    if motif.endswith("/"):
        return chemin.startswith(motif)
    if chemin == motif or chemin.startswith(motif.rstrip("/") + "/") and not any(c in motif for c in "*?["):
        return True
    # `**` = n'importe quelle profondeur ; fnmatch fait déjà traverser `/` avec `*`.
    return fnmatch.fnmatchcase(chemin, motif.replace("**/", "*").replace("**", "*"))


def main() -> int:
    args = sys.argv[1:]
    if "--fichiers" in args:
        fichiers = [f for f in args[args.index("--fichiers") + 1].split(",") if f]
        corps = args[args.index("--corps") + 1] if "--corps" in args else ""
    else:
        numero = os.environ.get("PR_NUMBER")
        if not numero and os.environ.get("GITHUB_EVENT_PATH"):
            with open(os.environ["GITHUB_EVENT_PATH"], encoding="utf-8") as f:
                numero = str((json.load(f).get("pull_request") or {}).get("number") or "")
        if not numero:
            print("AVERTISSEMENT : pas de pull request (push ?), contrôle de périmètre ignoré.")
            return 0
        pr = json.loads(gh("pr", "view", numero, "--json", "body,files"))
        fichiers = [f["path"] for f in pr["files"]]
        corps = pr.get("body") or ""
        if lire_perimetre(corps) is None:
            for n in CLOSES.findall(corps):
                try:
                    corps_issue = json.loads(gh("issue", "view", n, "--json", "body"))["body"] or ""
                except subprocess.CalledProcessError:
                    continue
                if lire_perimetre(corps_issue) is not None:
                    corps = corps_issue
                    break

    perimetre = lire_perimetre(corps)
    if perimetre is None:
        print("AVERTISSEMENT : aucune ligne « Périmètre d'écriture : … » dans la PR ni l'issue liée ; contrôle ignoré.")
        return 0
    print("Périmètre déclaré :", ", ".join(perimetre))
    dehors = [f for f in fichiers if not any(correspond(f, p) for p in perimetre)]
    for f in dehors:
        print(f"HORS PÉRIMÈTRE : {f}")
    if dehors:
        print(f"\nÉCHEC : {len(dehors)} fichier(s) modifié(s) hors du périmètre déclaré.")
        return 1
    print(f"OK : {len(fichiers)} fichier(s) dans le périmètre.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
