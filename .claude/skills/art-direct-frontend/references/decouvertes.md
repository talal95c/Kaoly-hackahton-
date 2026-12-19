# Découvertes et fiches pratiques

Sélection commentée des sources trouvées par l'enquête propre (série Y, hors du corpus fourni), puis fiches de décision. Liens, statuts et dates de consultation : [index-corpus.md](index-corpus.md).

## Sommaire

- Découvertes indépendantes, par axe
- Fiches pratiques
  - F1 Procédé ou tic
  - F2 Tirage ou direction
  - F3 Le premier geste imposé devient l'entrée
  - F4 La scène doit avoir un repli
  - F5 Audio qui continue pendant que l'on navigue
  - F6 Montants et données intactes
  - F7 Pointeur et sélection au clavier
  - F8 Périmètre d'une retouche
  - F9 Saisies tolérantes, sorties strictes
  - F10 Italique-signature ou italique gratuit
- Repères UX : preuve et domaine de validité

## Découvertes indépendantes, par axe

Pour chacune : ce qu'elle a changé dans le raisonnement, et un cas où elle s'applique mal.

### Q1, de la promesse à la composition

**Y1 — Radio Garden, Dutch Design Awards 2017 (Studio Puckey, Moniker).** « The starting point for the design of Radio Garden was that everything could be left out. » *A changé :* la direction d'un site culturel peut être une soustraction ; le globe est à la fois le contenu, la navigation et l'image. *S'applique mal :* à un fonds sans dimension spatiale forte. Douze enregistrements dans six villages voisins ne font pas un globe ; une liste par village suffit.

**Y2 — Adam Clark Estes, entretien avec Richard Turley, 2 février 2012.** L'idée de couverture précède la forme (« How about planes having sex for the cover? »), deux ou trois idées par semaine, décision la veille. **Y3 — magCulture, entretien du 28 juin 2024.** « We removed all the cover lines from the cover » ; des idées « quite low-fidelity » ; un magazine monté « in about three days ». *A changé :* une idée par premier écran, et la contrainte de temps comme alliée de la simplicité. *S'applique mal :* à un outil, où plusieurs choses doivent être visibles ensemble, et à tout écran dont le contenu change sans direction éditoriale hebdomadaire.

### Q2, dépasser les styles préfabriqués

**Y4 — Nicki Vance, « Designing interactive tables: keyboard navigation and selection », Moneyhawk, 23 octobre 2017.** Clavier avant souris (« it's easier to map mouse actions to keyboard actions » que l'inverse) ; pointeur de ligne distinct de la sélection ; lignes plutôt que cellules parce qu'une transaction est un objet entier. *A changé :* fourni l'exemple manquant d'un outil financier dense qui documente ses choix, et le modèle pointeur / sélection repris en F7. *S'applique mal :* à un tableur, où la cellule est l'unité (l'autrice le dit elle-même).

### Q3, diagnostiquer

**Y8 — Daryl Koopersmith et Wilson Miner, « Designing accessible color systems », Stripe, 15 octobre 2019.** Aucune couleur de texte par défaut ne passait le contraste ; passage à CIELAB ; règle « any two colors are guaranteed to have sufficient contrast for small text if they are at least five levels apart ». *A changé :* un défaut de contraste se traite dans le système de couleurs, pas champ par champ ; même raisonnement que Linear avec LCH. *S'applique mal :* à une retouche, où l'on n'a pas mandat pour refaire la palette : on signale.

**Y13 — MDN, `text-wrap-style`.** `balance` limité à six lignes (Chromium) ou dix (Firefox) ; `pretty` plus lent, pour le texte courant. *A changé :* la réponse à « quand faut-il mesurer ? » devient précise (voir mouvement-et-interaction.md). *S'applique mal :* aux titres longs de plus de six lignes, où `balance` ne fait rien.

**Y24 — Registre OpenType, fonction `tnum`.** Définition primaire des chiffres tabulaires. *A changé :* le mono n'est pas requis pour aligner des montants. *S'applique mal :* aux polices sans chiffres tabulaires.

### Q4, techniques

**Y10 — Surma, « Ditherpunk », 4 janvier 2021.** Familles de tramage, biais des matrices de Bayer, nécessité de l'espace linéaire, stabilité en mouvement dans *Return of the Obra Dinn* (bruit bleu pour le décor, Bayer pour les personnages). *A changé :* « dithering » cesse d'être un style et devient un choix d'algorithme avec des conséquences en mouvement. *S'applique mal :* à une image fixe tramée une fois, où la diffusion d'erreur, plus belle, ne pose aucun problème.

