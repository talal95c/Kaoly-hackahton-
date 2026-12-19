"""Le schéma d'architecture est produit par le code.

Le diagramme d'exécution est généré depuis le registre des modules et la configuration du routeur ;
le diagramme de construction depuis les définitions d'agents de .claude/agents/. Le README les contient
entre deux marqueurs, et l'intégration continue échoue s'ils ne sont plus à jour :

    uv run python -m radar.registre.schema            # réécrit le README
    uv run python -m radar.registre.schema --verifier # échoue si le README est périmé
"""

from __future__ import annotations

import re
import sys

from radar import config
from radar.registre import modules

DEBUT, FIN = "<!-- schema:debut (généré par radar/registre/schema.py, ne pas modifier à la main) -->", "<!-- schema:fin -->"


def _id(texte: str) -> str:
    return re.sub(r"\W", "_", texte)


def schema_execution() -> str:
    mods = list(modules().values())
    tables = sorted({t for m in mods for t in m.manifeste.lit})
    niveaux = sorted({m.manifeste.niveau_redaction for m in mods})
    l = ["flowchart LR"]
    l.append('  bruts[("20 exports bruts<br/>Paris : Sellsy, Sage, appli terrain<br/>Lyon : EBP, bons papier")]')
    l.append('  subgraph socle["Socle DuckDB — chaque ligne garde son fichier et son numéro de ligne"]')
    for t in tables:
        l.append(f"    t_{_id(t)}[{t}]")
    l.append("  end")
    l.append("  bruts -->|lecture, normalisation Lyon, rapprochement| socle")
    l.append('  subgraph detecteurs["Détecteurs — code pur, testé sur les valeurs de référence"]')
    for m in mods:
        l.append(f'    {m.manifeste.id}["{m.manifeste.code} {m.manifeste.nom}"]')
    l.append("  end")
    for m in mods:
        for t in m.manifeste.lit:
            l.append(f"  t_{_id(t)} --> {m.manifeste.id}")
    l.append('  actions["Actions chiffrées<br/>montant, calcul, preuves, faits typés"]')
    for m in mods:
        l.append(f"  {m.manifeste.id} --> actions")
    l.append('  routeur{"Routeur de modèles<br/>niveau déclaré par le manifeste"}')
    l.append("  actions --> routeur")
    for n in niveaux:
        qui = ", ".join(m.manifeste.code for m in mods if m.manifeste.niveau_redaction == n)
        pourquoi = "documents courts et nombreux : rapide, peu cher" if n == "masse" else "documents argumentés : modèle fort"
        l.append(f'  ia_{n}["{config.MODELES[n]}<br/>{qui}<br/>{pourquoi}"]')
        l.append(f"  routeur -->|{n}| ia_{n}")
        l.append(f"  ia_{n} -->|texte avec variables| controleur")
    l.append('  controleur{"Contrôleur déterministe<br/>tout nombre, date, identifiant<br/>doit être un fait calculé"}')
    l.append("  controleur -->|rejet : nouvelle rédaction| routeur")
    l.append('  gabarit["Gabarit de secours<br/>affiché comme tel"]')
    l.append("  controleur -->|deux rejets, quota ou plafond| gabarit")
    l.append('  journal[("Journal en ajout seul<br/>SQLite")]')
    l.append("  controleur -->|conforme| journal")
    l.append("  gabarit --> journal")
    l.append('  humain(["Validation humaine<br/>valider, modifier, ignorer"])')
    l.append("  journal --> file[File d'actions] --> humain --> journal")
    l.append("  journal --> totaux[Totaux de la file<br/>par module et par statut]")
    l.append("  journal --> boite[Boîte d'envoi de démonstration]")
    l.append("  journal --> fil[Fil du technicien]")
    l.append("  fil -->|gestes de terrain| journal")
    return "\n".join(l)


def _agents() -> list[dict[str, str]]:
    agents = []
    dossier = config.RACINE / ".claude" / "agents"
    for f in sorted(dossier.glob("*.md")) if dossier.exists() else []:
        tete = f.read_text(encoding="utf-8").split("---")
        if len(tete) < 3:
            continue
        champs = dict(re.findall(r"^(\w+):\s*(.+)$", tete[1], flags=re.M))
        agents.append({"nom": champs.get("name", f.stem), "modele": champs.get("model", "hérité")})
    return agents


def schema_construction() -> str:
    l = ["flowchart TB"]
    l.append('  recherche["Recherche du matin<br/>scripts d\'analyse sur les exports bruts<br/>→ valeurs de référence"]')
    l.append('  orch(["Orchestrateur — session Claude Code<br/>architecture, contrats, arbitrages, intégration"])')
    l.append("  recherche --> orch")
    l.append('  contrats["Contrats gelés après la tranche M3<br/>radar/contrats + OpenAPI"]')
    l.append("  orch --> contrats")
    l.append('  subgraph agents["Sous-agents spécialisés — un périmètre d\'écriture chacun"]')
    for a in _agents():
        l.append(f'    a_{_id(a["nom"])}["{a["nom"]}<br/>modèle : {a["modele"]}"]')
    l.append("  end")
    l.append("  contrats -->|fiche de tâche qui se suffit| agents")
    l.append('  ami(["Couloir du coéquipier<br/>seconde session Claude Code"])')
    l.append("  orch <-->|issues et PR GitHub| ami")
    l.append('  ci{"Intégration continue<br/>valeurs de référence sur les données réelles<br/>aucun chiffre du pitch en dur<br/>périmètre d\'écriture, schéma à jour"}')
    l.append("  agents -->|PR| ci")
    l.append("  ami -->|PR| ci")
    l.append("  ci -->|rouge : retour à l'auteur| agents")
    l.append('  prod[("Railway — une image, une origine<br/>socle construit à la fabrication")]')
    l.append("  ci -->|verte : fusion| prod")
    l.append('  demo["Vérificateur de démo<br/>navigateur sur l\'URL publique"]')
    l.append("  prod --> demo --> orch")
    return "\n".join(l)


def bloc_readme() -> str:
    return (
        f"{DEBUT}\n\n### Comment l'IA fait tourner Radar\n\n```mermaid\n{schema_execution()}\n```\n\n"
        f"### Comment l'IA a construit Radar\n\n```mermaid\n{schema_construction()}\n```\n\n{FIN}"
    )


def main() -> int:
    readme = config.RACINE / "README.md"
    texte = readme.read_text(encoding="utf-8")
    if DEBUT in texte and FIN in texte:
        nouveau = texte[: texte.index(DEBUT)] + bloc_readme() + texte[texte.index(FIN) + len(FIN) :]
    else:
        nouveau = texte.rstrip() + "\n\n" + bloc_readme() + "\n"
    if "--verifier" in sys.argv:
        if nouveau != texte:
            print("Le schéma du README n'est plus à jour : lancez `uv run python -m radar.registre.schema`.")
            return 1
        print("Schéma du README à jour.")
        return 0
    readme.write_text(nouveau, encoding="utf-8")
    print("README mis à jour.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
