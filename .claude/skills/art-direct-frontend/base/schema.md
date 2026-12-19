# Schéma de la base

La base décrit ce qui sert à faire un front original : matières de sujets, transformations, styles, procédés, composants, comportements, techniques, outils, références, ressources, assets. On l'interroge **à partir de la matière du sujet** avec `scripts/base.mjs`, pas en la parcourant comme un catalogue.

## Sommaire

- Fichiers
- Champs communs
- Types de nœuds et champs propres
- Relations
- Identifiants
- Exemples
- Règles d'écriture

## Fichiers

- `noeuds.jsonl` : un objet JSON par ligne, un nœud par objet.
- `relations.jsonl` : un objet JSON par ligne, `{ "de": id, "rel": type, "vers": id, "note": "…" }`.
- Une ligne invalide fait échouer `scripts/valider-base.mjs`.

## Champs communs

| Champ | Obligatoire | Contenu |
|---|---|---|
| `id` | oui | identifiant unique, préfixé par le type (voir plus bas) |
| `type` | oui | un des types ci-dessous |
| `nom` | oui | nom court, termes du métier en anglais gardés |
| `resume` | oui | une phrase : ce que c'est |
| `pourquoi` | oui sauf `ressource`, `asset`, `outil` | pourquoi cela fonctionne quand cela fonctionne |
| `casse_si_deplace` | pour `style`, `procede`, `reference` | ce qui ne marche plus si on l'applique à un autre sujet |
| `regimes` | non | sous-ensemble de `entree`, `outil`, `retouche` |
| `liens` | non | URLs profondes |
| `statut` | oui | `vu` (observé en navigateur ou en image), `lu` (texte lu), `recherche` (connu par résultats de recherche ou source secondaire) |
| `vu_le` | oui | date de consultation `AAAA-MM-JJ` |
| `source` | non | identifiant du corpus d'origine (A1, S1-10, Y7…) |
| `tags` | non | mots libres pour la recherche |
| `identite` | non | œuvre ou version distincte à une URL partagée, par exemple l’ancien Pluto non retrouvé ; empêche une fusion par URL qui confondrait les objets |
| `preuves`, `verifications` | non | observations/provenances conservées lors des fusions et consultations datées ; un accès HTTP ne prouve pas une observation visuelle |
| `origine`, `generalisable`, `raison_origine` | si le nœud est né d'un essai | `origine: "essai"` marque un nœud tiré d'un essai d'évaluation ; `generalisable` (booléen) dit s'il peut être proposé hors de son brief, `raison_origine` dit pourquoi en une phrase au moins. Un nœud non généralisable n'est jamais proposé par `base.mjs`, et tous les nœuds d'essai sont retirés des bacs d'évaluation. Pour une palette, `origine` garde son sens propre (l'objet d'où elle est tirée) |
| `exception_couverture` | non | objet de justifications : `isolement`, `matiere`, `references` ; chaque valeur explique une limite réelle, jamais un lien fictif |

## Types de nœuds et champs propres

