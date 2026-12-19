# Compositions

Exemples de lecture et de construction d'écrans : une grille pour décomposer une composition, l'étude de la référence de goût, deux compositions fixes transposées sur mobile, et des exercices originaux. Les identifiants renvoient à [index-corpus.md](index-corpus.md). Chaque observation dit comment elle a été obtenue.

## Sommaire

- Grille de lecture
- Le critère de goût : entrer dans des scènes vivantes
- Étude : le portfolio de référence (A1)
- Trois objets : une couverture, un service quotidien, un site culturel
- Deux compositions fixes : paysage à silhouette, escalier vers la crête
- Exercice exécuté : l'escalier sur mobile avec un titre doublé
- Fabriquer une image-scène sans photo
- Exercices : un autre métier, une immersion
- Deux directions pour un même brief
- Une interface sobre dont l'originalité tient au fonctionnement
- La typographie qui porte l'idée, sur un écran de facturation

## Grille de lecture

Pour décomposer un écran, ou vérifier le sien, sept lignes :

| Ligne | Question |
|---|---|
| Ordre de lecture | que voit-on en premier, en deuxième, en troisième ? |
| Échelle dominante | quel élément est sans conteste le plus grand ? |
| Proportion image / texte | quelle part du cadre pour chacun ? |
| Vide | où est-il, et que désigne-t-il ? |
| Navigation | où est-elle, combien pèse-t-elle ? |
| Point d'entrée | quel est le premier geste proposé ? |
| Mobile | que devient chacune des lignes ci-dessus à 390 px ? |

La promesse du produit doit se lire dans au moins une de ces lignes. Si elle n'est que dans le texte du titre, la composition ne la porte pas.

## Le critère de goût

Le commanditaire décrit ce qui lui plaît ainsi : « l'impression de rentrer dans différentes scènes vivantes ». Trois exigences distinctes :

1. **Entrer** : le geste fait avancer dans quelque chose, il ne fait pas défiler une page.
2. **Plusieurs scènes distinctes** : chacune a sa couleur, sa matière, son contenu ; on sait quand on a changé.
3. **Vivantes à l'arrêt** : sans toucher à rien, quelque chose continue.

Ce critère vaut pour le régime « écran d'entrée ». Il ne s'applique pas à un outil quotidien.

## Étude : le portfolio de référence (A1)

*Méthode.* Chromium piloté, sans carte graphique, le 15 novembre 2026. Le rendu 3D y tourne à moins d'une image par seconde : les états ci-dessous ont été capturés à position de défilement fixée (1024 × 640 et 1440 × 900). La fluidité, la sensation du geste et le son n'ont pas été observés.

### Premières secondes au repos

- Un écran noir avec « LOADING » en caractères à points et une barre de progression. Sa durée ici (plusieurs dizaines de secondes) dépend du rendu logiciel et ne dit rien d'une vraie machine.
- Puis l'écran s'allume par étapes : le nom à gauche, la phrase de positionnement à droite, sur la même ligne horizontale au milieu du cadre ; menu et « let's talk » en haut à droite ; lignes de parasites.
- Le portrait apparaît ensuite au centre : une tête en relief faite de petits blocs, éclairée de côté, devant une grille filaire bombée comme un tube cathodique.

### Les trois questions

**Qu'apprend-on sur l'auteur avant de lire une liste de compétences ?** Il n'y a pas de liste. On apprend par l'écran lui-même qu'il sait faire de la 3D en temps réel, traiter une image comme une matière, et tenir une typographie. Les projets sont ensuite montrés comme des écrans en fonctionnement, chacun dans sa propre couleur.

**Quel est le rôle du portrait, et quelle hiérarchie entre image et texte ?** Le portrait est la démonstration, pas une illustration. Il occupe le centre et presque toute la hauteur ; le texte est petit et repoussé aux deux bords. L'image domine, le texte légende. La tête change d'orientation entre deux captures prises sans geste, et une bande de parasites traverse l'image : la scène vit à l'arrêt.

