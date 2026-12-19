#!/usr/bin/env python3
"""Échoue si une valeur de référence du pitch apparaît en dur dans le code du produit.

Périmètre : radar/**/*.py (hors dossiers `tests` et fichiers `test_*.py`) et web/src/**.
Séparateurs de milliers tolérés : espace, espace insécable, espace fine, `_`.
Exception : un commentaire contenant `ref-ok` sur la même ligne.
Usage : python3 orchestration/scripts/controle_chiffres_en_dur.py [racine]
"""
import re
import sys
from pathlib import Path

VALEURS = [66716, 231810, 124550, 804455, 8781, 4197, 1980, 28580, 16824,
           3827, 5424, 3789, 2313, 306260, 203850, 4293]
SEP = r"[ \u00a0\u202f_]"


def motif(v: int) -> re.Pattern:
    s = str(v)
    groupes = []
    while s:
        groupes.insert(0, s[-3:])
        s = s[:-3]
    corps = (SEP + "?").join(groupes) if len(groupes) > 1 else groupes[0]
    # Pas collé à un autre chiffre, ni à une décimale (1980.5, 1,980).
    return re.compile(r"(?<![\d.,])" + corps + r"(?![\d]|[.,]\d)")


MOTIFS = [(v, motif(v)) for v in VALEURS]
EXT_WEB = {".ts", ".tsx", ".js", ".jsx", ".css", ".html", ".svelte", ".vue", ".json", ".md"}


def fichiers(racine: Path):
    for p in (racine / "radar").rglob("*.py"):
        parties = set(p.relative_to(racine).parts)
        if "tests" in parties or p.name.startswith("test_") or "__pycache__" in parties:
            continue
        yield p
    web = racine / "web" / "src"
    if web.is_dir():
        for p in web.rglob("*"):
            if p.is_file() and p.suffix in EXT_WEB and "node_modules" not in p.parts \
                    and "generated" not in p.parts and not p.name.endswith(".d.ts"):
                yield p


def controler(racine: Path) -> list[str]:
    trouvees = []
    for p in sorted(set(fichiers(racine))):
        try:
            lignes = p.read_text(encoding="utf-8").splitlines()
        except (UnicodeDecodeError, OSError):
            continue
        for n, ligne in enumerate(lignes, 1):
            if "ref-ok" in ligne:
                continue
            for v, m in MOTIFS:
                if m.search(ligne):
                    trouvees.append(f"{p.relative_to(racine).as_posix()}:{n}: valeur de référence {v} en dur")
    return trouvees


def main() -> int:
    racine = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
    trouvees = controler(racine)
    for t in trouvees:
        print(t)
    if trouvees:
        print(f"\nÉCHEC : {len(trouvees)} valeur(s) de référence en dur (exception : commentaire `ref-ok`).")
        return 1
    print("OK : aucune valeur de référence en dur dans le produit.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