**Y14, Y15 — Chrome et MDN, View Transitions.** Même document ou entre documents ; l'ancien état est une image fixe non interactive ; nom de transition unique. *A changé :* le critère « interruptible » ne va pas de soi avec la transition native. *S'applique mal :* aux navigateurs sans prise en charge des transitions entre documents : prévoir que rien ne se passe.

### Mouvement

**Y6 — Bay-Wei Chang et David Ungar, « Animation: From Cartoons to the User Interface », UIST 1993.** Même répété, un changement brusque « may still require a moment of assessment » ; trois familles (solidity, exaggeration, reinforcement) ; slow in / slow out partout dans l'interface Self. **Y7 — Jeffrey Heer et George Robertson, « Animated Transitions in Statistical Data Graphics », 2007.** Deux expériences : les transitions animées améliorent significativement la perception, transition de 1,25 s contre changement immédiat. *Ont changé :* le contre-exemple demandé à « retirer le mouvement fréquent ». La variable devient l'information portée par le mouvement, pas sa fréquence seule. *S'appliquent mal :* à une action clavier répétée sur un objet qui ne change pas de place. Les deux textes précèdent les palettes de commandes ; 1,25 s est une durée de laboratoire, pas une recommandation d'interface.

### Repères UX

**Y11 — Miller 1956** (texte lu), **Y12 — Cowan 2001** (résumé), **Y16 — RFC 9413**, **Y17 — Nielsen 2000**, **Y9 — Doherty et Thadani 1982** (non lu : la page IBM a un certificat invalide), **Y18 — Fitts 1954** et **Y19 — Hick 1952** (résumés de recherche). Voir la dernière section.

### Critique en navigateur

**Y21 — WCAG 2.4.11, Focus Not Obscured (Minimum), niveau AA.** L'élément qui reçoit le focus ne doit pas être entièrement caché par un contenu de l'auteur ; échec type : en-tête ou pied collant. **Y23 — Chrome DevTools, émulation des media features** (`prefers-reduced-motion`, `prefers-contrast`, `forced-colors`, `prefers-reduced-transparency`). **Y20 — MDN, Media Session API.** *Ont changé :* trois contrôles ajoutés à la méthode (focus sous une barre collante, transparence réduite pour le verre, commandes de l'écran verrouillé pour l'audio). *S'appliquent mal :* Media Session est de disponibilité limitée ; ne pas en faire dépendre la lecture.

## Fiches pratiques

Format : situation → décision → raison → exemple original → limite → vérification.

### F1 — Procédé ou tic

