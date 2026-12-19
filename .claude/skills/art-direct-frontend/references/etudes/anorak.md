# Anorak — un roster composé en phrase

Consultation et relecture des preuves : 2026-11-17. Identifiant : `ref-anorak-film`.

Source : [https://anorakfilm.com/](https://anorakfilm.com/)

## Observation visuelle

Le premier écran est un paragraphe immense de noms et de fragments de phrases, sur un gris clair et sous une navigation fine. Les noms ont davantage de poids que les fragments. Après passage du pointeur une vignette vidéo s’ajoute près d’un nom ; le texte reste le support principal. Au mobile la largeur réduit le nombre de noms par ligne et quatre destinations se disposent au pied en deux colonnes.

## Décision transférable

Traiter une liste de personnes comme un texte édité et navigable quand leurs noms sont le contenu. L’aperçu enrichit le nom sans remplacer sa lisibilité et doit aussi être accessible par une action explicite.

## Limites

Une phrase de faux contenu ne recrée pas ce principe : il faut un roster réel. Le batch voit les aperçus au pointeur et l’ordre Tab, sans vérifier qu’un utilisateur tactile retrouve exactement chaque aperçu.

## Mesures du protocole

Les captures de la planche ont été ouvertes pour cette fiche. Le tableau rapporte des relevés automatiques ; un compteur nul ne mesure pas les boucles WebGL ou le son. Les arrêts de reprise durent 2,5 s ; les anciens arrêts A1 de 12 s restent distincts. Le clavier générique consiste en huit Tab au bureau, sans prétention de parcours métier complet.

| Largeur demandée | Préférence | HTTP | États consignés | Dépassement vs largeur demandée | Animations CSS/WAAPI initiales | Position à l’arrêt |
|---|---|---|---|---|---|---|
| 1440 | normal | 200 | 9 | 0 | 0 | 751 → 751 (2.5 s) |
| 390 | normal | 200 | 2 | 0 | 0 | non mesuré |
| 1440 | reduce | 200 | 2 | 0 | 0 | non mesuré |
| 390 | reduce | 200 | 2 | 0 | 0 | non mesuré |

## Preuves (restées dans l'atelier, non livrées)

- `atelier:enquete/etudes/anorak/reprise/mesures.json`
- `atelier:enquete/etudes/anorak/reprise/planche.jpg`
