# Journal de l'orchestrateur

Après une compaction : relire `orchestration/PROMPT-ORCHESTRATEUR.md`, ce fichier, `gh issue list`, `git log`.

## Faits utiles
- Équipe : **DARA**. Dépôt `talal95c/Kaoly-hackahton-` (privé jusqu'à ~17 h, issue #2 pour le coéquipier). `gh repo set-default` fait (sinon `gh` vise le dépôt des organisateurs !).
- Clés dans `~/.radar.env` (WSL) : `GEMINI_API_KEY`, `RAILWAY_API_TOKEN`, `KEENABLE_API_KEY`. Jamais dans le dépôt.
- Commandes : `uv run pytest -q` · `uv run python -m radar.registre.execution` (socle + détecteurs → `var/socle.duckdb`) · `uv run uvicorn radar.api.app:app --port 8000` · `uv run python -m radar.registre.schema` (schéma du README) · `bash orchestration/scripts/deployer.sh`.
- Pas de fork exigé par `docs/04-rules-and-submission.md` (« your fork/repo »).

## Plan (écrit à 13 h 30, soumission 17 h 30, cible « tout en ligne » 16 h 10)

1. **Cadrage (13 h 10 – 13 h 45)** — fait : contrats (`radar/contrats`, `radar/api/schemas.py`), noyau écrit par l'orchestrateur (registre à découverte automatique, journal SQLite en ajout seul, rédaction à variables + contrôleur déterministe, routeur Gemini, API, exécution tracée, générateur de schéma). En parallèle, 4 sous-agents à périmètres disjoints : socle DuckDB + moteur de facturation (opus), front coquille + écrans (opus, skill de design), infra Railway/Gemini/Keenable (sonnet), outillage agents/CI/issues (sonnet).
2. **Tranche verticale M3 (→ 14 h 15)** — bon LY26-5799 de bout en bout : socle → règle → détecteur → action avec preuves → rédaction → contrôle → journal → file → en ligne sur Railway. Les contrats sont gelés après.
3. **Éventail (14 h 15 – 15 h 15)** — un sous-agent par tâche, en worktree, une PR chacun, relue par l'agent `relecteur` : M7, M2, M1, M5 (sonnet), fil du technicien côté API (sonnet), brouillons rédigés à l'avance + veille réglementaire Keenable (sonnet). Couloir `ami` : géocodage, puis M6 et M4 (issues fiches). Si une issue `ami` n'est pas prise à 15 h, l'orchestrateur la reprend.
4. **Durcissement (15 h 15 – 16 h 10)** — parcours de démo dans un navigateur sur l'URL publique aux 4 tailles, chasse aux boutons sans effet et aux chaînes techniques, `check_submission.py`.
5. **Soumission (16 h 10 – 17 h 15)** — README (gabarit des organisateurs), schéma généré, `docs/demo/`, fiche questions du jury, dépôt public, vérification finale.

Priorités si le temps manque : M3 > M7 > M2 > M1 > M5 > M4 > M6 ; boucle technicien → bureau ; « Relancer Radar » ; carte et fiches en dernier.

## Décisions et écarts
- **Compteur** : `detecte` (somme brute) et `attendu` (pondéré par la probabilité) — un devis de remplacement n'est pas de l'argent acquis.
- **Fiche d'action sans brouillon** : le gabarit du module est rempli à la volée et affiché comme gabarit ; le modèle n'est appelé que par « Régénérer », à la validation, ou à l'avance (application publique, quota AI Studio).
- **Actions de terrain** : elles vivent dans le journal (événement `creee`), pas dans le socle, qui reste en lecture seule ; la file fusionne les deux.
- **« Relancer Radar »** : reconstruit un nouveau fichier DuckDB depuis les fichiers bruts, puis bascule la connexion ; flux SSE des vraies traces.
- **Phase 1 sans PR** : squelette poussé directement sur `main` par l'orchestrateur (périmètres disjoints par dossier) ; le cycle issue → worktree → PR → relecture commence à l'éventail.
- **Hooks** : le mode auto de Claude Code a refusé la modification de `.claude/settings.json` (hooks + autorisations). Le registre de construction est donc alimenté par un script lancé par l'orchestrateur à chaque fin de sous-agent, à partir de la notification de la tâche (rôle, modèle, jetons, durée) ; à soumettre à Wassim.

## Replis (quoi, cran, pourquoi)
- (aucun pour l'instant)

## État
- 13 h 30 : noyau écrit, tests du contrôleur verts ; socle, front, infra en cours ; outillage livré (agents, CI, issues #2 et #3).