| Type | Préfixe | Champs propres (tous facultatifs sauf mention) |
|---|---|---|
| `matiere` | `mat-` | `objets`, `gestes`, `documents`, `vocabulaire` (listes de mots qui reconnaissent le sujet dans un brief) ; `facettes_matiere` : objet aux huit clés `unites`, `instruments`, `documents`, `gestes`, `defauts`, `temps`, `lieux`, `vocabulaire`, chacune une liste d'exemples concrets du métier, à vérifier par l'enquête. `mat-sujet-inconnu` porte les huit questions sans exemple |
| `transformation` | `trf-` | procédé abstrait qui change une matière en décision d'écran : `comment`, `test` (obligatoire : question à laquelle l'écran doit répondre oui), `facette` (obligatoire : une des huit facettes de matière), `casse_si_deplace` |
| `style` | `sty-` | `signes` (ce qu'on voit), `promet` (ce qu'il dit du sujet), `risque_tic` |
| `procede` | `pro-` | `designe` (ce qu'il doit désigner pour ne pas être un tic), `test` |
| `composant` | `cmp-` | `variantes`, `etats` (états obligatoires) |
| `comportement` | `cpt-` | `duree` (point de départ et domaine), `interruption`, `mouvement_reduit`, `frequence` (`rare`, `occasionnel`, `frequent`) |
| `technique` | `tec-` | `cout` (mobile, clavier, mouvement réduit), `repli` |
| `outil` | `out-` | `realise`, `poids`, `maturite`, `payant` (booléen) |
| `reference` | `ref-` | `observer` (obligatoire : ce qu'il faut y regarder, précis), `auteurs`, `annee`, `discipline` (`web`, `edition`, `affiche`, `animation`, `film`, `objet`, `autre`), `captures` (chemins) |
| `ressource` | `res-` | `chercher` (obligatoire : ce qu'on y trouve), `filtres`, `payant` (booléen), `nature` (`galerie`, `bibliotheque`, `depot`, `skill`, `mcp`, `outil-critique`, `article`, `cours`) |
| `asset` | `ast-` | `usage_libre` (booléen), `credit`, `nature` (`police`, `texture`, `icones`, `modele-3d`, `son`, `image`, `video`) |
| `typographie` | `typ-` | `familles` (obligatoire : objet avec titre, texte, donnees), `echelle`, `role` (`presence`, `lecture`, `donnee`), `usage_libre`, `source` (URL de téléchargement) |
| `palette` | `pal-` | `couleurs` (obligatoire : au moins 3 objets `{nom, hex}`, hex au format `#rrggbb`, `oklch` facultatif), `origine` (obligatoire : l'objet ou l'image d'où elle est tirée), `accent_designe`, `contraste`, `captures_hote` (captures de la page qui montre l'objet : jamais mesurées, seule la capture recadrée sur l'objet compte) |
| `grille` | `gri-` | `structure` (obligatoire), `mobile`, `quand` |
| `ton` | `ton-` | `registre`, `exemples` (obligatoire : objet d'au moins deux exemples, par exemple titre, bouton, erreur, vide), `a_eviter` |

## Relations

| Relation | De → vers | Sens |
|---|---|---|
| `incarne` | reference → style | la référence est un exemple du style |
| `emploie` | reference → procede, comportement, technique, composant, outil, transformation | la référence utilise cela, observé |
| `compose` | style → procede, comportement, technique | le style se reconnaît à cela |
| `realise` | outil → technique, comportement | l'outil permet de le faire |
| `sert` | style, procede, comportement, technique, composant → matiere | convient à ce sujet, avec `note` disant pourquoi |
| `alternative_simple` | technique, comportement → technique, comportement | version moins coûteuse qui garde l'essentiel |
| `risque_tic_de` | procede → style | devient un tic quand il est employé à la manière de ce style générique |
| `se_trouve_dans` | reference, outil, asset, composant, comportement, technique → ressource | où le trouver, ou où en voir des variantes |
| `inspire` | reference → reference | filiation documentée |
| `recette` | style, comportement, technique, procede, composant → recette locale (`rec-…`) | démo écrite de zéro dans `recettes/` |
| `oppose` | n'importe quel nœud ↔ nœud | deux règles qui se contredisent ; `note` donne la variable qui tranche |
| `ne_convient_pas` | style, procede, comportement, technique, typographie, palette, grille, ton → matiere | contre-indication ; `note` donne la raison |
| `associe` | typographie, palette, grille, ton, procede, comportement → style | ensemble cohérent observé |
| `tiree_de` | palette, typographie, grille, ton → reference, asset | d'où vient le choix |
| `variante_de` | n'importe quel nœud → nœud | parenté sans doublon |
| `applique` | procede, comportement, technique → transformation | façon concrète d'exécuter la transformation ; `note` dit comment |

Les recettes sont des nœuds de type `recette` (préfixe `rec-`) avec un champ `chemin` vers `recettes/<nom>/index.html`.

## Identifiants

Minuscules, chiffres et tirets, préfixe de type : `ref-fojcik-portfolio`, `sty-scene-3d-par-ecrans`, `cpt-scrub-de-scene`, `res-awwwards`. Un même objet a un seul identifiant ; un doublon se fusionne. Une référence étudiée et une ressource de recherche restent distinctes même si elles partagent une URL. Les alias sont transitifs et sans cycle ; une meilleure preuve ne change pas l’identifiant canonique.

## Exemples

```json
{"id":"ref-radio-garden","type":"reference","nom":"Radio Garden","resume":"Radio en direct du monde entier choisie sur un globe.","pourquoi":"La géographie sert à la fois de contenu, de navigation et d'image.","casse_si_deplace":"Sans dimension spatiale forte dans le contenu, le globe devient décor.","observer":"Premier écran mobile : un aplat et un seul bouton « Press play » ; ensuite lecteur, lieu et onglets sous le pouce ; le lecteur survit au changement de vue.","auteurs":"Studio Puckey, Moniker, Phillip Bührer","annee":2016,"discipline":"web","regimes":["entree"],"liens":["https://radio.garden/"],"statut":"vu","vu_le":"2026-11-15","source":"X8"}
{"id":"cpt-scrub-de-scene","type":"comportement","nom":"Scene scrub","resume":"La progression d'un passage entre deux scènes est liée à la position de défilement.","pourquoi":"La personne tient le temps : arrêt et retour redonnent la même image.","duree":"pas de durée : liée à la position","interruption":"native","mouvement_reduit":"composition fixe par scène","frequence":"rare","regimes":["entree"],"statut":"vu","vu_le":"2026-11-15"}
{"de":"ref-fojcik-portfolio","rel":"emploie","vers":"cpt-scrub-de-scene","note":"Le panneau suivant entre déjà lisible ; la position tient à l'arrêt."}
```

## Facettes

Champ facultatif `facettes` sur tout nœud : un objet dont les clés et les valeurs sont fixées par `base/vocabulaire.json` (dimension, intensite, cout, support, periode). Une valeur hors liste fait échouer la validation. Les `tags` restent libres et ne sont pas requêtés.

## Règles d'écriture

- Une transformation a au moins une référence regardée qui l'emploie, de préférence hors web (édition, film, objet), et son test se vérifie sur l'écran sans connaître l'intention.
- `observer`, `chercher` et `pourquoi` disent quelque chose de vérifiable et de précis. « Beau design », « inspirant », « moderne » sont rejetés.
- Le `statut` est honnête : `vu` seulement si l'écran ou l'image a été regardé.
- Une ressource payante est décrite pour ce qu'on peut y apprendre ; ses effets se recréent de zéro, sans reprendre son code ni ses fichiers.
- `usage_libre` ne concerne que les assets intégrés tels quels au livrable.

Le validateur contrôle les signatures des relations et les chemins des recettes. `--strict` échoue aussi sur les avertissements non justifiés ; les exceptions documentées restent visibles. `--preuves --racine-preuves <projet>` contrôle les captures locales. Il ne vérifie pas l’accessibilité actuelle des URLs distantes.

Installé en plugin, ce dossier est remplacé à chaque mise à jour : on n’enrichit pas la base depuis un projet. Dans l’atelier, modifier les sources `atelier:enquete/veille/`, puis exécuter `node atelier:enquete/outils/fusion.mjs` et publier une nouvelle version : une modification faite uniquement dans la base générée serait écrasée. Les tableaux `preuves` et `verifications` conservent les consultations distinctes ; le meilleur statut choisit la fiche synthétique sans effacer les autres observations.
