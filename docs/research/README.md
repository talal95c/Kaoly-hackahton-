# Recherche : l'analyse des données Brévane

Ces scripts ont été écrits aujourd'hui, pendant le hackathon, pour explorer les données et chiffrer Radar. Ils recalculent les chiffres de `docs/RADAR.md` à partir des fichiers bruts de `data/`, sans aucun chiffre écrit en dur.

Ce n'est pas le code du produit. C'est une référence pour trois choses :
- le chargement des données ;
- les règles métier ;
- les valeurs de référence des tests.

## Lancer

Depuis la racine du dépôt, avec Python 3.10 ou plus, pandas et numpy :

```bash
python3 docs/research/load.py
for s in a1_billing a2_expected a3_ops a4_contracts a5_front a6_week a7_predict; do python3 docs/research/$s.py; done
python3 docs/research/compte_a_rebours_radar.py
python3 docs/research/premier_coup_engine.py
```

- L'ordre compte : `a2` lit ce qu'écrit `a1`, `a4` lit ce qu'écrit `a2`, et `a6` lit ce qu'écrit `a4`.
- `load.py` lit `data/` et écrit des tables normalisées dans `docs/research/.cache/`. Deux variables d'environnement facultatives changent ces dossiers : `RADAR_DATA` pour les données, `RADAR_CACHE` pour le cache.
- Les deux scripts autonomes lisent directement les CSV bruts et écrivent dans `docs/research/out/`.
- Le tout prend environ deux minutes.
- Les scripts d'analyse affichent leurs résultats en anglais. Les deux scripts autonomes les affichent en français.

## Ce que fait chaque script

Toutes les valeurs sont calculées au 1er décembre 2026, date de l'export.

| Script | Ce qu'il calcule | Valeurs de référence affichées |
|---|---|---|
| `load.py` | Chargement et normalisation des 20 fichiers : nombres à la française, dates de formats mélangés, durées « 1h16 », séparateur et BOM de Lyon | La taille de chaque table |
| `profile.py` | Le profil des colonnes : valeurs fréquentes et données manquantes | 8 781 machines au R404A ; charge de fluide manquante pour 27 % des machines lyonnaises |
| `a1_billing.py` | Le contrat actif à la date de chaque visite, et le taux de facturation par type, formule et mois | Dépannages hors contrat facturés à Paris : 91,6 % avec les bons papier, 98,8 % avec l'application |
| `a2_expected.py` | Le moteur de facturation attendue (grille 2026 et contrats), le rapprochement des factures lyonnaises sans numéro de bon, les fuites de facturation | 99,3 % des factures de dépannage hors contrat de Paris recalculées au centime. À Lyon, 1 721 factures sans bon, dont 1 582 rapprochées. 1 047 interventions lyonnaises jamais facturées (231 810 €). 625 factures sans les pièces posées (124 550 €). 878 factures émises à tort à des clients sous contrat : 245 à Paris (38 552 €) et 633 à Lyon (95 863 €). Encore facturables au 1er décembre : 293 interventions (66 716 €) |
| `a3_ops.py` | La résolution au premier passage, les pièces manquantes, le kit des camions, les garanties | 69 % de pannes résolues au premier passage. 219 remplacements sous garantie, dont 64 réclamés ; 17 encore réclamables (4 293 €) |
| `a4_contracts.py` | Les reconductions, les visites préventives, les clients à abonner, les contrôles d'étanchéité | 223 contrats expirés (306 260 € par an) ; 183 clients encore servis après l'expiration ; 145 contrats qui expirent dans les 6 mois (203 850 € par an) ; 345 visites préventives manquées ; 1 864 clients hors contrat à au moins 3 pannes. Contrôles d'étanchéité : 5 424 machines soumises, 3 827 en retard ; hors contrat, 3 789 machines chez 2 313 clients ; 518 machines sous contrat en retard |
| `a5_front.py` | Les appels, les devis, les impayés, les doublons de clients, les initiales des techniciens | 3,44 M€ TTC à encaisser, dont 715 k€ depuis plus de 180 jours ; 978 factures en retard jamais relancées (804 455 € TTC) ; délai de paiement d'environ 72 jours |
| `a6_week.py` | La semaine du 1er au 5 décembre : planning, pièces attendues, contrôles et garanties chez les clients visités | 43 interventions en attente de pièce ; 78 clients visités avec un contrôle d'étanchéité dû ; 9 interventions sur des machines sous garantie |
| `a7_predict.py` | La couverture des pièces, l'effet de la vitesse d'envoi des devis, la saisonnalité | Sur 12 mois, 17,2 % des devis envoyés en moins de 2 jours ; signés à 44,2 %, contre 31,3 % pour les autres |
| `compte_a_rebours_radar.py` | Le classement des machines au R404A, les prix de remplacement calés sur les devis acceptés, l'effet de la vitesse sur la signature, les rendez-vous de la semaine | 8 781 machines chez 4 197 clients, dont 1 980 à au moins 3 pannes en 24 mois. Devis de remplacement signés à 49,8 % quand ils partent en moins de 2 jours, contre 34,2 % sinon |
| `premier_coup_engine.py` | La prédiction de la pièce à emporter, pour la future version embarquée | Bonne pièce dans les 3 premières propositions dans 63 % des cas, dans les 5 premières dans 73 % |

Les autres chiffres de `docs/RADAR.md` viennent de requêtes complémentaires faites pendant l'analyse, sur les mêmes tables.
