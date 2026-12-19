# Photos de test : plaques et étiquettes de froid

Images libres (Wikimedia Commons), redimensionnées à 1400 px de large, dans `radar/terrain/photos_test/`. Liste lisible par machine : `photos.json`. Script de vérification : `docs/demo/terrain/verifier_photos.py`.

Limite honnête : Commons ne contient pratiquement aucune plaque de froid commercial avec charge en kg (la recherche Commons était surchargée, exploration par catégories). On a donc 3 étiquettes de compresseurs (R134a), 1 bouteille de R404A (charge 0,75 kg) et 1 cas limite sans fluide. Aucune n'a à la fois fluide, charge et année : pour la démo, la charge reste à confirmer à la main.

| id | légende | attendu (fluide / charge / année) | auteur | licence | source |
|---|---|---|---|---|---|
| compresseur_lg | Compresseur LG NSA24LACG, étiquette R134a | R134a / - / - | Kshew12 | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:0416999-2h.JPG |
| embraco_fgt80ha | Compresseur Embraco FGT 80HA, date 06/DEC/99 | R134a / - / 1999 | Kristoferb | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Embraco_compressor.jpg |
| embraco_em2z60hlt | Compresseur Embraco EM2Z 60HLT, date 06/NOV/09 | R134a / - / 2009 | Ente75 | CC0 | https://commons.wikimedia.org/wiki/File:Embraco_Compressor.JPG |
| bouteille_r404a | Bouteille Kryon 404A, 750 g net | R404A / 0,75 / - | Julius Baum | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:R404a_K%C3%A4ltemittel.jpg |
| bitzer_4nes | Compresseur Bitzer 4NES-14Y-40P (plaque sans fluide, cas limite) | - / - / - | Лобачев Владимир (Lobachev Vladimir) | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Compressor_Bitzer_4NES-14Y-40P.jpg |

Attribution CC BY / CC BY-SA : crédit ci-dessus, images redimensionnées uniquement (pas d'autre modification), licences sur les pages sources.

## Résultat de la lecture Gemini (sortie JSON structurée, 5 photos)

| modèle | conformes | latence par photo |
|---|---|---|
| gemini-3.5-flash-lite | 4/5 | 1,5 à 2,2 s |
| gemini-3.8-flash | 5/5 | 5,4 à 13 s |

- flash-lite rate l'année de `embraco_em2z60hlt` (date 06/NOV/09 petite, sous le code-barres) : année null. Tout le reste est correct (fluide, marque, modèle, charge, null sur le non lisible, pas d'invention sur le cas Bitzer).
- 3.8-flash lit tout, mais 3 à 6 fois plus lent. Le numéro de série est ambigu sur les Embraco (flash-lite lit le code-barres, 3.8 lit le code de lot) : ne pas s'y fier.
- Piège : palier gratuit à 15 requêtes par minute par modèle (erreur 429). Le script attend 5 s entre deux photos.
- Conseil produit : flash-lite par défaut ; si l'année est null, relancer avec 3.8-flash ou laisser le technicien la saisir (il confirme de toute façon).
