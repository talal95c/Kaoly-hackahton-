# Mouvement, interaction et défilement

Critères, valeurs de départ sourcées et essais pour décider si quelque chose doit bouger, comment, et à quel coût. Les identifiants (S2-4, J2, Y5…) renvoient à [index-corpus.md](index-corpus.md).

## Sommaire

- Trois situations : geste répété, transition, plan de film
- La fréquence décide
- Valeurs de départ et domaine de validité
- Tensions et variable qui tranche
- Les douze principes d'animation, relus pour l'interface
- Quand le mouvement fréquent aide
- Défilement piloté et scènes
- Techniques : cas convaincant, alternative simple, essai du coût

## Trois situations

| | Geste répété | Transition | Plan de film |
|---|---|---|---|
| Exemples | ouvrir un menu, cocher, passer à la ligne suivante | ouvrir un détail, changer de page, passer d'une scène à l'autre | séquence d'introduction, vidéo de marque |
| Qui tient le temps | la personne | partagé : elle déclenche, l'interface déroule | l'auteur |
| Durée utile | nulle à très courte | assez pour comprendre d'où vient l'élément | celle du récit |
| Interruption | doit toujours être possible | doit être possible et renversable | on regarde ou on passe |
| Principes d'animation utiles | slow in / slow out, rien d'autre | staging, anticipation légère, arcs, follow-through sobre | les douze |
| Risque | l'interface paraît lente | on ne sait plus où l'on est à mi-parcours | on attend avant de pouvoir agir |

Un plan de film n'est pas le sujet de ce skill. Il le devient dès qu'il retarde le premier geste : prévois alors de quoi le passer.

## La fréquence décide

Avant d'animer, compte combien de fois par jour la même personne verra l'animation.

- **Des dizaines à des centaines de fois, ou déclenchée au clavier :** pas d'animation. Kowalski (J2) : « How often users will see an animation is a key factor in deciding whether to animate or not », et pour les actions clavier « You should never animate them ». Freiberg (X4) rapporte s'être senti aller plus vite après avoir retiré le mouvement des interactions centrales d'un outil.
- **Quelques fois par session :** animation courte, qui part de son déclencheur et y retourne.
- **Une fois par visite :** le mouvement peut porter du sens, à condition de tenir à l'arrêt et en sens inverse.

Essai : retire l'animation, refais la tâche dix fois de suite, compare. Si personne ne remarque l'absence, elle ne servait pas.

## Valeurs de départ et domaine de validité

Les recettes de la capture 2 (S2) sont des points de départ. Leur auteur n'est pas identifié ; plusieurs recoupent des sources nommées. Aucune ne vaut pour une action fréquente au clavier.

| Recette | Point de départ | Vaut pour | Ne vaut pas pour | Recoupe |
|---|---|---|---|---|
| S2-1, S2-9 | ease-out pour une entrée, ease-in-out pour un déplacement | éléments qui apparaissent ou se déplacent à l'écran | mouvement lié 1:1 au doigt (pas d'easing pendant le geste) | slow in / slow out (Y5, Y6) |
| S2-2 | menu déroulant en 150–250 ms | menu ouvert à la souris, occasionnellement | menu contextuel ou palette de commandes très fréquents (0 ms) | J2 : rester sous 300 ms ; 180 ms contre 400 ms |
| S2-3 | décalage de 30 ms entre lignes d'une liste | première apparition d'une liste courte | liste longue, rechargée ou triée souvent : le décalage cumulé devient une attente | — |
| S2-4 | échelle 0,97 à la pression | bouton pressé au doigt ou à la souris | éléments larges (une carte pleine largeur se déforme visiblement) | X3 : réponse immédiate au toucher |
| S2-5 | étirement de 12 % d'un curseur en mouvement | interrupteur ou poignée glissée | contrôles denses d'un outil | squash and stretch (Y5) |
| S2-10 | popover qui part de 0,95 | petite surface près de son déclencheur | grande surface (modale plein écran) | — |
| S2-11, S2-12 | entrer depuis le déclencheur, sortir vers lui | tout ce qui s'ouvre depuis un contrôle | — | X3 : « It should have a consistent offscreen path as it enters and leaves » |
| S2-13 | pas de rebond sur l'interface courante | actions au clic ou au clavier | geste lancé avec de l'élan (voir tensions) | X3 : partir d'un amortissement de 100 % |
| S2-14 | ne pas interpoler pendant que l'on tient | glisser, pincer, tirer | — | X3 : « One-to-one tracking is extremely important » |
| S2-15 | sortie 20 % plus courte que l'entrée | surfaces temporaires | transition pilotée par le défilement (symétrique par nature) | — |
| S2-16 | faire chevaucher l'ancien et le nouvel état | changement de contenu dans un même cadre | — | Y6 : remplacer les changements brusques par des transitions continues |
| S2-18 | fondu croisé d'icônes avec flou léger | bascule d'état d'un bouton | listes d'icônes nombreuses (coût du flou) | — |
| S2-19 | élastique au-delà des bornes | défilement ou glisser au doigt | clic, molette, clavier | X3 : récompenser l'élan |
| S2-20 | même `layoutId` | élément qui persiste d'une vue à l'autre | éléments sans identité commune | voir « même idée, trois niveaux » |

