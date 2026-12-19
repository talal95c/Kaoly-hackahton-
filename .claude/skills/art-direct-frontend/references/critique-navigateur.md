# Critique en navigateur

Méthode pour examiner un écran en situation, relier ce que l'on voit à une cause et vérifier la correction.

## Sommaire

- Principe
- Mise en place
- Les neuf passes
- Symptôme → cause plausible → modification testable
- Transitions : mi-parcours, arrêt, sens inverse
- Convergence entre écrans
- Pièges d'outillage rencontrés
- Ce que le compte rendu doit dire

## Principe

Sépare trois choses dans tes notes : **observation** (ce que montre la capture ou la mesure), **interprétation** (la cause supposée), **choix** (la modification). Une critique sans capture est une relecture de code : dis-le.

Change une chose à la fois, puis refais la même capture. Si le symptôme ne bouge pas, la cause était fausse : annule la modification.

## Mise en place

Les scripts du skill (`critique.mjs`, `etude.mjs`) demandent Playwright. Ils le cherchent dans le projet, puis dans le dossier du skill, puis dans `~/.config/art-direct-frontend/`. On l'installe une fois pour tous les projets : `npm i --prefix ~/.config/art-direct-frontend playwright && npx --prefix ~/.config/art-direct-frontend playwright install chromium`. `npm i -D playwright` dans le projet marche aussi. `ART_DIRECT_CHROMIUM` désigne un exécutable local. La recherche dans la base et la validation n'ont aucune dépendance. Les scripts se lancent depuis la racine du projet, avec le chemin du skill : `node ${CLAUDE_SKILL_DIR}/scripts/critique.mjs .`.

N'importe quel navigateur pilotable convient. Deux voies courantes :

**Playwright CLI** (sessions interactives) :

```bash
npm install -g @playwright/cli@latest     # ou en local : npm install @playwright/cli
playwright-cli open http://localhost:5173
playwright-cli resize 390 844
playwright-cli screenshot --filename=m390.png
playwright-cli press Tab
playwright-cli mousemove 200 400          # la molette agit sur l'élément sous le pointeur
playwright-cli mousewheel 0 300
playwright-cli set-reduced-motion reduce
playwright-cli video-start passage.webm
playwright-cli video-stop
playwright-cli open --device="iPhone 15"  # émulation tactile
```

**Script Playwright** (séquences répétables) : `chromium.launch()`, `newContext({ viewport, reducedMotion: 'reduce', hasTouch, isMobile })`, `page.screenshot()`, `page.keyboard.press()`, `page.mouse.wheel()`. Préfère le script dès qu'une capture doit être refaite à l'identique après une correction.

Largeurs : au minimum une petite et une grande (390 et 1440 px). Ajoute une largeur intermédiaire (768 ou 1024) quand la mise en page change de structure, et 320 px quand un formulaire ou un tableau est en jeu.

Sans navigateur : fais la critique faisable sur le code (ordre du DOM, états prévus, tailles déclarées, règles de mouvement réduit) et liste précisément ce qui reste à regarder.

## Les neuf passes

Dans cet ordre : les premières révèlent des problèmes de structure qui rendent les suivantes inutiles tant qu'ils ne sont pas réglés.

