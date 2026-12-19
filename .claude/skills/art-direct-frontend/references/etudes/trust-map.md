# Salesforce AI Trust Map — entrée et modes de déplacement

Consultation et relecture des preuves : 2026-11-17. Identifiant : `ref-trust-map`.

Source : [https://www.trust-map.com/](https://www.trust-map.com/)

## Observation visuelle

Le titre sur une fusée bleue ouvre un tutoriel séparé de la carte. L’étude ancienne était restée dans le consentement. Pendant la reprise à 390 px et en reduce, le refus puis le passage du tutoriel rendent accessible un bouton d’entrée. Dans la carte, un premier hotspot, cinq zones et Mission Control donnent des repères. Le bouton de déplacement libre puis un glisser déplacent effectivement la carte ; le mode pan reste indiqué en bas. Huit Tab parcourent notamment les boutons des zones puis les commandes générales.

## Décision transférable

Une scène spatiale gagne à offrir un parcours guidé et une exploration libre, avec une entrée explicite, un repère de position et une commande de retour. Examiner l’onboarding et la carte comme deux interfaces différentes.

## Limites

La carte et le pan ont été exécutés en émulation mobile avec une souris ; ce n’est pas un glisser de doigt physique. Le déplacement peut faire sortir le texte du premier hotspot par le bord droit. Huit Tab et une flèche droite ne certifient pas un parcours clavier complet des hotspots. Le son de fond démarre après un geste même en mouvement réduit ; cette préférence ne règle pas le son.

## Mesures du protocole

Les captures de la planche ont été ouvertes pour cette fiche. Le tableau rapporte des relevés automatiques ; un compteur nul ne mesure pas les boucles WebGL ou le son. Les arrêts de reprise durent 2,5 s ; les anciens arrêts A1 de 12 s restent distincts. Le clavier générique consiste en huit Tab au bureau, sans prétention de parcours métier complet.

| Largeur demandée | Préférence | HTTP | États consignés | Dépassement vs largeur demandée | Animations CSS/WAAPI initiales | Position à l’arrêt |
|---|---|---|---|---|---|---|
| 1440 | normal | 200 | 9 | 0 | 19 | 430 → 430 (2.5 s) |
| 390 | normal | — | 0 | — | — | non mesuré |

Limites techniques consignées :
- page.goto: Target page, context or browser has been closed Call log: [2m  - navigating to "https://www.trust-map.com/", waiting until "domcontentloaded"[22m 

## Preuves (restées dans l'atelier, non livrées)

- `atelier:enquete/etudes/trust-map/01-repos.jpg`
- `atelier:enquete/captures/a3/d1024-pan.jpg`
- `atelier:enquete/etudes/trust-map/reprise/complements-mobile-reduit.json`
- `atelier:enquete/etudes/trust-map/reprise/complement-mobile-reduit-apres-refus-tutoriel.jpg`
- `atelier:enquete/etudes/trust-map/reprise/complement-mobile-reduit-apres-geste.jpg`
- `atelier:enquete/etudes/trust-map/reprise/complement-mobile-reduit-carte-entree.jpg`
- `atelier:enquete/etudes/trust-map/reprise/complement-mobile-reduit-pan.jpg`
- `atelier:enquete/etudes/trust-map/reprise/complement-mobile-reduit-clavier.jpg`
- `atelier:enquete/etudes/trust-map/reprise/mesures.json`