Autres repères chiffrés, avec ce qu'ils mesurent :

- Cible d'au moins 24 × 24 px CSS (WCAG 2.5.8, niveau AA, cinq exceptions) ; 44 × 44 px pour le critère renforcé 2.5.5 et pour le tactile (J5, B2).
- Indicateur de chargement : apparition retardée d'environ 150–300 ms, durée minimale visible d'environ 300–500 ms (B2), pour éviter le clignotement.
- Champ de saisie à 16 px au moins sur mobile, sinon Safari iOS zoome (B2).

## Tensions et variable qui tranche

**Rebond (S2-13 contre S2-19).** Variable : *le geste a-t-il de l'élan ?* Apple (X3) recommande de partir d'un amortissement de 100 % et de réserver le dépassement aux gestes lancés : un toucher n'a pas d'élan dans la direction de l'ouverture, un balayage en a. Limite : pensé pour le tactile natif ; au web, la molette et le clic n'ont pas d'élan. Vérification : même composant ouvert au clic (sans dépassement) et fermé par un glisser lancé (léger dépassement).

**Durées (S2-2, « sous 300 ms », 400 ms, 0,1 s, 200 ms).** Ces chiffres ne mesurent pas la même chose. Variable : *qui attend quoi ?*

| Repère | Ce qu'il mesure | Source |
|---|---|---|
| 0,1 s | limite pour que la réponse paraisse instantanée | Nielsen 1993 (X6), d'après Miller 1968 |
| 200 ms | latence d'une interaction (du geste à l'image suivante), 75ᵉ centile, « bon » | INP (J8) : clics, touchers, touches ; ni survol ni défilement |
| 150–300 ms | durée d'une animation d'interface | S2-2, J2 |
| 400 ms | temps de réponse d'un système à un terminal, pour la productivité | Doherty et Thadani 1982 (Y9) : terminaux, transactions par heure |
| 1 s, 10 s | fil de la pensée ; maintien de l'attention | Nielsen (X6) |

Une animation de 250 ms qui démarre 300 ms après le clic donne 550 ms d'attente. Additionne latence et durée avant de conclure.

**Même idée, trois niveaux (S2-20, S3-20, View Transitions).** Variable : *où vit la continuité ?*
- `layoutId` : dans une bibliothèque (Motion), entre deux composants d'un même arbre React.
- Shared element transition : le nom du procédé, quelle que soit la technique.
- View Transitions : dans le navigateur. Même document avec `document.startViewTransition()`, ou entre deux documents de même origine avec `@view-transition { navigation: auto; }` (Y14). L'ancien état est une image fixe, non interactive pendant la sortie (Y15) ; `view-transition-name` doit être unique à l'instant de la transition, sinon elle est sautée.

Choisis le niveau le plus bas qui suffit : la plateforme avant la bibliothèque.

**Retours de ligne (S1-20, S4-16, S3-12).** Variable : *la mise en page dépend-elle de la hauteur du texte avant son rendu ?*
- `text-wrap: balance` règle seul un titre court (limité à six lignes dans Chromium, dix dans Firefox) (Y13).
- `text-wrap: pretty` vise le texte courant, plus lent, pour limiter les fins de paragraphe trop courtes.
- Mesurer (Pretext, B7 : `prepare()` puis `layout()`) ne se justifie que si une décision dépend de la hauteur du texte avant affichage : habillage autour d'une forme, virtualisation de liste, composition sur canevas. Limite déclarée : sous-ensemble de CSS, `system-ui` peu fiable sur macOS.