1. **Silhouette en miniature.** Réduis la capture à 200–300 px de large (ou assemble une planche de vignettes). On doit encore distinguer : une masse dominante, le point d'entrée, l'action. Si tout a le même poids, la hiérarchie est à refaire avant le détail.
2. **Niveaux de gris.** Même capture avec `filter: grayscale(1)` sur `html`. La hiérarchie doit tenir sans la couleur. Un bouton principal qui disparaît en gris ne tenait que par sa teinte.
3. **Retours de ligne des titres.** Lis chaque titre à chaque largeur. Cherche le mot seul sur la dernière ligne, la coupe qui sépare un article de son nom, le titre qui passe de deux à quatre lignes entre deux largeurs.
4. **Espacements.** Relève trois ou quatre distances (titre–texte, texte–action, entre groupes). Ce qui va ensemble doit être plus proche que ce qui est séparé, et la même relation doit donner la même distance partout.
5. **Médias réels.** Remplace tout rectangle gris ou image de substitution par le média véritable, ou par son absence assumée. Vérifie le recadrage à chaque largeur : le sujet de l'image reste-t-il dans le cadre ?
6. **États de données.** Vide, chargement, erreur, valeur très longue, valeur négative, liste d'un seul élément, liste de mille. Force-les (paramètre d'URL, données de test) et capture-les.
7. **Petite et grande largeur.** Débordement horizontal, action principale visible sans défiler (relève son ordonnée à 390 px : un en-tête qui prend la moitié de l'écran repousse le contenu), cibles tactiles, champ de saisie qui provoque un zoom.
8. **Clavier.** Depuis le haut de la page, uniquement Tab, Maj+Tab, Entrée, Espace, Échap et flèches. L'ordre suit-il la lecture ? Le focus est-il visible à chaque arrêt, et jamais caché sous une barre collante ? Peut-on finir la tâche principale ? Peut-on sortir de tout ce qui s'ouvre ?
9. **Mouvement réduit.** Même parcours avec `prefers-reduced-motion: reduce`. Ce qui portait un sens par le mouvement doit rester compréhensible par une composition fixe. Vérifie aussi ce qui bouge sans geste (fond animé, lecture automatique).

Pour toute transition, ajoute la passe décrite plus bas.

## Symptôme → cause plausible → modification testable

| Symptôme observé | Cause plausible | Modification à tester |
|---|---|---|
| En miniature, la page est une bande grise uniforme | tout a la même taille et le même poids ; pas d'élément dominant | agrandir un seul élément (le produit, le chiffre, l'image) jusqu'à ce qu'il se détache en vignette ; réduire le reste |
| En gris, le bouton principal se confond avec les autres | hiérarchie portée par la teinte seule | différencier par la forme, le remplissage ou la taille ; vérifier de nouveau en gris |
| Titre avec un mot orphelin en fin de bloc | largeur de colonne et corps incompatibles avec ce texte | `text-wrap: balance` sur le titre ; si insuffisant, changer la largeur du bloc ou réécrire le titre |
| Titre qui passe de 2 à 4 lignes entre 390 et 1440 px | corps fixe ou `clamp()` mal borné | borner la taille par la largeur du conteneur ; relire à 3 largeurs |
| L'écran paraît « flottant », rien ne semble groupé | espacements identiques entre éléments liés et non liés | réduire la distance interne des groupes, augmenter celle entre groupes ; pas de trait ajouté |
| L'écran paraît générique alors que tout est propre | aucun contenu véritable visible ; cartes d'icônes à la place du produit | montrer le produit, le document ou la donnée réelle à grande échelle (voir test de perte dans SKILL.md) |
| Le héros perd son sens sur mobile | le repère qui donne l'échelle (personnage, objet, trajet) est rogné | recadrer avec `object-position` sur le repère, ou une image dédiée ; vérifier que l'action reste visible |
| Colonnes de chiffres qui « dansent » | chiffres proportionnels, alignement à gauche | `font-variant-numeric: tabular-nums`, alignement à droite, même nombre de décimales |
| Montant négatif lu comme positif | signe peu visible, couleur seule | signe moins typographique (U+2212) collé au nombre, et libellé (« avoir ») ; ne pas dépendre du rouge |
| Nom long tronqué, deux lignes devenues identiques | `text-overflow: ellipsis` sur la partie discriminante | laisser passer à la ligne, ou tronquer au milieu, ou donner le nom complet au survol **et** au focus |
| Saut de mise en page au chargement | média sans dimensions, police tardive, état de chargement d'une autre hauteur que le contenu | réserver l'espace (`aspect-ratio`, squelette de même hauteur) ; mesurer le layout shift |
| Indicateur de chargement qui clignote | affiché pour des attentes très courtes | retarder son apparition, lui donner une durée minimale visible |
| Débordement horizontal sur mobile | largeur minimale fixe, `fieldset` ou grille qui ne rétrécit pas | `min-width: 0`, grille en fractions ; mesurer la largeur du contenu contre la largeur demandée |
| Zoom intempestif à la saisie sur iOS | champ sous 16 px | passer le champ à 16 px au moins |
| Focus invisible | `outline: none` sans remplacement, ou couleur de focus proche du fond | style `:focus-visible` contrasté ; le tester sur chaque fond de la page |
| Focus caché sous l'en-tête collant | défilement automatique qui amène l'élément sous la barre | `scroll-margin-top` égale à la hauteur de la barre |
| Tab ne mène jamais au contenu principal | contenu rendu dans un canevas ; liens absents ou hors ordre | doubler la scène d'un contenu HTML focalisable ; lien d'évitement en premier |
| Erreur de formulaire signalée par la couleur seule | message absent ou non relié au champ | message textuel sous le champ, relié par `aria-describedby`, focus sur le premier champ en erreur |
| En mouvement réduit, l'écran bouge toujours | animation en JavaScript ou WebGL qui ignore la préférence | lire `matchMedia('(prefers-reduced-motion: reduce)')` dans le code d'animation ; prévoir une image fixe |
| L'interface paraît lente alors que tout répond vite | animation d'entrée sur une action fréquente | retirer l'animation de cette action ; comparer la sensation |
| Le texte devient illisible par moments | fond animé dont le contraste varie | capturer au moment le plus clair et le plus sombre du fond ; ajouter un voile ou déplacer le texte |