**Quel premier geste le site invite-t-il à faire ?** Aucune consigne écrite n'est visible. La tête ne regarde pas dans la même direction avant et après un déplacement du pointeur vers la droite, ce qui laisse penser qu'elle le suit (non isolé de l'animation au repos). Le premier geste utile est le défilement.

### Le passage du portrait au premier projet

États capturés à position fixée (hauteur de fenêtre 640 px ; le parcours complet fait environ dix-huit hauteurs de fenêtre) :

```
position 0          position 188            position 376           position 564–752
┌──────────────┐    ┌──────────────┐        ┌──────────────┐       ┌──────────────┐
│ nom  ▓▓▓  txt│    │ ▓▓▓▓▓▓▓▓▓▓▓▓ │ noir   │  ▓▓▓▓▓▓▓▓    │ noir  │  ▚            │
│      ▓▓▓     │    │ ▓▓ visage ▓▓ │ remonte│              │       │ ┌──────────┐ │
│ écran noir   │    │       ┌─────┐│        │ ┌──────────┐ │       │ │ Trust Map│ │
│ plein cadre  │    │ blanc │bleu ││ entre  │ │ Trust Map│ │ bleu  │ │   bleu   │ │
└──────────────┘    └───────┴─────┴┘        └─┴──────────┴─┘       │ └──────────┘ │
                                                                   └──────────────┘
```

- **À mi-geste, qu'est-ce qui quitte le cadre ?** Le nom et la phrase ont déjà disparu. Le fond noir se révèle être un panneau bombé qui remonte et sort par le haut : ce que l'on prenait pour la page était un écran posé dans un espace blanc. Le fond passe du noir au blanc.
- **Qu'est-ce qui attire déjà le regard dans le projet suivant ?** Un panneau bleu saturé entre par le bas à droite, incliné. C'est la seule couleur vive du cadre et son titre (« Salesforce's AI Trust Map ») est déjà lisible.
- **Que se passe-t-il si le visiteur s'arrête ?** La position tient : relevée chaque seconde pendant douze secondes à trois positions intermédiaires, elle n'a pas bougé. L'image arrêtée reste composée (deux panneaux, l'un qui sort, l'autre qui entre). Aucun texte de description n'apparaît à l'arrêt.
- **En sens inverse ?** Revenir à la même position depuis l'aval redonne le même cadrage : la scène est pilotée par la position, pas jouée dans le temps.

Les projets suivants reprennent le même procédé : l'écran sortant en haut, l'entrant en bas, chacun avec sa dominante (bleu, gris, jaune, noir).

### Ce que l'on fait d'un projet

Le panneau est cliquable (curseur en main). Le clic mène à une page du projet (`/salesforce-ai-trust-map`) dans le même univers : bande horizontale d'écrans du projet, trois colonnes de texte en bas (projet, description, rôle), « close » en haut. La phrase et le rôle n'apparaissent donc qu'après ce clic.

### Limites relevées

À examiner comme faiblesses, pas à imiter :

- **Tab n'atteint pas les projets.** Dix tabulations parcourent le logo, « let's talk », le menu, puis un lien « skip to content », et recommencent. Le focus est visible (texte qui passe en jaune).
- **Le mouvement réduit ne change pas la scène.** Avec la préférence activée, parasites, rotation de la tête et voyage 3D sont toujours là.
- **Images de projet sans texte alternatif** (relevé sur le HTML).
- **Titre et rôle absents de la scène.** À l'arrêt devant un panneau, on ne sait de quel projet il s'agit que si la capture d'écran du site le dit.
- **Attente avant tout contenu** : un chargement sans contenu lisible.

### Ce que devient la scène sur téléphone

Sur un iPhone émulé sans carte graphique, la page d'accueil se recharge puis bascule en 1,4 seconde vers une autre adresse (A2) : portrait photographique rond, nom, promesse en une phrase, deux actions (« Book a meeting », « Send me Email »), puis des projets numérotés en grandes cartes-images. Lors d'un essai précédent avec un autre rendu logiciel, la scène 3D se chargeait au lieu de basculer. Hypothèse : un repli selon la capacité graphique. Le comportement sur un vrai téléphone n'a pas été observé.

Leçon, quelle que soit la cause : **la scène a un repli qui garde l'ordre du contenu** (qui, quoi, comment me joindre, les projets) et tient sans 3D. Prévoir ce repli fait partie de la direction.

### Ce qui est transférable

- L'écran d'entrée *fait* ce que l'auteur vend, avec la matière du sujet.
- Chaque scène a une dominante qui la rend reconnaissable en vignette.
- La scène suivante entre par un bord déjà lisible.
- La numérotation du menu (01 à 06) et celle du processus (01 à 04, de l'appel au lancement) numérotent des suites réelles : voir « Procédé ou tic » dans SKILL.md.
- Les crédits (A6) nomment chaque modèle 3D, son auteur, sa source et les modifications faites : modèle de crédit d'asset.

Technique du portrait : un tutoriel de l'auteur (A4, non lu directement, résumé tiers Y29) décrit le rééclairage d'une image plane à partir d'une carte de profondeur. Le lien avec ce portrait reste une hypothèse.

## Trois objets

### Une couverture dans son contexte : Businessweek (E1, Y2, Y3)

Les couvertures elles-mêmes n'ont pas été vues ; ce qui suit vient des entretiens.

- Décision de composition : « We removed all the cover lines from the cover » (Turley, Y3). Une seule idée occupe la page.
- Ordre : l'idée d'abord, souvent trouvée à deux (« How about planes having sex for the cover? »), la forme ensuite, dans un hebdomadaire monté « in about three days » (Y2, Y3).
- Typographie : un caractère très présent permet de tenir la page les semaines sans idée (E1, voir la fin de ce fichier).
- Contexte : un kiosque, puis une vignette sur un réseau. La couverture est faite pour être lue petite et de loin.

Transférable à l'écran : une idée par premier écran ; test de la vignette. Ce que change la largeur : une couverture a un format fixe, un écran non. La même idée doit tenir en portrait étroit, ce qui oblige à choisir ce qui se rogne.

### Un service utilisé chaque jour : Linear (X5), Moneyhawk (Y4)

- Ordre de lecture : la liste de travail, pas une promesse.
- Échelle dominante : aucune ; la hiérarchie tient aux alignements, que l'équipe de Linear dit être « something that you'll feel after a few minutes of using the app ».
- Point d'entrée : le clavier. Moneyhawk a construit les commandes clavier avant la souris, et distingue le *pointeur* (ligne courante, contour) de la *sélection* (fond coloré).
- Navigation : volontairement laissée hors du périmètre de la refonte chez Linear.

### Un site culturel : Radio Garden (X8, Y1) et Nautilus (E6)

Radio Garden, observé à 1440 et 390 px :
- Premier écran : un aplat bleu, un seul bouton rond, « Press play to start Radio Garden ». La contrainte technique (pas de son sans geste) devient le point d'entrée.
- Derrière : un lieu déjà choisi (la ville détectée), une station déjà prête, les commandes de lecture en bas.
- Mobile, après le toucher : le nom du lieu et l'heure locale, puis le lecteur (station, arrêt, suivante), puis une barre d'onglets (Explore, Favorites, Browse, Search, Settings), tous en bas, sous le pouce. Les cibles font 50 px ou plus.
- En passant à la vue Search, le lecteur reste à la même place et la station continue d'être annoncée au système (titre et lieu transmis par Media Session).
- Non vu : le globe lui-même, absent des captures en rendu logiciel.
- Parti pris déclaré : « The starting point for the design of Radio Garden was that everything could be left out » (Y1).

Nautilus, observé à 1440 et 390 px : une grille de cartes (image, titre en serif centré, signature), sous une fenêtre de consentement qui masque la colonne centrale sur bureau et tout le premier écran sur mobile. La première chose vue est donc le consentement. À retenir comme contre-exemple : le premier écran appartient aussi à ce qui s'y superpose.

## Deux compositions fixes

Ces deux captures documentent des compositions fixes. Leur origine n'est pas confirmée (voir index). Tout mouvement proposé ici est une création originale.

### Paysage à silhouette

```
┌──────────────────────────────────────────────┐
│▓▓▓▓▓▓▓▓▓▓                        ▓▓▓▓▓▓▓▓▓▓▓▓│
│▓▓ roche ▓▓▓     Ship the          ▓▓ roche ▓▓▓│
│▓▓ bleutée ▓   automation,         ▓ bleutée ▓▓│
│▓▓▓▓▓▓▓▓▓     Not the glue code      ▓▓▓▓▓▓▓▓▓▓│
│▓▓▓▓▓▓▓▓      [ action ] [ action ]   ▓▓▓▓▓▓▓▓▓│
│▓▓▓▓▓▓▓            sombre              ▓▓▓▓▓▓▓▓│
│▓▓▓▓▓▓                ▪                 ▓▓▓▓▓▓▓│
│░░░░░░░░░░░ sol rouge ░│░ vers la silhouette ░░│
└──────────────────────────────────────────────┘
```

- Ordre de lecture : titre blanc, boutons, puis le regard descend l'axe central jusqu'à la silhouette.
- La silhouette, minuscule et de dos, donne l'échelle : sans elle, les roches sont un fond ; avec elle, elles sont immenses.
- Un seul axe porte lecture, action et point de fuite. Le vide sombre au centre est la place du texte.

### Escalier vers la crête

```
┌──────────────────────────────────────────────┐
│                                              │
│          Your career needs an agent.         │
│                 [ Sign up ]                  │
│                                              │
│                 ciel bleu                    │
│                                        ╱▔    │
│▁▁▁▁▂▂▂▃▃▃▃▄▄▄▄▄▅▅▅▅▅▅▅▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆▆╱▆▆▆▆▆│
│███████ colline verte ████████████████╱███████│
└──────────────────────────────────────────────┘
```

- Deux tiers de ciel pour le titre et l'action ; un tiers de colline.
- L'escalier pâle est un trajet immédiatement imaginable : monter. Il met en image la promesse du titre (quelqu'un vous fait progresser).
- Rien n'a besoin de bouger pour que la scène raconte.

Vérification du 15 novembre 2026 : le site qui porte ce titre et ce bouton affiche aujourd'hui une autre image (un homme dans une voiture, de nuit, avec une citation en surimpression). La composition à l'escalier n'a donc pas été vue en ligne.

## Exercice exécuté : l'escalier sur mobile avec un titre doublé

Composition originale construite pour l'essai (ciel, colline, escalier dessinés en SVG), puis mesurée en navigateur.

| | Bureau 1440 px, titre court | Mobile 390 px, titre doublé, recadrage centré | Mobile 390 px, titre doublé, recadrage sur le repère |
|---|---|---|---|
| Escalier visible | 100 % | **0 %** | 100 % |
| Lignes du titre | 2 | 5 | 5 |
| Action visible sans défiler | oui | oui | oui |
| Texte sur l'escalier | non | — | non |

Observation : avec le recadrage par défaut (centré), le format portrait rogne les côtés et l'escalier, placé au tiers droit, sort entièrement du cadre. Il reste un titre sur un ciel au-dessus d'une bande verte : une image décorative.

Modification testée : sur format portrait, ancrer le cadrage sur le repère et remonter le bloc de texte. L'escalier revient, sous l'action, et le trajet du regard (titre, bouton, escalier) redevient vertical.

Règles à en tirer :
- **Nomme le repère** qui donne son sens à l'image (silhouette, escalier, objet) et vérifie sa présence à chaque largeur, par une mesure si possible.
- Sur mobile, place le repère **sous** l'action : le pouce et le regard descendent.
- Un titre deux fois plus long prend cinq lignes à 390 px. Réserve-lui le haut, ou réécris-le.
- **Image fixe d'abord.** Une transition au défilement ne se justifie que si elle révèle une information nouvelle : par exemple gravir l'escalier pour découvrir, derrière la crête, ce que l'on obtient. Si elle ne fait que déplacer l'image, garde l'image.

## Fabriquer une image-scène sans photo

Quand le brief demande une scène mais ne fournit aucune photo, l'image se dessine (SVG ou canevas), avec une méthode courte, éprouvée sur des essais de héros illustré :

1. **Choisir le point de vue avant le décor.** Voir le lieu de l'extérieur (le bâtiment, la rue, le paysage) dit « voici l'endroit ». Le voir de l'intérieur (le poste de travail, le comptoir) dit « voici votre place ». Prends celui qui porte la promesse du titre.
2. **Trois ou quatre plans, trois ou quatre valeurs.** Ciel, lointain, plan moyen, premier plan, chacun d'une valeur nettement distincte : la scène doit se lire en niveaux de gris et en vignette de 240 px.
3. **Une lumière, une ombre.** Une teinte de lumière (aube froide, aube tiède) et une teinte d'ombre suffisent. Changer de lumière est un bon moyen de montrer un choix : saison, séjour, heure.
4. **Un repère humain dessiné en silhouette.** Une forme fermée, sans détail, d'au moins 40 px de haut à 390 px. Donne-lui un `id` pour mesurer sa part visible.
5. **Un ou deux objets du métier**, assez grands pour être reconnus : registre ouvert sur le comptoir, outil sur l'établi, enseigne au loin.
6. **Réserver la place du repère.** Sur mobile, le texte et l'action passent au-dessus et la scène en dessous, cadrée sur le repère (calcul du `viewBox`, ou `object-position`). Ne pose pas le titre sur la scène quand il peut doubler de longueur.
7. **Ce qui vit sans geste reste lent et arrêtable** : eau, nuages, vapeur, fumée (au rythme réel s'il est sourcé), avec un bouton pour figer l'image et un arrêt complet en mouvement réduit.
8. **Le dire.** Une légende signale que l'image est un dessin de démonstration, pas une photo du lieu.

Vérification : mesure la part visible du repère, du titre et de l'action à 320, 390 et 1440 px, avec le titre normal puis doublé. Puis regarde la silhouette en gris.

## Exercices

### Un premier écran pour un autre métier

Le portfolio d'un créateur de sites donne à éprouver son savoir-faire avec du mouvement et de la 3D, parce que c'est sa matière. Chaque métier a la sienne.

**Un relieur.** Matière : le cahier, le fil, le dos, le papier qui a un sens.
```
┌──────────────────────────────┐
│ dos d'un livre en cours,     │   Photographie réelle d'un corps d'ouvrage
│ cahiers visibles, 4 nerfs    │   avant couvrure, à l'échelle 1.
│  ║ ║ ║ ║                     │   On fait glisser un curseur : le livre s'ouvre
│  ║ ║ ║ ║  « 14 cahiers × 16 »│   de 0 à 180°, et l'on voit s'il reste à plat.
│ Atelier Brissac — reliure    │   Le premier geste est celui de l'artisan qui
└──────────────────────────────┘   éprouve l'ouverture.
```
Perte si on l'applique à un autre : sans relevés de couture réels (cahiers, nerfs, sens du papier), le geste ne prouve rien.

**Une traductrice.** Matière : deux textes, l'écart entre eux.
```
┌──────────────────────────────┐
│ Elle avait le cafard.        │   Une phrase source, grande. En dessous, trois
│ ──────────────────────────── │   traductions possibles, dont deux barrées
│ She had the cockroach.       │   avec une note de marge qui dit pourquoi.
│ She was sad.                 │   Le premier geste : choisir une autre phrase
│ She was feeling blue.   ✓    │   source dans une courte liste.
│  note : registre, image      │   Pas d'image. La typographie est le produit.
└──────────────────────────────┘
```
Perte : sans exemples véritables et sans notes, il reste une page de texte.

**Un cabinet comptable.** Matière : le calendrier fiscal, la pièce justificative, le chiffre exact.
```
┌──────────────────────────────┐
│ Aujourd'hui, 15 novembre.    │   Le premier écran est l'échéancier réel :
│ Dans 12 jours : TVA d'octobre│   ce qui tombe pour une entreprise comme la
│ Dans 30 jours : acompte IS   │   vôtre. Premier geste : choisir sa forme
│ [ SARL ▾ ]  [ 9 salariés ▾ ] │   (EURL, SARL, association) et son effectif ;
│ Ce que nous déposons pour    │   la liste se recalcule. Chiffres tabulaires,
│ vous : 14 déclarations / an  │   aucun mouvement.
└──────────────────────────────┘
```
Perte : sans échéances exactes, l'écran ment. Ici l'originalité tient à l'exactitude, pas à l'effet.

### Une immersion où le geste fait entrer dans l'action

Brief fictif : le site d'une verrerie d'art qui souffle des pièces à la canne.

- Au repos : une paraison rougeoyante au bout de la canne, qui pulse lentement comme un verre que l'on tourne pour qu'il ne coule pas. Le titre tient en bas, sur fond sombre.
- Le défilement est le souffle. De 0 à 30 %, la bulle gonfle ; de 30 à 60 %, elle s'allonge et sa couleur passe de l'orange au transparent (le verre refroidit) ; de 60 à 100 %, elle se pose et devient la pièce finie, photographiée, avec son nom et son prix.
- À l'arrêt, à n'importe quelle progression, la forme est une étape réelle du soufflage, légendée d'un mot (« cueillage », « soufflage », « recuisson »). On sait où l'on est.
- En sens inverse, le verre redevient paraison.
- Mouvement réduit : quatre photographies fixes légendées, dans l'ordre.
- Clavier : chaque étape est un point d'ancrage atteignable par Tab.

Le geste n'est pas un prétexte à effet : il reproduit l'action du métier, et chaque arrêt apprend quelque chose.

## Deux directions pour un même brief

Brief : la page d'une librairie indépendante qui vend aussi en ligne.

**Direction A, la table des libraires.** Structure : une seule surface, la table du jour, quinze livres posés à plat avec leur bandeau manuscrit. Comportement : on prend un livre (toucher), il se retourne et montre la note du libraire ; le panier est une pile sur le côté. Contenu : les notes réelles, signées du prénom de qui les a écrites.
```
┌────────────────────────────────────┐
│ ▭ ▭ ▭▭  ▭   « lu en une nuit » — M. │
│ ▭▭ ▭  ▭ ▭▭                          │
│  table du mardi 17        pile : 2 │
└────────────────────────────────────┘
```
Perte ailleurs : sans notes manuscrites et sans renouvellement quotidien, la table est une grille de produits.

**Direction B, le catalogue qui répond.** Structure : un champ de question en tête, puis une liste dense sans image. Comportement : on tape « un roman court pour le train », la liste se réduit en direct, classée par les libraires. Contenu : les fiches (titre, auteur, pages, prix) en chiffres tabulaires.
```
┌────────────────────────────────────┐
│ Que cherchez-vous ? [ roman court ]│
│ L'Étranger      Camus   186 p  7,40│
│ Sukkwan Island  Vann    232 p  8,90│
└────────────────────────────────────┘
```
Perte ailleurs : sans classement fait par quelqu'un, c'est un moteur de recherche.

Les deux diffèrent par la structure (surface contre liste), le comportement (prendre contre taper) et l'usage du contenu (notes contre fiches). Aucune ne se définit par une palette.

## Une interface sobre dont l'originalité tient au fonctionnement

- **Linear** : thèmes générés depuis trois variables (couleur de base, accent, contraste) au lieu de quatre-vingt-dix-huit ; essais de résistance (« stress tests ») sur les vraies vues avant de coder (X5).
- **Radio Garden** : la géographie sert de cadran ; il n'y a presque rien d'autre (Y1).
- **Moneyhawk** : le pointeur de ligne et la sélection sont deux choses visibles et distinctes ; chaque champ a sa touche (Y4).

Aucune ne se reconnaîtrait à une capture floue. Toutes se reconnaissent après une minute d'usage. Sur un outil quotidien, c'est là que se place la direction.

## La typographie qui porte l'idée, sur un écran de facturation

Chez Businessweek (E1), Druk a été dessiné pour donner aux couvertures « a big presence on the page without them having to work so hard at coming up with an idea », et les variantes Mono isolent les données pour qu'elles paraissent « untouched by human hands » (citations reprises de la première enquête ; la page n'a pas pu être rouverte).

Deux logiques, à ne pas confondre sur un écran de facturation :

- **La présence** (Druk) sert une couverture vue une fois. Sur un registre consulté deux heures par jour, un titre énorme prend la place des lignes. À écarter, sauf pour un seul chiffre qui résume l'écran (le total dû), et encore.
- **La donnée intacte** (Mono) se transpose directement : les montants en chiffres tabulaires, alignés à droite, dans une graisse et une couleur constantes, sans arrondi ni abréviation, disent « ce chiffre vient du système, personne ne l'a retouché ». Le texte saisi par des personnes (nom du client, note) garde le caractère courant.

La fonction OpenType `tnum` remplace les chiffres à chasse proportionnelle par des chiffres de largeur uniforme (Y24) : en CSS, `font-variant-numeric: tabular-nums`. Un caractère mono n'est nécessaire que si la police du projet n'a pas de chiffres tabulaires. C'est la réponse à « Mono only where needed » (S4-4) : le mono signale une donnée, il ne décore pas une étiquette.
