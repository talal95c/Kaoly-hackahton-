---
name: art-direct-frontend
description: À utiliser dès qu'une demande porte sur l'apparence ou la sensation d'une interface web, même pour un avis ou une retouche CSS d'une ligne - concevoir ou refondre une landing page, un portfolio, un écran d'application ou un dashboard ; dire pourquoi un écran ou un tableau de bord paraît générique ; donner une identité ; régler typographie, couleur, composition, mouvement, défilement ou micro-interactions ; corriger ou expliquer un débordement sur mobile, un formulaire ou un composant qui casse à petite largeur, sans changer son style. Il lit le brief, le contenu et la stack, choisit une direction proportionnée (écran d'entrée, outil quotidien ou retouche), enquête sur le sujet, puise au besoin dans une base de procédés, implémente, puis critique en navigateur à 390 et 1440 px, au clavier et en mouvement réduit. Termes déclencheurs - direction artistique, art direction, UI, design, hero, landing, typographie, hiérarchie, motion, scroll, redesign, responsive, débordement, overflow, critique visuelle.
---

# Direction artistique front

Un écran se reconnaît à trois choses : sa structure, son comportement et ce qu'il fait de son contenu. Couleur, police et effets viennent après et ne suffisent pas. Ce skill sert à décider ces trois choses à partir du sujet, puis à vérifier le résultat là où il sera vu : dans un navigateur.

## Parcours

Suis ces temps dans l'ordre. Le troisième décide de presque tout le reste.