- **Situation.** Tu t'apprêtes à ajouter, ou à supprimer, un eyebrow en capitales, une numérotation, un point qui pulse, une icône d'étincelle, un fond crème, trois cartes à icône.
- **Décision.** Garde-le s'il désigne quelque chose de vrai dans le contenu et s'il est tenu par une règle ; sinon retire-le.
- **Raison.** Le skill frontend-design d'Anthropic (X2) range plusieurs de ces procédés parmi les marqueurs de rendu par défaut. Le portfolio de référence numérote pourtant son menu et son processus. La différence n'est ni la rareté ni la mode : sa numérotation suit une suite réelle (six pages ; quatre étapes de l'appel au lancement).
- **Exemple original.** Une archive sonore affiche la cote « VO-047 » en petites capitales devant chaque titre : c'est la cote réelle du fonds, elle sert à citer et à chercher. La même étiquette « NOUVEAU · ARCHIVE · AUDIO » au-dessus du titre de page ne désigne rien.
- **Limite.** Un procédé juste peut lasser par saturation du moment ; cela ne le rend pas faux, mais une identité neuve gagne à en chercher un autre dans la matière du sujet.
- **Vérification.** Pour chaque occurrence : que désigne-t-elle, est-elle appliquée partout où la même chose existe, que perd-on à la retirer ? Capture avec et sans.

Paires de la capture 4 contre la capture 1 :

| Procédé (S1) | Correction (S4) | Variable qui tranche |
|---|---|---|
| One italic word (S1-10) | Unitalicize random words (S4-3) | l'italique a-t-il une règle ? (voir F10) |
| All-caps eyebrows (S1-12) | Drop redundant labels (S4-2) | l'étiquette apprend-elle quelque chose que le titre ne dit pas ? |
| Pulsing live dots (S1-13), Sparkle icons (S1-14) | Delete filler badges (S4-1) | l'état est-il réel et changeant ? |
| Three icon cards (S1-16), Decorative flowcharts (S1-17) | Show the actual product (S4-6), Remove embellishments (S4-13) | le produit réel est-il montré ailleurs, plus grand ? |

Statut de la liste S1 : elle se lit à la fois comme répertoire de procédés disponibles et comme inventaire de tics. Le skill la traite comme un répertoire à passer au test ci-dessus.

### F2 — Tirage ou direction

- **Situation.** Un outil ou une habitude te propose de choisir un héros dans un jeu de dispositions.
- **Décision.** Déduis la disposition de la matière du sujet et du premier geste ; n'en tire pas une.
- **Raison.** Un tirage garantit la variété entre projets, pas l'adéquation à un projet. Taste Skill (B3) distribue ses héros par script (« Deal, never choose by taste ») avec un historique pour éviter les répétitions : c'est une réponse à la convergence des modèles (X7), pas à la question « qu'est-ce que ce sujet demande ? ».
- **Exemple original.** Pour un fonds sonore classé par village, la disposition découle du classement : la première chose à l'écran est la liste des villages, pas une image.
- **Limite.** Quand le brief ne donne aucune matière (marque nouvelle, contenu absent), demande-la avant de composer. Un tirage reste un moyen honnête de produire des maquettes d'exploration, à présenter comme telles.
- **Vérification.** Test de perte de SKILL.md : remplace le contenu par celui d'un concurrent. Si rien ne casse, c'était un tirage.

### F3 — Le premier geste imposé devient l'entrée

- **Situation.** Une contrainte technique exige un geste avant que l'expérience commence : son, capteurs de mouvement, plein écran, géolocalisation.
- **Décision.** Fais de ce geste le premier écran, seul, avec sa raison.
- **Raison.** Les navigateurs ne jouent pas de son sans geste. Radio Garden ouvre sur un aplat et un bouton unique, « Press play to start Radio Garden » (observé). Le portfolio de référence demande l'accès aux capteurs par un message dédié.
- **Exemple original.** Archive sonore : le premier toucher lance un extrait de dix secondes d'un enregistrement choisi, et la liste se déploie pendant qu'il joue.
- **Limite.** Un seul geste d'entrée. Deux demandes successives (cookies, puis son, puis capteurs) font un péage. Et la fiche ne vaut que si l'expérience *commence* par ce geste : quand le premier geste du brief est de chercher (archive consultée par nom ou par lieu), le son vient après la recherche, et l'exigence de geste est satisfaite par le bouton de lecture lui-même.
- **Vérification.** Compte les gestes entre l'ouverture et le premier son, ou le premier contenu utile, sur 390 px.

### F4 — La scène doit avoir un repli

- **Situation.** L'écran d'entrée repose sur du WebGL, de la vidéo ou un défilement piloté.
- **Décision.** Écris d'abord la version sans scène : même ordre de contenu, mêmes actions, en HTML. La scène vient par-dessus.
- **Raison.** Sur un téléphone émulé sans carte graphique, le portfolio de référence bascule vers une page simple (portrait, promesse, deux actions, projets numérotés). Sur bureau, son contenu existe aussi en HTML sous le canevas. En revanche Tab n'atteint pas les projets et le mouvement réduit ne change rien : le repli existe pour l'appareil, pas pour la personne.
- **Exemple original.** Verrerie d'art : quatre photographies légendées dans l'ordre du soufflage tiennent lieu de scène en mouvement réduit, sans WebGL, et pour qui navigue au clavier.
- **Limite.** Le repli coûte une deuxième mise en page. Sur un petit projet, la bonne décision peut être de ne pas faire la scène.
- **Vérification.** Trois captures : WebGL désactivé, mouvement réduit, parcours au clavier seul. La tâche principale aboutit dans les trois.

### F5 — Audio qui continue pendant que l'on navigue

- **Situation.** On écoute, puis on cherche autre chose sur la même page.
- **Décision.** Un seul lecteur, hors du flux de la liste, qui survit au filtrage et aux changements de vue ; l'élément en cours reste repérable dans la liste ; les commandes du système sont branchées.
- **Raison.** Sur Radio Garden mobile, le lecteur reste à la même place en bas quand on passe de la carte à la recherche, et le site transmet le nom de la station et le lieu au système par Media Session (observé). Cette API donne titre et commandes à l'écran verrouillé (Y20).
- **Exemple original.** Dans un fonds de collectages, filtrer par village pendant qu'une complainte joue ne l'arrête pas ; si elle sort du filtre, le lecteur continue d'afficher sa cote et son village.
- **Limite.** Media Session n'est pas disponible partout. Entre deux pages distinctes, l'audio s'arrête : garde une seule page, ou accepte la coupure et dis-le.
- **Vérification.** Lance la lecture, filtre, cherche, fais défiler : `paused` reste faux et `currentTime` avance. Le lecteur ne recouvre pas la dernière ligne de la liste (marge basse) ni l'élément qui a le focus.

### F6 — Montants et données intactes

- **Situation.** Colonnes de montants, totaux, écarts.
- **Décision.** Chiffres tabulaires, alignement à droite, même nombre de décimales, unité en en-tête, signe moins véritable ; aucune abréviation ni arrondi sur une donnée comptable.
- **Raison.** Voir « La typographie qui porte l'idée » dans compositions.md : la donnée doit paraître non retouchée. Les chiffres tabulaires sont une fonction de la police (`tnum`, Y24), pas un changement de police.
- **Exemple original.** « −780,00 » pour un avoir, avec le libellé « avoir » dans la colonne d'état ; l'information ne repose ni sur le rouge ni sur des parenthèses seules.
- **Limite.** Dans une phrase (« vous devez 94,60 € »), garde les chiffres proportionnels.
- **Vérification.** Capture en niveaux de gris : les virgules sont à la verticale les unes des autres ; l'avoir se distingue sans couleur.

### F7 — Pointeur et sélection au clavier

- **Situation.** Une liste que l'on parcourt et sur laquelle on agit toute la journée.
- **Décision.** Distingue visiblement la ligne *courante* (où agira la prochaine touche) de la ou des lignes *sélectionnées*. Flèches pour déplacer, Entrée pour ouvrir, Échap pour revenir, une touche par action fréquente, une aide accessible par « ? ». Aucune animation sur ces déplacements.
- **Raison.** Moneyhawk (Y4) : contour pour le pointeur, fond pour la sélection, lignes plutôt que cellules. Kowalski (J2) : les actions clavier ne s'animent pas.
- **Exemple original.** Registre de factures : ↓ ↑ déplacent le pointeur, Entrée ouvre le détail à droite sans quitter la liste, R enregistre un règlement, / place le curseur dans la recherche.
- **Limite.** Les raccourcis à une lettre gênent les lecteurs d'écran et la saisie : désactive-les dans les champs, et offre toujours un chemin Tab + Entrée.
- **Vérification.** Fais la tâche complète sans souris. Le focus est visible à chaque étape et revient à la ligne d'origine en fermant un détail.

### F8 — Périmètre d'une retouche

- **Situation.** « Corrige ceci » sur un écran qui a d'autres défauts.
- **Décision.** Corrige ce qui est nommé, avec les formes du projet ; signale le reste par gravité ; ne touche ni police, ni palette, ni composant voisin.
- **Raison.** Linear (X5) a écarté la navigation de sa refonte parce que le changement « would require significant engineering work and change how users interacted with the product ». Le périmètre protège le projet, pas seulement le calendrier.
- **Exemple original.** Formulaire sur papier crème avec bouton sans contour de focus : on corrige le débordement et le message d'erreur demandés ; on signale le focus invisible en tête des remarques (il bloque les personnes au clavier), sans changer le bouton.
- **Limite.** Si la correction demandée ne peut pas fonctionner sans toucher un voisin (un conteneur qui ne rétrécit pas), touche-le au minimum et dis-le. Si le défaut voisin est un danger (perte de données, blocage total), remonte-le avant de finir.
- **Vérification.** Lis le diff : chaque ligne modifiée se rattache à la demande. Recherche dans le diff les mots `font`, `color`, les valeurs hexadécimales et les noms de tokens.

### F9 — Saisies tolérantes, sorties strictes

- **Situation.** Un champ où les gens écrivent à leur manière : date, téléphone, montant avec espace ou virgule, nom avec ou sans accent.
- **Décision.** Accepte les variantes raisonnables, normalise, et montre la valeur comprise. Refuse ce qui est ambigu, avec un message qui donne un exemple.
- **Raison.** Principe de robustesse des RFC d'Internet (« Be strict when sending and tolerant when receiving », cité par Y16). Mais la RFC 9413 en montre le coût : tolérer une entrée fautive finit par l'ériger en norme de fait.
- **Exemple original.** Recherche d'archive : « resseguier », « Rességuier » et « RESSEGUIER » trouvent la même personne. Montant : « 1 250,5 » et « 1250.50 » donnent 1 250,50 ; « 1,250.50 » demande confirmation.
- **Limite.** Ne devine pas une donnée comptable ou une date entre deux lectures possibles (03/04).
- **Vérification.** Teste dix saisies réalistes, dont trois fautives. Chacune est comprise correctement ou refusée clairement.

### F10 — Italique-signature ou italique gratuit

- **Situation.** Un mot en italique dans un titre.
- **Décision.** L'italique doit avoir une règle que l'on peut énoncer en une phrase et qui s'applique à tous les titres.
- **Raison.** Entre « One italic word » (S1-10) et « Unitalicize random words » (S4-3), la variable est la **régularité du rôle**. Signature : toujours le même rôle sémantique (le titre d'œuvre, le mot étranger, le terme que la page définit), à la même place dans le système. Gratuit : un mot choisi pour le rythme, différent d'un titre à l'autre.
- **Exemple original.** Fonds sonore : les titres en occitan sont en italique partout (« *Lo boièr* »), les titres en français ne le sont pas. La règle est linguistique et vérifiable.
- **Limite.** Une police dont l'italique est peu différencié rend la règle invisible : choisis un autre signe.
- **Vérification.** Liste tous les italiques de l'écran. Peux-tu énoncer la règle ? Un lecteur la devinerait-il en trois occurrences ?

## Repères UX : preuve et domaine de validité

| Repère | Source d'origine | Ce qui a été montré | Ce que l'on peut en tirer | Où il s'applique mal |
|---|---|---|---|---|
| Loi de Fitts | Fitts, 1954, *Journal of Experimental Psychology* (Y18, résumé) | temps de pointage fonction de la distance et de la largeur de cible ; tâches de tapotement au stylet entre deux plaques | cibles grandes et proches pour les actions fréquentes ; surface cliquable plus grande que le dessin ; bords et coins d'écran faciles à atteindre à la souris | une dimension à l'origine ; modélise la main, pas la recherche visuelle ni le choix ; au doigt, le pouce masque la cible et les bords sont moins sûrs |
| Loi de Hick–Hyman | Hick 1952, Hyman 1953 (Y19, sources secondaires) | temps de réaction qui croît avec le logarithme du nombre d'alternatives équiprobables | réduire les choix simultanés quand la décision est simple et rapide | concerne le temps de réaction, pas la difficulté de choisir ; ne vaut pas pour une liste que l'on lit ou que l'on cherche (un menu alphabétique de 50 pays n'est pas 50 alternatives) |
| « Sept, plus ou moins deux » | Miller 1956 (Y11, lu) | empan de mémoire immédiate d'environ sept éléments ; jugement absolu limité ; le *chunking* recode | grouper (les numéros en blocs, les champs en ensembles) | Miller lui-même : « I suspect that it is only a pernicious, Pythagorean coincidence ». Cowan 2001 (Y12) : environ quatre *chunks*. Ne limite pas le nombre d'entrées d'un menu visible : on ne les mémorise pas |
| Seuil de Doherty | Doherty et Thadani, IBM, 1982 (Y9, non lu directement) | productivité de programmeurs sur terminaux selon le temps de réponse du système, en transactions par heure | un système qui répond vite change le comportement, pas seulement le confort | mesure de terminaux en temps partagé ; « 400 ms » est repris par des sources secondaires ; ne dit rien de la durée d'une animation |
| Limites de temps de réponse | Nielsen 1993 (X6), d'après Miller 1968 | 0,1 s instantané ; 1 s fil de la pensée ; 10 s attention | quand afficher un retour, quand un indicateur de progression | repères d'ordre de grandeur, pas des seuils mesurés pour le web |
| INP | web.dev (J8) | latence des clics, touchers et frappes ; bon à 200 ms ou moins au 75ᵉ centile | budget de réactivité d'une page | n'observe ni le survol ni le défilement ; mesure de terrain, pas un ressenti individuel |
| Loi de Postel | RFC d'Internet (Y16) | principe de conception de protocoles | saisies tolérantes (F9) | RFC 9413 : la tolérance enracine les défauts |
| Loi de Jakob | Nielsen, 22 juillet 2000 (Y17) | constat : « Users spend most of their time on *other* sites » | respecter les conventions pour ce qui est fréquent et utilitaire | un écran d'entrée dont le but est de faire éprouver quelque chose peut déroger, à condition que navigation et sortie restent conventionnelles |
| Cible tactile | WCAG 2.5.8 (J5) | critère normatif : 24 × 24 px CSS, niveau AA, cinq exceptions | minimum à tenir ; 44 px pour le tactile | l'exception d'espacement permet des cibles plus petites si elles sont écartées |

Fréquence d'usage et quantité de mouvement : voir mouvement-et-interaction.md.