**Couleur (S3-11 OKLCH, LCH chez Linear).** Variable : *a-t-on besoin que des pas égaux paraissent égaux ?* Stripe (Y8) et Linear (X5) ont quitté HSL pour un espace perceptuellement uniforme (CIELAB, LCH) afin de garantir le contraste entre niveaux et de générer des thèmes depuis peu de variables. OKLCH répond au même besoin et s'écrit directement en CSS. Sur une retouche, on ne change pas d'espace : on réutilise les tokens.

## Les douze principes, relus pour l'interface

Origine : Frank Thomas et Ollie Johnston, *The Illusion of Life* (1981). Lasseter (J1, SIGGRAPH 1987) en reprend onze pour la 3D : squash and stretch, timing, anticipation, staging, follow through and overlapping action, straight ahead action and pose-to-pose action, slow in and out, arcs, exaggeration, secondary action, appeal. *Solid drawing* n'y figure pas. Chang et Ungar (Y6, UIST 1993) les regroupent pour l'interface en trois : *solidity*, *exaggeration*, *reinforcement*.

| Principe | En interface | Limite |
|---|---|---|
| Staging | un seul mouvement à la fois attire l'œil vers ce qui change | deux animations simultanées se neutralisent |
| Slow in / slow out | toute entrée, tout déplacement | pas pendant un geste tenu |
| Anticipation | léger contre-mouvement avant une action importante et rare | retarde une action fréquente |
| Follow-through | l'élément se pose, ne s'arrête pas net | vibration et rebond fatiguent à la répétition |
| Arcs | trajectoire courbe pour un objet qui traverse l'écran | inutile sur 20 px |
| Secondary action | un détail qui confirme (coche qui se dessine) | jamais en concurrence avec l'action principale |
| Timing | plus l'objet est grand et va loin, plus il prend de temps | une seule durée pour tout paraît mécanique |
| Squash and stretch, exaggeration | retour tactile d'un contrôle | outils denses |
| Pose-to-pose | dessiner début, chevauchement et fin avant d'interpoler | — |
| Solid drawing, appeal | qualité d'ensemble ; pas de règle directe | — |

## Quand le mouvement fréquent aide

Le conseil « n'anime pas ce qui est fréquent » a ses contre-exemples. Variable : *le mouvement porte-t-il une information que l'état final ne donne pas ?*

- **Changement de représentation.** Heer et Robertson (Y7) : entre deux graphiques statistiques, les transitions animées améliorent significativement la perception par rapport à un changement immédiat, y compris en les découpant par étapes. L'œil suit quel point devient quoi.
- **Origine spatiale.** Chang et Ungar (Y6) : même quand on sait qu'un clic ouvre une fenêtre, le changement brusque « may still require a moment of assessment ». Freiberg (X4) : une application qui glisse depuis la droite dit où elle se trouve.
- **Manipulation directe.** Défilement, glisser, pincer : le mouvement *est* la réponse (X3).

Limite commune : dans ces trois cas le mouvement est court, lié à l'objet manipulé, et peut être interrompu. Heer et Robertson notent aussi qu'une animation trop lente dégrade le résultat.

## Défilement piloté et scènes

**Décide d'abord si le défilement doit être touché.** Mesuré sur une même page (essai du 15 novembre 2026, Chromium piloté) :

| | Natif | Lenis, réglages par défaut | Lenis, mouvement réduit |
|---|---|---|---|
| Un cran de 300 px : position à 150 ms | 300 | 165 | 300 |
| à 300 ms / 600 ms / 1 s | 300 | 245 / 291 / 299 | 300 |
| Après la dernière impulsion d'un geste continu | s'arrête | parcourt encore environ 240 px en 1,5 s | s'arrête presque aussitôt |
| Inversion en plein mouvement, 100 ms après | position déjà renversée | encore 250 px au-delà | renversée |
| Espace, flèche, Tab | 700 px, 40 px, saut au focus | identique | identique |

