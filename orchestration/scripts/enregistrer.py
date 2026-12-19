"""Ajoute une ligne au registre de construction (orchestration/registre-construction.jsonl).

Appelé par l'orchestrateur à chaque fin de sous-agent, avec les valeurs de la notification de fin de tâche
(durée, jetons, appels d'outils). Le hook SubagentStop prévu n'a pas pu être installé (réglages de la session
refusés par le mode automatique), d'où ce script déterministe.

    python3 orchestration/scripts/enregistrer.py --role relecteur --modele opus --tache "..." \\
        --issue 11 --pr 14 --duree-s 128 --jetons 101422 --outils 21 --resultat ok
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

REGISTRE = Path(__file__).resolve().parent.parent / "registre-construction.jsonl"

p = argparse.ArgumentParser()
p.add_argument("--role", required=True)
p.add_argument("--modele", required=True)
p.add_argument("--tache", required=True)
p.add_argument("--issue", type=int)
p.add_argument("--pr", type=int)
p.add_argument("--duree-s", type=float)
p.add_argument("--jetons", type=int)
p.add_argument("--outils", type=int)
p.add_argument("--resultat", default="ok")
p.add_argument("--horodatage", help="fin de la tâche, ISO 8601 (défaut : maintenant)")
a = p.parse_args()
ligne = {
    "horodatage": a.horodatage or datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "role": a.role,
    "modele": a.modele,
    "tache": a.tache,
    "issue": a.issue,
    "pr": a.pr,
    "duree_s": a.duree_s,
    "jetons": a.jetons,
    "appels_outils": a.outils,
    "resultat": a.resultat,
}
with REGISTRE.open("a", encoding="utf-8") as f:
    f.write(json.dumps({k: v for k, v in ligne.items() if v is not None}, ensure_ascii=False) + "\n")
print(f"registre : {ligne['role']} ({ligne['modele']}) — {ligne['tache']}")
