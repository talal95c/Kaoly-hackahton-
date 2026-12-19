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

## Changement de périmètre (Wassim, 13 h 40)
- Le front du **bureau** est le couloir du coéquipier (issue #19 ; sa PR #13 est déjà fusionnée). L'orchestrateur fait l'API (contrat figé, `web/openapi.json`, réponses réelles dans `docs/api/`) et garde des pages de secours hors navigation (`/secours/file`, `/secours/actions/:id`).
- **Plus de compteur face à 1 M€** : route `/api/compteur` supprimée ; les montants vivent dans la file (`totaux` par module, statut et nature dans `/api/actions`).
- **Version technicien** (orchestrateur) : `/terrain`, fil du 1er au 5 décembre, photo de plaque lue par Gemini, dictée → pièces validées au catalogue → brouillon M3 au bureau, voix, « lance le devis » (M1/M2), contrôle fait. API : issue #11.

## Replis (quoi, cran, pourquoi)
- Modèle « argumenté » : `gemini-pro-latest` → `gemini-3.8-flash` (cran 1, configuration) : les alias Pro et « -latest » renvoient 404 avec notre clé ; 3.8-flash met 20 à 40 s, donc délai de 40 s puis repli sur `gemini-3.5-flash-lite`.
- Rédaction : la fiche affiche le **gabarit** tant qu'aucune rédaction n'existe (cran 4 affiché comme gabarit) ; le modèle rédige sur « Régénérer » (direct, ~1,5 s) et à l'avance pour le haut de chaque module par le vrai modèle (cran 2, fait : `radar/redaction/brouillons.jsonl`, 32 documents sur 40, les 8 autres en gabarit après refus ou délai).
- Déploiement : `railway up` depuis WSL échoue (WSL monte à 100 Ko/s) → déploiement depuis Windows (`orchestration/scripts/deployer-windows.ps1`, ~50 s).
- Synthèse vocale : Gemini TTS met 27 à 52 s (inutilisable en direct) → Gradium (cran 1, la clé `gsk_` est une clé Gradium, vérifié par appel réel ; Groq la refuse). Voix mise en cache sur disque par texte, signalé par l'en-tête `X-Radar-Cache`.
- Transcription : Gemini `gemini-3.5-flash-lite` (cran 1) ; Gradium ASR testé en repli (4 s, refuse webm).
- Photos de plaques : aucune photo libre de plaque de froid commercial avec fluide, charge et année → 5 photos libres partielles (compresseurs, bouteille R404A, plaque Bitzer sans fluide) ; le technicien confirme ou saisit la charge (cran 3, annoncé à l'écran).
- Terrain, simplifications annoncées dans la ligne de calcul : main-d'œuvre 60 min par défaut si non dictée ; pièces posées en visite préventive facturées comme un dépannage ; garanties : 7 rendez-vous sous garantie trouvés (réf. 9, règle introuvable).
- M5 : probabilités de reconquête (30 %) et d'abonnement (25 %) sont des hypothèses, annoncées dans le résumé de l'action ; renouvellement : taux mesuré.
- M1 : relance de devis avec le taux de signature des devis lents (pas de donnée sur les relances).
- Écrans de supervision du bureau : abandonnés au profit du front du coéquipier (périmètre) ; filet : `/secours/file`, hors navigation.
- Registre de construction : hook refusé → script `orchestration/scripts/enregistrer.py` lancé à chaque fin de sous-agent.

## Écarts aux valeurs de référence (expliqués, gardés dans les tests)
- M3 encore facturable : 295 / 66 787 € (réf. 293 / 66 716 €) : un doublon parisien en moins, 3 visites lyonnaises « client absent » dont le déplacement est dû en plus. LY26-5799 : 1 105,48 € (RADAR.md arrondit à 1 105 €).
- Moteur de facturation : 98,9 % au centime sur 16 689 factures (réf. 99,3 % sur 16 824 : la référence comptait 135 doublons).
- M2 : 1 964 machines à 3 pannes et plus (réf. 1 980 : la référence comptait à Lyon les visites annulées ou client absent).

## État
- 14 h 30 : bureau à l'apparence fabricui du coéquipier sur les données réelles (accueil « Aujourd'hui » par rôle), écran Architecture, parcours terrain → ADV vérifié en ligne sur PLAN-2026-0106 (la carte de démo PLAN-2026-0023 reste vierge). `check_submission.py` : tout passe. Coupés (consigne de Wassim, 14 h 20) : M4, M6, géocodage, carte, agent conversationnel.
- 14 h 10 : en ligne : M1, M2, M3, M5, M7 (4 084 actions), version technicien `/terrain` (fil, plaque, dictée, voix, gestes), brouillons à l'avance, README et schéma généré. Reste : M4 et M6 (coéquipier), vérification navigateur, docs/demo, dépôt public.
- 14 h 05 : en ligne sur https://radar-production-6553515a.up.railway.app (M3 + front du coéquipier) ; PR M7 #14 en correction après relecture ; PR M2 #16 en relecture ; API terrain en cours (#11) ; audio et photos de test en cours.
- 13 h 30 : noyau écrit, tests du contrôleur verts ; socle, front, infra en cours ; outillage livré (agents, CI, issues #2 et #3).
