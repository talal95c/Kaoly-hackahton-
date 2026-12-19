![Dara — Brévane 2.0](docs/assets/banniere.png)

# Dara — Brévane 2.0

> **En une phrase :** Dara lit les 20 exports bruts de Brévane, repère chaque euro déjà gagné mais pas encaissé (ou à gagner tout de suite), et prépare l'action qui va avec — facture, relance, avoir, devis de remplacement R404A — avec ses preuves ligne par ligne, rédigée par l'IA, vérifiée par du code, validée en un clic. Sur le terrain, le technicien le nourrit à la voix et en photo depuis son téléphone.

| Champ | Détail |
|---|---|
| **Équipe** | `DARA` |
| **Builders (2)** | Wassim — [@Wassbdr](https://github.com/Wassbdr) · coéquipier — [@talal95c](https://github.com/talal95c) |
| **Application en ligne (1 clic)** | **[https://radar-production-6553515a.up.railway.app](https://radar-production-6553515a.up.railway.app)** — bureau : `/` · technicien (téléphone) : [`/terrain`](https://radar-production-6553515a.up.railway.app/terrain) |
| **Démo** | LIEN_DEMO |
| **Schéma d'orchestration IA** | Section 5, **généré par le code** (`radar/registre/schema.py`) et vérifié par l'intégration continue · images : [construction](docs/schema/ia-pour-construire.png) · [produit](docs/schema/ia-dans-le-produit.png) |

> **Accès juré :** aucune connexion. Côté technicien, on choisit son nom d'un geste.

---

## 1. Le problème, et pour qui

- **Pour qui :** l'équipe de Marion, PDG de Brévane sous procédure de sauvegarde (DAF, chargée de recouvrement, ADV, gestionnaire des contrats, QHSE) — et les 62 techniciens en camion. Le tribunal attend environ 1 M€ de résultat en plus par an, du cash au premier semestre, sans embaucher ni licencier.
- **Ce que disent les données, contre ce que disent les entretiens** (recalculé par Dara sur les fichiers bruts, au 1er décembre 2026) :
  - « On facture tout ce qu'on fait » (PDG) — à Lyon, 1 047 interventions facturables n'ont jamais été facturées en 24 mois ; 295 sont encore facturables avant la règle des six semaines, pour 66,8 k€. Le bon `LY26-5799` du Bistrot Basilic : un compresseur posé, noté seulement dans le texte libre du bon papier, jamais facturé (1 105,48 € HT).
  - « Le DSO tourne autour de 50 jours » (DAF) — il est de 72 jours ; 978 factures en retard n'ont jamais été relancées (804 k€ TTC), dont 31 facturaient à tort un client sous contrat (un avoir, pas une relance).
  - Rien n'est dit sur le R404A — 8 781 machines au R404A, que le règlement (UE) 2024/573 (art. 13) ne permet plus d'entretenir qu'au fluide recyclé, et plus du tout après 2029 ; 1 964 tombent en panne au moins 3 fois en 2 ans.
- **Pourquoi un tableau de bord ne suffit pas :** personne n'a le temps de l'ouvrir. Il faut une boîte de réception d'actions déjà prêtes, dont chaque euro est prouvé, et que les mêmes personnes valident en un clic.

---

## 2. Ce qu'on a construit

1. **Le socle** : les 20 exports (Paris : Sellsy, Sage, appli terrain ; Lyon : EBP, bons papier ressaisis) lus et normalisés dans DuckDB en ~5 s — séparateur `;`, BOM, décimales à virgule, durées « 1h16 », initiales ambiguës (LMA, DDE), 1 582 factures lyonnaises sans bon rapprochées par client, date et montant. Chaque ligne garde son fichier et son numéro de ligne.
2. **Les modules**, un dossier chacun, découverts automatiquement : M1 devis, M2 R404A, M3 tout facturer, M5 contrats, M7 recouvrement (M4 étanchéité et M6 garanties coupés faute de temps : leurs signaux restent sur les cartes du technicien). Chacun produit des **actions chiffrées** : montant calculé par des règles en code (grille 2026, conditions des contrats, catalogue), détail du calcul, **preuves relues en direct** dans le socle.
3. **La rédaction contrôlée** : le modèle écrit le document avec des variables (`{{montant_ht}}`) que le code remplace — il ne tape jamais un chiffre — puis un **contrôleur déterministe** rejette tout nombre, date ou identifiant absent des faits calculés. Deux rejets : gabarit de secours, affiché comme tel.
4. **Le journal en ajout seul** (la base refuse UPDATE et DELETE) : la file, les totaux et la boîte d'envoi de démonstration en sont des projections. Rien n'est envoyé à personne.
5. **La version technicien** (`/terrain`, sur téléphone) : le fil du jour avec ce que Dara sait de chaque client et machine ; **photo de la plaque** lue par Gemini (fluide, charge, année) et confirmée d'un geste ; **dictée du compte rendu** → pièces posées validées contre le catalogue → brouillon de facture dans la file du bureau ; **Dara parle** (l'essentiel de la carte, à voix haute) ; « **C'est fait, lance le devis** ».

---

## 3. La preuve en direct, en 60 secondes

Ouvrir **[l'application](https://radar-production-6553515a.up.railway.app)** — le bouton **« Démo »** de la page d'accueil lance le parcours guidé (vue assistante, vue présidente, terrain) sur les vraies données ; ou, librement :

1. **Bureau** → « Aujourd'hui » (choisir un rôle : ADV, Recouvrement, Direction) → chercher `LY26-5799` → la fiche montre le calcul (86 € de main-d'œuvre + compresseur `COMP-GLA-100` au prix catalogue), les preuves (la ligne 12 888 de `interventions_lyon.csv`, la pièce lue dans le texte libre, l'absence de facture **recomptée à l'instant**), les initiales LMA résolues par le métier. « Régénérer » fait rédiger la facture en direct (~1,5 s), le contrôleur affiche les valeurs vérifiées.
2. **« Relancer Dara »** (en-tête) : toute la chaîne est rejouée sur les fichiers bruts devant vous — fichiers lus, lignes, rapprochements, actions, euros — en ~5 s.
3. **Téléphone** → [`/terrain`](https://radar-production-6553515a.up.railway.app/terrain) : choisir Maxime Bourgeois, le 3 décembre → la carte de l'Hôtel Le Opale (chambre froide `EQ-207240`, R404A, 17 ans, 6 pannes) ; dicter « j'ai changé le compresseur Glacéo 100 » → confirmer → la facture et le devis apparaissent **en tête de « Aujourd'hui » pour l'ADV**, marquée « depuis le terrain ».

---

## 4. Valeur pour Brévane, et au-delà

- **Tout de suite :** 66,8 k€ d'interventions encore facturables (le premier lundi) et 804 k€ TTC d'impayés jamais relancés ; un DSO ramené de 72 à 55 jours libère environ 0,8 M€ de trésorerie une fois. Sur un an : 0,7 à 0,95 M€ de marge mesurée avec M1, M3 et M6 (détail : [`docs/RADAR.md`](docs/RADAR.md), section 5). Mêmes équipes, mieux outillées : ni embauche, ni licenciement.
- **L'offre :** 1 500 € par mois, sans frais d'installation, résiliable — une charge, pas un investissement (pas besoin de l'accord de l'administratrice au-delà de 10 k€). Option sans risque : 3 % de ce que Dara fait encaisser ou signer. L'IA coûte moins d'un millième d'euro par document rédigé (coût mesuré par appel, page Architecture).
- **Au-delà :** toutes les PME de maintenance ont les mêmes fuites, et tout le froid européen la même échéance R404A. Un connecteur par logiciel, une grille tarifaire par entreprise, un module = un dossier.

---

## 5. Schéma du workflow IA

Le schéma ci-dessous est **produit par le code** : le registre des modules, la configuration du routeur de modèles et les définitions d'agents de `.claude/agents/` le génèrent (`uv run python -m radar.registre.schema`), et l'intégration continue échoue s'il n'est plus à jour. Il ne peut pas contredire le code.

<!-- schema:debut (généré par radar/registre/schema.py, ne pas modifier à la main) -->

### Comment l'IA fait tourner Dara

```mermaid
flowchart LR
  bruts[("20 exports bruts<br/>Paris : Sellsy, Sage, appli terrain<br/>Lyon : EBP, bons papier")]
  socle[("Socle DuckDB<br/>10 tables lues par les modules :<br/>clients, contrats, devis, facturation, factures, interventions, machines, pieces_posees, planifiees, salaries<br/>chaque ligne garde fichier et n° de ligne")]
  bruts -->|lecture, normalisation Lyon,<br/>rapprochement Paris–Lyon| socle
  regles["Règles en code pur<br/>grille 2026, contrats, garanties,<br/>fluides, règlement UE 2024/573"]
  subgraph detecteurs["Détecteurs — un dossier par module, découvert par le registre"]
    m1["M1 Devis le jour même"]
    m2["M2 R404A"]
    m3["M3 Tout facturer"]
    m5["M5 Contrats"]
    m7["M7 Recouvrement"]
  end
  socle --> detecteurs
  regles --> detecteurs
  actions["Actions chiffrées<br/>montant, détail du calcul,<br/>preuves, faits typés"]
  detecteurs --> actions
  routeur{"Routeur de modèles<br/>niveau déclaré par le manifeste"}
  actions --> routeur
  ia_argumente["gemini-3.8-flash<br/>M2, M5<br/>documents argumentés : modèle fort,<br/>rédigés à l'avance, repli sur le modèle rapide"]
  routeur -->|argumente| ia_argumente
  ia_argumente -->|texte à variables, jamais de chiffre| controleur
  ia_masse["gemini-3.5-flash-lite<br/>M1, M3, M7<br/>documents courts et nombreux : rapide, peu cher"]
  routeur -->|masse| ia_masse
  ia_masse -->|texte à variables, jamais de chiffre| controleur
  controleur{"Contrôleur déterministe<br/>tout nombre, date, identifiant<br/>doit être un fait calculé"}
  controleur -->|rejet : nouvelle rédaction| routeur
  gabarit["Gabarit de secours<br/>affiché comme tel"]
  controleur -->|deux rejets, quota ou plafond| gabarit
  journal[("Journal en ajout seul<br/>SQLite : UPDATE et DELETE refusés")]
  controleur -->|conforme| journal
  gabarit --> journal
  bureau(["Bureau : file d'actions, preuves relues en direct,<br/>valider, modifier, ignorer"])
  journal <--> bureau
  boite["Boîte d'envoi de démonstration<br/>rien n'est envoyé"]
  bureau -->|valider| boite
  subgraph terrain["Version technicien — téléphone"]
    fil["Fil du jour<br/>signaux R404A, garantie, contrôle,<br/>pièces à emporter"]
    plaque["Photo de la plaque<br/>gemini-3.5-flash-lite (vision)"]
    dictee["Dictée du compte rendu<br/>gemini-3.5-flash-lite (transcription + extraction)"]
    voix["Dara parle<br/>Gradium (voix française)"]
  end
  socle --> fil
  fil --> voix
  catalogue{"Validation par le code<br/>référence au catalogue, prix du catalogue,<br/>confirmation d'un geste"}
  plaque --> catalogue
  dictee --> catalogue
  catalogue -->|geste : action M3, M1/M2| journal
```

### Comment l'IA a construit Dara

```mermaid
flowchart TB
  recherche["Recherche du matin<br/>scripts d'analyse sur les exports bruts<br/>→ valeurs de référence"]
  orch(["Orchestrateur — session Claude Code<br/>architecture, contrats, arbitrages, intégration"])
  recherche --> orch
  contrats["Contrats gelés après la tranche M3<br/>radar/contrats + OpenAPI"]
  orch --> contrats
  subgraph agents["Sous-agents spécialisés — un périmètre d'écriture chacun"]
    a_constructeur_ecran["constructeur-ecran<br/>modèle : sonnet"]
    a_constructeur_module["constructeur-module<br/>modèle : sonnet"]
    a_eclaireur_donnees["eclaireur-donnees<br/>modèle : haiku"]
    a_relecteur["relecteur<br/>modèle : opus"]
    a_verificateur_demo["verificateur-demo<br/>modèle : sonnet"]
  end
  contrats -->|fiche de tâche qui se suffit| agents
  ami(["Couloir du coéquipier<br/>seconde session Claude Code"])
  orch <-->|issues et PR GitHub| ami
  ci{"Intégration continue<br/>valeurs de référence sur les données réelles<br/>aucun chiffre du pitch en dur<br/>périmètre d'écriture, schéma à jour"}
  agents -->|PR| ci
  ami -->|PR| ci
  ci -->|rouge : retour à l'auteur| agents
  prod[("Railway — une image, une origine<br/>socle construit à la fabrication")]
  ci -->|verte : fusion| prod
  relecteur{"Relecteur en contexte neuf<br/>lecture seule : constats, jamais de correction"}
  agents -->|PR| relecteur
  relecteur -->|constats : l'auteur corrige| agents
  demo["Vérificateur de démo<br/>navigateur sur l'URL publique"]
  prod --> demo --> orch
  registre[("orchestration/registre-construction.jsonl<br/>une ligne par exécution de sous-agent")]
  agents -.-> registre
```

<!-- schema:fin -->

**Choix clés :**
- **Modèles et rôles.** Construction : l'orchestrateur (Claude, session Claude Code) tient l'architecture, les contrats et l'intégration ; **Opus** pour ce qui coûte cher quand c'est faux et se voit tard (socle et rapprochement Paris–Lyon, front, API terrain, relectures) ; **Sonnet** pour les modules bien spécifiés avec valeurs de référence ; **Haiku** pour l'exploration mécanique des données. Produit : **`gemini-3.5-flash-lite`** pour les documents nombreux et la lecture de plaque (≈ 1 s, ≈ 0,0008 € par document), **`gemini-3.8-flash`** pour les devis argumentés (rédigés à l'avance, repli sur flash-lite au-delà de 40 s), **Gradium** pour la voix française. Les alias Pro n'étaient pas ouverts à notre clé : vérifié par appel réel, noté au journal.
- **Orchestration.** Une tâche = une issue = une branche (worktree) = une PR, avec un **périmètre d'écriture déclaré** et contrôlé par la CI ; un module est un dossier découvert par le registre, donc deux agents ne touchent jamais le même fichier. Deux sessions Claude Code (orchestrateur et coéquipier) se parlent par les issues GitHub (`pour:wassim`, `pour:ami`). Chaque exécution de sous-agent est inscrite dans [`orchestration/registre-construction.jsonl`](orchestration/registre-construction.jsonl).
- **Contre les hallucinations.** Les chiffres du pitch sont **des tests** sur les données réelles (`tests/`, `radar/modules/*/tests/`) et un contrôle de CI échoue si l'un d'eux apparaît en dur dans le code du produit. Chaque PR est relue par un agent **en contexte neuf qui ne peut pas modifier le code** (il a trouvé, entre autres, une lettre d'avoir qui réclamait des pénalités, et un DSO mal défini). Dans le produit, le contrôleur déterministe joue le même rôle entre l'IA et l'humain. Les écarts aux valeurs de référence sont gardés et expliqués, pas masqués ([`orchestration/JOURNAL.md`](orchestration/JOURNAL.md)).

---

Scripts de démo et questions du jury : [`docs/demo/`](docs/demo/).

## 6. Architecture, API externes et crédits

- **Hébergement :** un seul service sur **Railway** (image Docker) : FastAPI sert l'API et le front compilé, sur une seule origine. Le socle DuckDB et les détecteurs tournent à la fabrication de l'image ; le journal est un SQLite séparé.
- **API externes :** Google **Gemini** (AI Studio : rédaction, lecture de plaque, transcription) ; **Gradium** (synthèse vocale française) ; **Keenable** (recherche des sources réglementaires pendant la construction).
- **Pile :** Python 3.13, uv, FastAPI, DuckDB, Pydantic, google-genai, httpx · React 18, Vite, TypeScript, TanStack Query, React Router, openapi-typescript.
- **Construit avec :** Claude Code (Claude Fable 5.2, Opus, Sonnet, Haiku), skills des organisateurs (`brevane-domain-primer`, `brevane-data-explorer`, `cloud-deploy-fast`, `hackathon-demo-craft`) et le skill de direction artistique `art-direct-frontend`.
- **Photos de plaques de test :** voir [`docs/demo/terrain/PHOTOS.md`](docs/demo/terrain/PHOTOS.md) (sources et licences).

### Ce qui tourne en direct, et ce qui est calculé à l'avance

| Élément | Mode |
|---|---|
| Socle, règles, détecteurs, actions | Calculés à la fabrication de l'image ; rejoués en direct par « Relancer Dara » |
| Preuves d'une action | Relues en direct dans le socle à chaque ouverture |
| Documents du haut de la file | Rédigés à l'avance par le vrai modèle (`radar/redaction/brouillons.jsonl`), affichés comme tels ; « Régénérer » est en direct |
| Autres documents | Gabarit du module rempli par le code, affiché comme gabarit, jusqu'à « Régénérer » |
| Plaque, dictée, voix (terrain) | En direct (voix mise en cache par texte) |

### Lancer en local

```bash
uv sync && uv run python -m radar.registre.execution     # socle + actions → var/socle.duckdb (~5 s)
uv run pytest -q                                          # valeurs de référence sur les données réelles
uv run uvicorn radar.api.app:app --port 8000              # API ; front : cd web && pnpm install && pnpm build
```