## Transitions : mi-parcours, arrêt, sens inverse

Outil : `node scripts/critique.mjs <dossier> --parcours 8` capture huit positions sur toute la longueur du défilement (document ou conteneur maison), à chaque largeur. À chaque position, il relève les textes entièrement lisibles et teste chaque contrôle visible en cinq points. Il distingue :

- **recouvert** : une scène opaque passe dessus, ce qui est normal pendant un rideau ;
- **clic intercepté** : le contrôle se voit, mais un élément transparent (en-tête, texte, calque) reçoit le clic. C'est un défaut.

Il teste aussi un arrêt de 6 s à mi-parcours, puis compare l'image du retour à celle de l'aller : un écart sous 3 % veut dire que la scène est pilotée par la position.

Pour chaque transition (changement de scène au défilement, ouverture d'un détail, passage d'une page à l'autre) :

1. **Début, chevauchement, fin.** Capture trois états au moins. Pour une transition liée au défilement, fixe la position (par exemple `scrollTop`) plutôt que de compter sur la molette : la capture devient reproductible.
2. **Mi-parcours.** Dans la capture du chevauchement, pose la question en trois parties : *où suis-je* (reste-t-il un repère : titre, fil, position), *qu'est-ce que je regarde* (l'élément sortant ou entrant est-il identifiable), *que puis-je faire* (une action est-elle disponible et visible) ?
3. **Arrêt.** Reste immobile dix secondes à mi-parcours. Relève si la position bouge seule (aimantation), si un texte finit par apparaître, si l'écran reste composé ou paraît cassé.
4. **Sens inverse.** Reviens aux mêmes positions depuis l'aval. Une transition pilotée par la position doit redonner la même image ; une transition jouée dans le temps doit pouvoir être interrompue et renversée.
5. **Clavier et mouvement réduit.** Espace, Page suivante et flèches font-ils avancer ? La préférence de mouvement réduit change-t-elle quelque chose ?

Exemple observé sur un portfolio à scènes 3D : à mi-parcours entre le portrait et le premier projet, les textes de la première scène ont déjà disparu et le panneau du projet suivant est déjà lisible ; la position tient sans aimantation ; le retour redonne la même image. En revanche Tab ne mène à aucun projet et la préférence de mouvement réduit ne change pas la scène. Détail dans [compositions.md](compositions.md).

## Convergence entre écrans