1. **Lire.** Le brief, le contenu réel fourni, la stack (framework, design system, tokens, composants). Note quatre lignes avant de dessiner :
   - la promesse (ce que la personne obtient) ;
   - le premier geste (ce qu'elle touche ou tape en arrivant) ;
   - la fréquence (une visite, ou chaque jour pendant des heures) ;
   - la contrainte la plus dure (appareil, clavier, contenu long, identité existante).
2. **Choisir le régime** (tableau ci-dessous). En retouche, passer directement à « Retouche ».
3. **Enquêter sur le sujet**, avant toute consultation de la base : « Enquêter sur le sujet » ci-dessous. On en sort avec une matière, une observation sourcée et une décision.
4. **Décider la direction** à partir de l'enquête. La base peut ensuite l'enrichir, la vérifier ou fournir de quoi l'exécuter.
5. **Implémenter** avec le contenu véritable et ses états (vide, chargement, erreur, valeurs longues), dans les formes de la stack existante.
6. **Critiquer en navigateur**, corriger, critiquer de nouveau : `node ${CLAUDE_SKILL_DIR}/scripts/critique.mjs <dossier>`, lancé depuis la racine du projet (ajoute `--parcours 8` dès que la page défile en scènes ; `--etats`, `--touches`, `--audio` selon l'écran ; `--comparer <autre>/rapport.json` pour voir si plusieurs écrans convergent). Méthode : [references/critique-navigateur.md](references/critique-navigateur.md).

## Trois régimes

Ils appellent des décisions opposées. Un écran appartient à un seul ; une application peut en contenir plusieurs.

| | Écran d'entrée | Outil quotidien | Retouche |
|---|---|---|---|
| Situation | première visite, on vient voir ou choisir | même personne, chaque jour, tâche connue | écran existant, demande précise |
| Ce qui prime | donner à éprouver le sujet | vitesse, lisibilité, absence de surprise | identité existante et périmètre demandé |
| Premier écran | une scène : le sujet en action | le travail en cours, dense, prêt au clavier | inchangé hors de la zone demandée |
| Mouvement | peut porter le sens, à condition de tenir à l'arrêt | presque aucun sur les actions fréquentes | celui du projet, pas un nouveau |
| Originalité | composition, contenu, geste | fonctionnement (raccourcis, états, alignements) | aucune : la correction doit passer inaperçue |
| Échec typique | héros + trois cartes + CTA, quel que soit le sujet | landing page déguisée en outil | refonte adjacente non demandée |

Indice de régime quand le brief ne le dit pas : demande combien de fois par semaine la même personne verra l'écran. Au-delà de quelques fois, traite-le en outil quotidien.

Cas mixte : un écran visité rarement dont le travail est de chercher (catalogue, archive) a la structure d'un écran d'entrée et le comportement d'un outil.

Ce qu'il faut lire selon le régime :

- **Écran d'entrée** : tout le parcours, [compositions.md](references/compositions.md) en entier, [mouvement-et-interaction.md](references/mouvement-et-interaction.md) si quelque chose bouge.
- **Outil quotidien** : dans compositions.md, seulement « Un service utilisé chaque jour », « Une interface sobre… » et « La typographie… sur un écran de facturation » ; les fiches F6, F7 et F9 de [decouvertes.md](references/decouvertes.md). Le premier écran d'un outil est le travail du jour : si un volet est vide à l'arrivée, remplis-le de ce qui demande une action aujourd'hui, calculé depuis les données.
- **Retouche** : la section « Retouche » ci-dessous et la fiche F8.

## Enquêter sur le sujet

Pour chaque brief inédit, avant d'ouvrir la base. Six étapes, courtes :

1. **Nommer la matière du sujet** en posant ces questions au métier, même s'il t'est inconnu :
   - unités de mesure (grammes, degrés de cuisson, jours de délai) ;
   - instruments (balance, tampon, réfractomètre) ;
   - documents de travail (relevé, fiche de collectage, registre, bon de commande) ;
   - gestes (peser, coter, signer, chercher par lieu) ;
   - défauts et accidents (coulure, retard, rejet, rupture) ;
   - rythme et saison (vendange, horaires, clôture du mois) ;
   - lieux (atelier, cave, guichet, quai) ;
   - vocabulaire (les mots du métier que le public ignore).
   Une archive sonore : la cote, la bande, la fiche de collectage, le nom du village. Une facture : le numéro, la colonne de montants, le tampon « payé ».
2. **Formuler deux ou trois recherches hors du web design** : le document de métier, l'objet, l'outil d'époque.
3. **Ouvrir une source primaire** et en tirer une observation vérifiable. (Exemple vérifié : sur les archives sonores du CNRS–Musée de l'Homme, chaque ensemble a un code, et le lieu n'est accessible que par une entrée géographique séparée ; d'où, pour un fonds classé par village, le village comme entrée de premier rang et la cote comme identifiant affiché.)
4. **La traduire en une seule décision** de composition ou de comportement.
5. **Comparer le rendu avec et sans** cette décision, en capture.
6. **L'abandonner** si elle n'apporte rien ; **la créditer** dans le compte rendu si elle reste.

Si les recherches ne donnent rien de sourcé, dis-le et retire le crédit : une décision sans source reste possible, elle se présente alors comme un choix.

Sans réseau : utilise les références locales du projet, le contenu du brief lui-même (ses colonnes et ses mots sont déjà une matière), ou pose une question au commanditaire sur les objets du métier. Ne remplace pas une référence manquante par un style.

Une référence d'inspiration n'est pas un asset : regarder une affiche est libre ; reprendre une image, un modèle, une police ou un son demande licence et crédit.

## Direction : la déduire du sujet

Une direction tirée d'un jeu d'options se reconnaît à ceci : on peut changer le nom de la marque sans rien changer d'autre. Une direction déduite du sujet casse quand on la déplace :

> **Test de perte.** Remplace le contenu par celui d'une autre marque du même secteur. Qu'est-ce qui ne fonctionne plus ? Si rien ne casse, la direction ne vient pas du sujet.

Pour y arriver :

1. Écris **deux directions** qui diffèrent par la structure, le comportement et l'usage du contenu, pas par la palette. Pour chacune : un croquis textuel, un exemple de contenu véritable placé dedans, et ce que l'on perdrait en l'appliquant ailleurs.
2. Garde celle qui sert le premier geste et la fréquence relevés à l'étape 1.
3. Sur un outil quotidien, la direction porte sur le fonctionnement : ce qui est visible sans clic, ce qui se fait d'une touche, ce qui reste aligné.

Exemples travaillés, croquis et exercices : [references/compositions.md](references/compositions.md).

## Puiser dans la base (facultatif)

La base est une réserve où l'on peut puiser, pas un passage obligé : transformations, styles, procédés, comportements, techniques, palettes, typographies, références de sites et d'édition, recettes. Elle sert après l'enquête, à trois choses : enrichir une direction déjà déduite du sujet, la vérifier (contre-indications, déjà vu), l'exécuter (recettes, comportements avec leur repli).

Pourquoi après : dans la quatrième série d'essais, les sessions parties de la base y ont passé leur temps, ont emprunté la direction d'un autre sujet et sont retombées sur un fond et un accent déjà produits ; la session sans base a ouvert des sources de métier et en a tiré un geste propre au sujet. **Budget indicatif : une dizaine de commandes de base par projet.**

Chaque `scripts/…` de ce skill se lance depuis le projet, préfixé du dossier du skill : `node ${CLAUDE_SKILL_DIR}/scripts/base.mjs …`.

```bash
node scripts/base.mjs --brief "<texte du brief>"                  # questions, transformations, pistes, déjà vu
node scripts/base.mjs --contre mat-sante                          # ce qu'il faut éviter pour ce sujet
node scripts/base.mjs --matiere "archive sonore" --regime entree   # ce qui sert ce sujet
node scripts/base.mjs --cherche "couverture typographie"           # recherche libre ; --liste recette pour les démos
node scripts/base.mjs --id cpt-scrub-de-scene --contraintes mobile,clavier,reduit
```

`--brief` ne propose pas de direction à appliquer. Il sort, dans l'ordre :
- les **questions de matière**, avec les exemples connus du métier (ou les questions seules pour un sujet absent de la base) : ce que l'enquête doit avoir couvert ;
- des **transformations**, procédés abstraits qui changent une matière en décision d'écran (« le document de travail devient la grille »), chacune avec son test et ses références ;
- des **pistes à puiser**, facultatives, avec leur sujet d'origine : une piste empruntée à un autre sujet ne s'emploie que si l'enquête lui trouve une raison dans celui-ci ;
- le **déjà vu** : fonds, accents, polices, ossatures et premiers gestes des écrans déjà produits, tirés du registre des rendus. Ne les reprends pas sans raison tirée du sujet.

Usage :
1. Ouvre une référence avant de t'appuyer sur elle (son lien, ou `node scripts/etude.mjs <url>`). Une fiche lue ne remplace pas l'écran regardé.
2. Une entrée est un point de départ : vérifie `casse_si_deplace`, puis le test de perte et « procédé ou tic ». Les contre-exemples servent à critiquer.
3. Les recettes (`recettes/<nom>/index.html`) sont minimales, avec repli en mouvement réduit et parcours clavier : copie-les, puis adapte-les au sujet.
4. Cite les identifiants utilisés et ce que tu as réellement ouvert. Pour enrichir la base : [base/schema.md](base/schema.md), puis `node scripts/valider-base.mjs`.

Scripts navigateur : Playwright (« Mise en place » dans [critique-navigateur.md](references/critique-navigateur.md)). `etude.mjs` produit une fiche à compléter, pas une observation.

## Procédé ou tic

Les mêmes procédés (italique dans un titre, eyebrow en capitales, numérotation 01/02/03, fond crème, mono pour les étiquettes, point qui pulse) sont tantôt une signature, tantôt un rendu par défaut. Ce qui les sépare est le **lien au contenu**, tenu par un système. Trois questions :

1. **Que désigne-t-il ?** La numérotation numérote-t-elle une séquence réelle ? Le point indique-t-il un état réellement en direct ? L'italique marque-t-il toujours la même chose ? Une palette se justifie de même, par ce qu'elle désigne dans le sujet (un matériau, un document, une lumière).
2. **Est-il tenu partout ?** Une règle appliquée à chaque occurrence est un système ; une seule occurrence décorative est un tic.
3. **Que perd-on en le retirant ?** Si la réponse est « rien », retire-le.

Ne supprime donc pas un procédé parce qu'il figure sur une liste, et n'en ajoute pas parce qu'il est à la mode. Dans une retouche, les procédés du projet sont son identité, y compris un fond crème.

## Mouvement et défilement

- **La fréquence décide.** Une action faite cent fois par jour, surtout au clavier, ne s'anime pas. Une transition rare peut prendre son temps si elle explique d'où vient ce qui apparaît.
- **Toute transition doit tenir à l'arrêt.** À mi-parcours, immobile, puis en sens inverse, la personne doit pouvoir répondre : où suis-je, qu'est-ce que je regarde, que puis-je faire ?
- **Si le brief appelle des scènes vivantes**, elles vivent sans geste, le texte reste lisible et une composition fixe existe en mouvement réduit.
- **Le défilement appartient à la personne.** Ne le détourne que si le geste fait entrer dans l'action propre au sujet, et garde clavier, retour arrière et arrêt.

Valeurs et techniques : [references/mouvement-et-interaction.md](references/mouvement-et-interaction.md).

## Retouche : ce que l'on ne touche pas

En retouche, saute l'enquête, les deux directions, la base et le test de perte : il n'y a pas de direction à choisir. Le parcours devient :

1. **Garde l'origine.** Sans dépôt versionné, copie les fichiers avant de modifier : sans cela le diff final est impossible.
2. Relève l'identité avant d'écrire : tokens, polices, rayons, ton des messages, classes existantes.
3. Délimite : les éléments nommés dans la demande, plus ce qui est strictement nécessaire pour que la correction fonctionne.
4. Réutilise les formes du projet (même classe d'erreur, même couleur, même formulation).
5. Ce que tu remarques à côté (contraste, focus, cible trop petite) se **signale** dans le compte rendu, classé par gravité, sans être modifié. Exception : un défaut qui empêche la correction demandée de fonctionner, à corriger en le disant.
6. Vérifie par le diff : aucune police, aucune couleur, aucun composant voisin modifié.

Si la correction ajoute à un élément (attribut d'accessibilité, comportement) ce que ses voisins identiques n'ont pas, ne l'étends pas : signale l'écart. Mesure avant et après sur la zone touchée, aux largeurs concernées, avec les états et le clavier. Si une correction propre exige d'élargir (navigation, token global), propose-le au lieu de le faire.

## Critique en navigateur

Un écran n'est pas terminé tant qu'il n'a pas été regardé. Passes minimales, détaillées dans [references/critique-navigateur.md](references/critique-navigateur.md) :

- silhouette en miniature, hiérarchie en niveaux de gris ;
- retours de ligne des titres, cohérence des espacements ;
- médias réels et états de données (vide, chargement, erreur, valeurs longues) ;
- petite et grande largeur (par exemple 390 et 1440 px) ;
- parcours clavier complet, focus visible ;
- mouvement réduit ;
- chaque transition à mi-parcours, à l'arrêt et en sens inverse (s'il n'y en a aucune, dis-le : c'est une décision).

Sur un outil quotidien, les passes 1 et 2 se font sur l'écran chargé de vraies données ; les états et le clavier priment sur les autres.

Chaque critique inscrit le rendu (fond, accent, polices, ossature du premier écran, premier geste) dans le registre des rendus (`~/.config/art-direct-frontend/`, commun à tous les projets), que `--brief` et l'avis de convergence relisent ; `--sans-registre` pour une page qui n'est pas un livrable. Relie chaque symptôme à une cause plausible et à une modification testable, puis refais la capture.

## Compte rendu

Termine par un compte rendu qui distingue :

- la direction retenue, la référence qui l'a fondée et son crédit ;
- le contenu que tu as inventé pour faire fonctionner l'écran, séparé du contenu fourni ; un média de substitution visible par le public se signale aussi sur la page ;
- ce qui a été **exécuté en navigateur** (largeurs, clavier, mouvement réduit), ce qui a été **examiné sur le code seulement**, ce qui **n'a pas pu être fait** ;
- pour une retouche : la liste des défauts voisins signalés et non corrigés.

## Références

| Fichier | Quand le lire |
|---|---|
| [references/compositions.md](references/compositions.md) | avant de composer un écran d'entrée, ou quand une composition avec image doit passer sur mobile |
| [references/critique-navigateur.md](references/critique-navigateur.md) | avant toute critique, et quand un écran paraît faible sans cause évidente |
| [references/mouvement-et-interaction.md](references/mouvement-et-interaction.md) | avant d'ajouter une animation, un défilement piloté ou un effet |
| [references/decouvertes.md](references/decouvertes.md) | pour une décision contestée (durée, rebond, couleur, cible tactile, périmètre) |
| [references/etudes-de-sites.md](references/etudes-de-sites.md) | pour comparer des observations visuelles et leurs limites |
| [base/schema.md](base/schema.md) | pour lire ou enrichir la base |
| [references/index-corpus.md](references/index-corpus.md) | pour retrouver une source, sa licence ou son statut de consultation |