Lecture : le lissage ajoute environ une demi-seconde entre le geste et l'arrivée, et la page continue après que l'on a lâché. C'est le prix d'une chorégraphie synchronisée. Il ne se justifie que si quelque chose est effectivement synchronisé au défilement. Le clavier n'est pas lissé. Limites déclarées par Lenis (N1) : pas de `scroll-snap` CSS natif, arrêt du lissage au-dessus des iframes, plafond d'images par seconde sur Safari.

**Chorégraphie d'un passage de scène.** Dessine trois états avant de coder, puis associe leur progression au défilement :

```
progression   0 ──────────── 0,35 ──────────── 0,65 ──────────── 1
scène A       entière        se retire         un bord seulement  sortie
scène B       absente        un bord lisible   centrée            entière
texte de A    lisible        retiré tôt        —                  —
action        celle de A     aucune ou B       celle de B         celle de B
```

Règles tirées de l'observation de la référence A1 (voir [compositions.md](compositions.md)) :
- retire le texte de la scène sortante tôt : un texte à moitié sorti n'est plus lisible et masque la suivante ;
- fais entrer la scène suivante par un bord **déjà lisible** (son titre, sa couleur dominante), pour que l'arrêt à mi-parcours montre deux choses identifiables ;
- pilote par la position, sans aimantation forcée : l'arrêt tient, le retour redonne la même image.

Avec GSAP ScrollTrigger (N2) : `scrub: true` lie la progression au défilement, un nombre ajoute un rattrapage en secondes ; anime les enfants de l'élément épinglé, pas l'élément épinglé lui-même. Si Lenis est retenu : `lenis.on('scroll', ScrollTrigger.update)`, `lenis.raf` dans `gsap.ticker`, `gsap.ticker.lagSmoothing(0)`.

**Scène qui vit à l'arrêt.** Un mouvement d'ambiance (grain, balayage, lumière qui suit le pointeur) donne l'impression d'une scène vivante sans geste. Trois vérifications : le titre reste lisible au moment où le fond est le plus contrasté ; l'animation s'arrête quand l'onglet est masqué ; une composition fixe remplace l'ambiance en mouvement réduit.

## Techniques : cas convaincant, alternative simple, essai du coût

| Technique | Cas convaincant | Alternative simple | Essai révélant le coût |
|---|---|---|---|
| **Shader** (dithering, relief, gradient animé) | la matière du sujet est une image ou une lumière : portrait rééclairé d'un créateur de sites 3D, pochette qui réagit au son | image fixe traitée à l'avance (tramage calculé une fois), dégradé CSS | mobile milieu de gamme : images par seconde et chauffe après 30 s ; mouvement réduit : reste-t-il une image fixe ? ; clavier : le contenu du canevas existe-t-il en HTML ? |
| **Canevas infini** | le contenu est spatial : carte, planche de recherche, archive géographique | grille ou liste avec filtres ; carte statique avec liens | clavier : peut-on atteindre chaque élément sans glisser ? ; mobile : conflit entre déplacement du canevas et défilement de la page ; perdu : y a-t-il un retour au départ et une liste équivalente ? |
| **Verre réfractant** (liquid glass) | une surface de contrôle flotte au-dessus d'un contenu qui défile et doit laisser deviner ce contenu | `backdrop-filter: blur()` avec fond semi-opaque ; ou surface opaque | lisibilité du texte posé sur le verre quand le fond est clair puis sombre ; coût de la capture du fond à chaque image ; préférence de transparence réduite |
| **Transition partagée** | un élément garde son identité d'une vue à l'autre : vignette qui devient l'image du détail | fondu simple, ou pas de transition | interruption : un second clic pendant la transition ; retour arrière ; mouvement réduit ; nom de transition en double dans une liste |

Sur le dithering : ce n'est pas un filtre unique. Tramage ordonné (matrice de Bayer : motif régulier, calculable par pixel, stable), bruit bleu (pas de motif visible), diffusion d'erreur (Floyd–Steinberg, Atkinson : plus organique, séquentielle, instable en mouvement). Dans une scène qui bouge, un tramage ordonné tient mieux qu'une diffusion d'erreur (Y10). Travaille en espace linéaire, sinon les dégradés tramés s'éclaircissent trop vite.

Les micro-interactions font partie du comportement de l'interface : elles se décident avec la fréquence, pas avec l'effet.
