# Moneyhawk — étude d’une table de travail au clavier

Consultation et relecture des preuves : 2026-11-17. Identifiant : `ref-moneyhawk-tables`.

Source : [https://kevinlynagh.com/moneyhawk/archive/blog/designing-interactive-tables-keyboard-navigation-and-selection.html](https://kevinlynagh.com/moneyhawk/archive/blog/designing-interactive-tables-keyboard-navigation-and-selection.html) ; [https://kevinlynagh.com/moneyhawk/](https://kevinlynagh.com/moneyhawk/)

## Observation visuelle

La source conservée est un article de conception, avec des captures de tables et leurs sélections, et non une application ouverte dans le navigateur. La sélection en ligne et la distinction entre mouvement du focus et édition sont montrées dans les illustrations. Le texte d’auteur explique des entrées de données fréquentes au clavier. Le site personnel du créateur confirme que l’application Electron n’est plus poursuivie comme activité et renvoie vers ses archives.

## Décision transférable

Dans un registre quotidien, décider d’abord quelle ligne reçoit le focus, quelles touches déplacent ce focus, et quelle action fait entrer en édition. Tester ce flux avant les effets de surface.

## Limites

Aucune session réelle de Moneyhawk n’a été exécutée. Les captures de l’article et l’explication d’auteur constituent une étude documentaire ; le second outil effectivement manipulé ici est Excalidraw. L’article lui-même déborde à 505 px pour une largeur demandée de 390.

## Mesures du protocole

Les captures de la planche ont été ouvertes pour cette fiche. Le tableau rapporte des relevés automatiques ; un compteur nul ne mesure pas les boucles WebGL ou le son. Les arrêts de reprise durent 2,5 s ; les anciens arrêts A1 de 12 s restent distincts. Le clavier générique consiste en huit Tab au bureau, sans prétention de parcours métier complet.

| Largeur demandée | Préférence | HTTP | États consignés | Dépassement vs largeur demandée | Animations CSS/WAAPI initiales | Position à l’arrêt |
|---|---|---|---|---|---|---|
| 1440 | normal | 200 | 9 | 0 | 0 | 3701 → 3701 (2.5 s) |
| 390 | normal | 200 | 2 | 115 | 0 | non mesuré |
| 1440 | reduce | 200 | 2 | 0 | 0 | non mesuré |
| 390 | reduce | 200 | 2 | 115 | 0 | non mesuré |

## État de la source primaire

Le [bilan du créateur](https://kevinlynagh.com/moneyhawk/) explique l’état de l’application et renvoie vers la landing archivée. La consultation de cette page ne remplace pas l’exécution de l’application Electron.

## Preuves (restées dans l'atelier, non livrées)

- `atelier:enquete/etudes/moneyhawk/reprise/mesures.json`
- `atelier:enquete/etudes/moneyhawk/reprise/planche.jpg`