Le rapport contient une section « Convergence (avis) » : fond, accent, police principale, ossature du premier écran et premier geste, relevés à la plus grande largeur. Ils sont rapprochés des défauts de Tailwind (ardoise, indigo, Inter, Roboto, system-ui…) et des rendus déjà inscrits au registre (`~/.config/art-direct-frontend/registre/rendus.jsonl`, partagé par tous les projets, plus l'amorce `registre/amorce.jsonl` livrée avec le skill) : un rendu du registre qui partage au moins deux traits est signalé.

- L'ossature est une grille de 6 × 4 cases du premier écran : `C` contrôles, `I` image ou SVG, `T` texte, `.` vide, résumée par un nom (« texte dominant », « image plein cadre », « surface de contrôles »). Limite connue : une scène dessinée en CSS, sans image ni SVG, compte comme vide.
- Le premier geste est le premier contrôle visible du premier écran hors en-tête, navigation, pied de page et lien d'évitement : son type (saisir, glisser, choisir, lien, bouton) et son libellé.
- Chaque critique inscrit le rendu au registre, sauf avec `--sans-registre`, pour une cible dont un dossier parent contient un fichier `.art-direct-sans-registre`, ou si le registre est désactivé par son fichier témoin `DESACTIVE`, comme dans les bacs d'évaluation. `ART_DIRECT_REGISTRE` désigne un autre dossier (voir `scripts/lib-registre.mjs`). `node scripts/registre.mjs --deja-vu` liste les valeurs les plus fréquentes ; `--importer` reprend un rapport ancien, `--retirer` enlève une cible.

Avec `--comparer <autre-critique>/rapport.json` (répétable), il compare aussi avec d'autres écrans faits dans la même session. Si deux briefs différents finissent avec le même fond, le même accent ou la même police, c'est le signe d'une habitude, pas d'un choix tiré du sujet. Ce n'est qu'un avis : une ressemblance que le sujet justifie reste, et `--strict` n'en tient pas compte.

## Pièges d'outillage rencontrés

- **Rendu 3D sans carte graphique.** En navigateur sans GPU, une scène WebGL lourde peut tourner à moins d'une image par seconde. On peut alors observer des états à position fixée, pas la sensation du geste. Dis-le dans le compte rendu plutôt que de décrire une fluidité que tu n'as pas vue.
- **Débordement masqué par l'émulation mobile.** En émulation mobile, le navigateur dézoome pour faire tenir un contenu trop large : `innerWidth` grandit et la comparaison `scrollWidth > innerWidth` répond « pas de débordement ». Compare la largeur du contenu à la largeur **demandée**.
- **Molette instantanée.** En navigateur piloté, un cran de molette natif arrive d'un coup. Les durées mesurées sur une bibliothèque de défilement lissé sont valables ; la comparaison avec « le natif » sous-estime le lissage que le système ajoute sur une vraie machine.
- **Polices de repli.** Sans les polices du projet installées, les largeurs de texte changent. Une conclusion sur un retour de ligne ne vaut que pour la police réellement rendue.
- **Lecture audio.** Les navigateurs exigent un geste avant de jouer un son. Teste la lecture après un vrai clic ou toucher simulé, et vérifie `paused` et `currentTime` plutôt que l'apparence du bouton.
- **Version mobile distincte.** Certains sites servent une autre page aux téléphones. Vérifie l'URL et le contenu avant de conclure sur « la version mobile » d'une scène.

## Ce que le compte rendu doit dire

Pour chaque écran :

- **Exécuté en navigateur** : largeurs, parcours clavier, mouvement réduit, états forcés, avec le chemin des captures.
- **Examiné sur le code seulement** : par exemple l'association des messages d'erreur pour un lecteur d'écran.
- **Non fait** : vrai téléphone, lecteur d'écran, réseau lent, navigateur autre que Chromium.

Écris les mesures telles qu'elles sont (« débordement de 79 px à 390 px avant, 0 après »). Un contrôle qui échoue se rapporte avec sa sortie.
