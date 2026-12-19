# Radar — concept produit

*Kaoly Hackathon 2026 · Brévane Froid & Cuisine · version du 19 décembre 2026*

> **En une phrase :** Radar relie tous les clients et toutes les machines de Brévane, repère chaque euro déjà gagné mais pas encaissé, ou à gagner tout de suite, et prépare l'action qui va avec (facture, devis, relance, proposition de contrat, demande de garantie), que l'équipe valide en un clic.

Tous les chiffres de ce document sont recalculés à partir des 20 exports bruts du dépôt, au 1er décembre 2026 (date de l'export, qui est le « aujourd'hui » du jeu de données). L'historique va de décembre 2024 à novembre 2026, avec en plus le planning du 1er au 5 décembre 2026.

---

## 1. Pourquoi ce produit

### La situation de Brévane

- 150 salariés, 62 techniciens en camion, 5 259 clients (restaurants, hôtels, boulangeries, cantines), 28 580 machines installées, 14,2 M€ de chiffre d'affaires.
- Perte de 410 k€ en 2025 et d'environ 660 k€ prévus en 2026, alors que le chiffre d'affaires progresse de 7 à 8 % par an.
- Procédure de sauvegarde depuis le 14 octobre 2026. Le plan à remettre au tribunal avant le 30 juin 2027 doit montrer environ **1 M€ de résultat en plus par an** et **du cash dès le premier semestre**.
- Interdit d'embaucher et de remplacer les départs. La PDG s'est engagée à ne licencier personne. Tout investissement de plus de 10 k€ doit être approuvé par l'administratrice judiciaire.
- Deux systèmes jamais fusionnés : Paris (Sellsy, Sage 100, application terrain depuis juin 2025) et Lyon (EBP, bons papier ressaisis dans Excel).

### Ce que la PDG demande (comité de direction du 19 novembre 2026)

1. Savoir où l'entreprise perd de l'argent, chiffré.
2. Savoir ce qui peut changer dès janvier sans embaucher.
3. Savoir si l'IA peut absorber le travail du service client et de l'administration des ventes : les deux recrutements demandés ont été refusés.

Et dans son interview : « Je veux qu'on me dise où on perd de l'argent, avec un chiffre, et ce que je dois faire lundi », et « Je ne veux pas d'un outil de plus que personne n'ouvre ».

### Le constat des données

L'argent fuit à sept endroits, et à chaque fois quelqu'un dit en interview que tout va bien :

| Ce qui est dit | Ce que montrent les données |
| --- | --- |
| « On facture tout ce qu'on fait » (PDG) | À Lyon, 10,1 % des interventions facturables ne sont jamais facturées, et les pièces notées sur les bons papier sont oubliées |
| « Nos devis partent en 48 h » (commercial) | Délai médian de 5 à 7 jours ; 17 % seulement partent en moins de 2 jours |
| « Le DSO tourne autour de 50 jours » (DAF) | Environ 72 jours ; 804 k€ TTC de factures en retard n'ont jamais été relancées |
| « On rate la moitié des garanties » (acheteuse) | C'est pire : 71 % ratées |
| « Un tiers des charges ne sont pas renseignées à Lyon » (QHSE) | 27 % ; et le contrôle d'étanchéité n'est jamais proposé aux clients hors contrat |
| « Lyon est plus rentable que Paris » (directeur de Lyon) | Pour 1 € de salaire technicien, Lyon facture 3,3 € et Paris 5,2 € |
| Rien n'est dit sur le R404A | 8 781 machines au R404A, que la loi interdira de recharger à partir de 2030 |

---

## 2. Le produit

### Le principe

Radar a deux couches :

1. **Le socle** : une vue unifiée de tous les clients (Paris et Lyon, doublons rapprochés) et de toutes leurs machines, avec pour chacune son historique (pannes, interventions, factures, devis, contrat, contrôles, garantie, fluide).
2. **Les agents** : sept modules qui parcourent ce socle et produisent des **actions chiffrées en euros**. Chaque action arrive avec sa preuve (les lignes de données qui la justifient) et son document prêt à partir.

Les équipes ne regardent pas des graphiques : elles traitent une file d'actions triées par valeur, comme une boîte de réception. Valider, modifier ou ignorer. Radar suit ensuite chaque action jusqu'à l'encaissement ou la signature, et un compteur montre l'argent récupéré face à l'objectif du tribunal.

### Ce qui distingue Radar d'un tableau de bord

- Chaque ligne est une **action**, pas un indicateur. Elle a un montant, une échéance, un responsable et un document.
- Les documents sont **réels** : brouillon de facture, devis, courrier de relance, proposition de renouvellement, dossier de garantie. Tous sont calculés sur les vraies données.
- Les **règles métier** (grille tarifaire, conditions des contrats, garanties, réglementation des fluides) sont appliquées par du code vérifiable. L'IA sert à comprendre le texte libre, à rapprocher les données sales et à rédiger en français.
- Rien ne part sans validation humaine au début. Chaque module peut passer en automatique ensuite.

### Pour qui

| Personne | Ce que Radar lui apporte |
| --- | --- |
| PDG (Marion) | Le chiffre de l'argent récupéré, signé et encaissé, face au 1 M€ du tribunal |
| DAF et chargée de recouvrement | Les factures oubliées, les erreurs avant envoi, les relances priorisées |
| Assistantes ADV (3 pour les deux sites) | Des devis pré-remplis, calés sur les prix déjà signés, à valider le jour même |
| Gestionnaire des contrats | Les renouvellements à envoyer, les clients à reconquérir, les abonnements à proposer |
| Responsable QHSE | Les contrôles d'étanchéité dus, le registre à jour |
| Acheteuse garanties | Les pièces encore sous garantie, avec le dossier prêt |
| Commerciaux | Les clients à démarcher, avec leur historique et l'argument |
| Planificateurs | Les contrôles et les propositions à glisser dans les tournées déjà prévues |
| Techniciens | Un agent sur le téléphone, sans installation (page web) : il connaît la visite en cours et propose l'action qui suit (voir ci-dessous) |


### Agents proactifs et surfaces

Radar ne se contente pas d'une file qu'on vient consulter : il **vient chercher la bonne personne au bon moment**. Le produit tient en trois couches.

1. **Le cerveau** : le socle et les sept modules décrits plus bas. Il sait qui est le client, quelle machine, ce qui a été fait, ce qui est dû et ce qui rapporte.
2. **Les déclencheurs** : un événement réveille l'agent du métier concerné. Exemples : une intervention terminée, une facture qui passe en retard, un contrat qui arrive à échéance, un devis resté sans réponse, un contrôle d'étanchéité qui devient dû.
3. **Les surfaces**, là où la personne se trouve :
   - **au bureau**, la file d'actions par rôle (direction, ADV, recouvrement, QHSE, contrats) ;
   - **sur le terrain**, l'agent du technicien sur son téléphone (`/terrain`). Après une visite, il écrit de lui-même : « La chambre froide a 17 ans et tourne au R404A. J'envoie un devis de remplacement ? », « Ce client a des factures en retard : je prépare la relance ? », « Contrôle d'étanchéité dû, je l'ajoute au compte rendu ? ».

Une même action traverse les deux surfaces : le technicien répond « oui » sur son téléphone, l'action naît dans le journal avec son montant et ses preuves, l'ADV la voit dans sa file, la valide, et le document part dans la boîte d'envoi de démonstration. C'est ce relais qui fait de Radar un écosystème plutôt qu'un outil de plus.

Trois règles pour que l'agent ne soit pas un chatbot de plus :
- **chaque message porte un montant et une preuve** tirés des données (le prix médian des devis acceptés, le nombre de pannes, la facture en retard) ;
- **le texte est composé par le code** à partir des signaux et des détecteurs ; l'IA reformule et comprend la réponse, elle n'invente aucun chiffre ;
- **rien ne part sans un « oui » humain**, et rien ne quitte la boîte d'envoi de démonstration.

Dans les données, le planning des techniciens couvre du 1er au 5 décembre 2026 : la démo terrain se cale sur une visite de ces jours-là (le cas de référence est `PLAN-2026-0023`, Hôtel Le Opale, le 3 décembre).

---

## 3. Le socle de données

### Les objets

| Objet | Paris | Lyon | Clé de rapprochement |
| --- | --- | --- | --- |
| Client | Sellsy, `CLI-xxxxx` | EBP, `411LYxxxx` | SIRET sans espaces, puis nom normalisé et code postal |
| Machine | `parc_equipements.csv`, `EQ-xxxxxx` | Identifiant `EQ-` ou texte libre (« le frigo cuisine ») | `equipement_id` ; sinon type de machine dans le parc du client |
| Contrat | `CT-IDF-…` | `CT-LY-…` | `contrat_id` dans le parc (c'est le lien qui fait foi) et dates du contrat |
| Intervention | `INT-IDF-…` | Bon `LYaa-…` | `intervention_id` / `N° bon` |
| Facture | Sage, `FA…` | EBP, `LY-F…` | `intervention_id` / `Réf. bon` (manquant sur 1 721 factures lyonnaises : rattacher par client, date et montant) |
| Devis | `devis.csv` | `devis.csv` | `client_ref`, `intervention_liee` |
| Technicien | Matricule `Exxx` | Initiales (DDE et LMA désignent chacune deux personnes) | Initiales + site + type de machine |

### Les champs calculés par machine

Fluide, charge, tonnes équivalent CO2 (charge × PRG ÷ 1 000), fréquence de contrôle obligatoire, date du dernier contrôle, âge, nombre de pannes et montant facturé sur 24 mois, contrat actif à date, garantie constructeur en cours, statut R404A, score d'urgence.

### Les champs calculés par client

Chiffre d'affaires sur 12 mois, encours et retards de paiement, contrat et formule, nombre de pannes sur 12 mois, dépenses hors contrat, chaîne d'appartenance, machines condamnées, contrôles dus, actions ouvertes.

### Pièges connus des données

- Lyon : séparateur `;`, BOM, décimales à virgule (« 1 140,00 »), dates « 13/07/22 » et « 13/07/2022 » mélangées, durées « 1h16 ».
- 326 lignes en double dans `interventions_idf.csv` et 408 durées sur place négatives à Paris.
- À Lyon, les pièces posées n'existent souvent que dans le texte libre des observations : seulement 1 364 interventions sur 2 475 ont leurs pièces dans `pieces_utilisees.csv`. Dans un bon « pièce à commander », la référence citée est la pièce manquante, pas une pièce posée.
- 53 SIRET partagés par 106 comptes Sellsy, et 38 clients lyonnais recréés dans Sellsy.
- La facturation de novembre 2026 n'est pas terminée à la date de l'export : ces interventions sont encore facturables, pas perdues.

---

## 4. Les modules

Chaque module décrit : ce qu'il repère, l'action qu'il prépare, la preuve dans les données et la valeur.

### M1 — Devis : tout devis part le jour même, et aucun ne reste sans relance

- **Ce qu'il repère** : les demandes de devis (bon d'intervention « devis à faire », e-mail à devis@, demande d'un commercial), les devis pas encore envoyés, les devis envoyés restés sans réponse.
- **L'action** : un devis pré-rempli. Le prix est calé sur les devis du même type déjà acceptés par Brévane (médiane et fourchette), avec les lignes types. L'ADV le valide, puis une relance automatique part si le client ne répond pas.
- **La preuve** :
  - 4 864 devis en 24 mois ; 41 % n'obtiennent jamais de réponse (1 979 devis, 24,6 M€).
  - Sur 12 mois, 17 % seulement partent en moins de 2 jours. Envoyés vite, ils sont signés à 44 % contre 31 % sinon. À type de devis égal, l'écart est de 11 points.
  - Un devis issu d'une intervention et envoyé en moins de 2 jours est signé à 58 %, contre 38 % sinon.
  - L'assistante ADV : « Un devis de remplacement, c'est toujours la même chose. » Le commercial : « Nos devis partent en 48 h. Enfin, c'était le cas. » Sur Teams : « j'ai perdu Bar du Commerce Sud 3, devis arrivé trop tard ».
- **La valeur** : +1,6 à 2,0 M€ de chiffre d'affaires signé par an si tous les devis partent en moins de 2 jours, soit **0,5 à 0,75 M€ de marge** (voir la marge en section 5). La relance des devis sans réponse vient en plus, sans chiffre mesuré.
- **Prix médians des devis acceptés** (24 mois) : armoire réfrigérée 7 431 € · vitrine 7 758 € · saladette 7 852 € · chambre froide négative 7 666 € · chambre froide positive 11 167 € · groupe de condensation 7 283 € · cellule de refroidissement 5 726 € · remplacement d'équipement 10 449 € · extension 13 002 € · installation complète 45 536 € · réparation lourde 2 008 € · contrat de maintenance 2 616 €.

### M2 — R404A : les machines que la loi va condamner

- **La règle** : depuis le 1er janvier 2025, une installation de froid au R404A (ou tout gaz de PRG supérieur ou égal à 2 500) ne peut plus être entretenue qu'avec du gaz recyclé, et cette tolérance s'arrête fin 2029. Seuls les équipements militaires et le froid en dessous de -50 °C y échappent. Source : [SYKE, sur l'article 13 du règlement (UE) 2024/573](https://www.syke.fi/en/about-us/news/new-restrictions-and-obligations-concerning-f-gases-effective-beginning-2025).
- **Ce qu'il repère** : chaque machine au R404A, classée par score d'urgence (pannes, montants facturés, âge, taille de l'installation, contrôle en retard, visite prévue cette semaine).
- **L'action** : un devis de remplacement argumenté (via M1). Il contient une page « pourquoi maintenant » pour le client, avec l'échéance légale et ses propres factures de réparation sur cette machine. La machine est aussi signalée sur la fiche d'intervention quand un technicien y passe.
- **La preuve** :
  - 8 781 machines au R404A (31 % du parc), chez 4 197 clients, 12 ans d'âge moyen.
  - 1 980 ont eu au moins 3 pannes en 2 ans, chez 1 597 clients : 1,6 M€ de réparations facturées, 4 031 dépannages par an.
  - Les techniciens passent environ 8 300 fois par an sur une machine au R404A. Cette semaine, 57 RDV portent sur l'une d'elles, et 154 des 190 RDV ont lieu chez un client qui en possède.
  - Les devis de remplacement envoyés en moins de 2 jours sont signés à 50 %, contre 34 % sinon.
- **La valeur** : objectif de +200 remplacements par an, soit 10 % des 1 980 machines les plus en panne. Cela donne **0,59 à 0,73 M€ de marge**, moins environ 0,1 M€ de dépannages qui disparaissent avec les machines remplacées.
- **Exemple de démo** : Hôtel Le Opale Centre 62 (`CLI-18816`), chambre froide négative Glacéo `EQ-207240`. 18,6 kg de R404A, soit 73 t équivalent CO2 et un contrôle tous les 6 mois. 17 ans, 6 pannes en 2 ans, 1 811 € facturés, groupe froid sur le toit, pas de contrat. Visite de Maxime Bourgeois le 3 décembre à 8 h (`PLAN-2026-0023`).

### M3 — Tout facturer : rien de ce qui est fait ne se perd

- **Les règles** (grille 2026 et conditions des contrats) :
  - Hors contrat : déplacement (79 € à Paris, 69 € à Lyon) + main-d'œuvre (92 € ou 86 € de l'heure, à la demi-heure entamée, 1 heure minimum) + pièces au prix de vente du catalogue.
  - Essentiel : main-d'œuvre et pièces facturées. Confort : pièces seules. Premium : rien.
  - Retour : le déplacement n'est jamais refacturé ; la main-d'œuvre seulement hors contrat.
  - Client absent : déplacement facturé hors contrat.
  - Contrôle d'étanchéité : inclus sous contrat, au forfait sinon (145 € ou 135 €).
  - Un rapport non facturé 6 semaines après l'intervention ne l'est jamais.
- **Ce qu'il repère** :
  - les interventions facturables sans facture, avec le compte à rebours des 6 semaines ;
  - les pièces posées notées dans le texte libre et absentes de la facture ;
  - avant l'envoi, les factures qui facturent à tort un client sous contrat.
- **L'action** : un brouillon de facture calculé ligne par ligne, ou une alerte « facture à corriger avant envoi ».
- **La preuve** :
  - À Paris, l'application a fait passer les interventions facturables jamais facturées de 8,4 % à 0,9 %.
  - Lyon, sur 24 mois : 1 047 interventions jamais facturées (232 k€) et 625 factures sans les pièces notées sur le bon (125 k€).
  - 878 factures ont facturé à tort des clients sous contrat (134 k€), d'où des litiges : 421 e-mails reçus à compta@ mentionnent le contrat.
  - Le moteur de règles recalcule au centime 99,3 % des 16 824 factures de dépannage hors contrat de Paris.
- **La valeur** : **0,2 M€ de marge par an**, sûre puisque le travail est déjà fait. En plus, tout de suite : 293 interventions encore facturables au 1er décembre (195 à Lyon, 98 à Paris), soit 66,7 k€.
- **Exemple de démo** : bon `LY26-5799` du 26 novembre, Le Bistrot Basilic Bis 74 (`411LY0374`). Compresseur `COMP-GLA-100` remplacé sur « le groupe froid cuisine », jamais facturé : 1 105 €. Le bon est signé « LMA », initiales que portent deux techniciens. Un groupe froid relève du frigoriste, donc de Lucas Maillard (`E092`).

### M4 — Contrôles d'étanchéité : l'obligation qu'on ne propose jamais

- **La règle** (mémo QHSE 2026) : tonnes équivalent CO2 = charge en kg × PRG ÷ 1 000. Contrôle tous les 12 mois à partir de 5 t, tous les 6 mois à partir de 50 t. L'obligation pèse sur le client ; Brévane s'engage à faire ces contrôles pour ses clients sous contrat et les vend au forfait aux autres.
- **Ce qu'il repère** : les contrôles dus ou en retard, et les clients déjà visités cette semaine chez qui on peut faire le contrôle sans déplacement supplémentaire.
- **L'action** : pour les clients hors contrat, une proposition de contrôle au forfait. Pour les clients sous contrat, une alerte de conformité. Dans les deux cas, un créneau ajouté à une tournée existante.
- **La preuve** :
  - 5 424 machines soumises au contrôle, dont 3 827 en retard.
  - Chez les clients hors contrat : 3 789 machines chez 2 313 clients, dont 3 309 en retard.
  - 518 machines sous contrat sont en retard alors que Brévane s'y est engagée : c'est un risque en cas d'inspection de la DREAL.
  - À Lyon, 1 540 machines à fluide fluoré n'ont pas de charge enregistrée, donc on ne sait pas si elles sont soumises.
  - Cette semaine, 78 clients visités ont un contrôle dû (123 machines, dont 103 hors contrat).
- **La valeur** : 606 k€ par an au tarif si tout était vendu. Avec 30 % d'acceptation, 182 k€ de chiffre d'affaires, presque entièrement de la marge quand le contrôle se fait pendant une visite prévue : **0,15 à 0,2 M€**.

### M5 — Contrats : renouveler, reconquérir, abonner

- **Ce qu'il repère** :
  - **Renouvellements** : depuis 2023, les contrats sont à reconduction expresse. Sans proposition signée, ils s'arrêtent à l'échéance.
  - **Reconquête** : les clients dont le contrat a expiré mais qui appellent encore pour des pannes.
  - **Abonnements** : les clients hors contrat qui cumulent les pannes, à qui on montre ce qu'ils ont payé et ce qu'ils auraient payé avec un contrat (Essentiel 480 € + 60 € par machine, Confort 890 € + 110 €, Premium 1 450 € + 190 €).
  - **Contrats à risque** : visites préventives dues non faites, délais promis non tenus.
- **L'action** : la proposition de renouvellement, l'offre de retour ou la proposition d'abonnement, rédigée avec l'historique du client.
- **La preuve** :
  - 223 contrats ont expiré en 24 mois (306 k€ par an), dont 62 % sans avoir reçu de proposition. 145 expirent d'ici fin mai (204 k€ par an), dont 16 en décembre et 30 en janvier.
  - 183 clients au contrat expiré font encore intervenir Brévane : 1 065 interventions depuis la fin de leur contrat. Leurs anciens contrats valaient 261 k€ par an.
  - 1 864 clients hors contrat ont eu au moins 3 pannes en 12 mois, pour 2,15 M€ de dépannages au tarif.
  - 345 visites préventives dues n'ont pas été faites sur 12 mois (18 %). Le délai de 4 heures promis aux clients Premium sur un P1 n'est tenu que dans 36 % des cas.
- **La valeur** : environ 0,1 à 0,2 M€ de chiffre d'affaires récurrent sauvé ou repris (75 % des renouvellements sauvés, 30 % des reconquêtes). La marge des contrats n'est pas chiffrable avec ces données. Un contrat se facture d'avance, à la signature, ce qui fait du cash.

### M6 — Garanties constructeur

- **Les règles** :
  - Durée : 24 mois pour Polarys, Glacéo et Vulcane ; 12 mois pour Frigonord, Thermaline, Inoxa et Kalda.
  - Exclus : consommables (fluide, filtres, joints, sondes, thermostats universels, contacteurs, condensateurs).
  - Demande à faire dans les 60 jours. Remboursement du prix d'achat de la pièce et de 65 € de main-d'œuvre.
  - Canal selon la marque : portail, formulaire PDF avec photo de la plaque, PDF avec retour de la pièce, ou e-mail au distributeur avec le numéro de série. Les identifiants du portail Inoxa étaient détenus par une salariée partie en 2024.
- **L'action** : le dossier de demande pré-rempli, avec le compte à rebours des 60 jours.
- **La preuve** : 219 remplacements étaient sous garantie en 24 mois, 64 ont été réclamés (29 %). 17 sont encore réclamables au 1er décembre (4,3 k€), et 9 RDV de la semaine portent sur une machine sous garantie.
- **La valeur** : environ **17 k€ par an**. C'est petit, mais c'est sûr et facile.

### M7 — Recouvrement : encaisser sans fâcher

- **Ce qu'il repère** : les factures en retard, triées par montant, ancienneté et type de client (chaîne ou indépendant), en commençant par celles qui n'ont jamais été relancées. Avant toute relance, M3 vérifie que la facture est juste, pour régler seul les litiges « je suis sous contrat ».
- **L'action** : la relance au bon interlocuteur et dans le bon ton, ou l'avoir à émettre si la facture était fausse.
- **La preuve** :
  - 3,44 M€ TTC restent à encaisser, dont 715 k€ depuis plus de 180 jours.
  - 978 factures en retard n'ont jamais été relancées (804 k€ TTC).
  - Les chaînes paient en 102 jours, les indépendants en 35 jours (médianes).
  - Une seule chargée de recouvrement pour les deux sites relance une facture à la fois.
- **La valeur** : ramener le délai de paiement de 72 à 55 jours libère environ **0,8 M€ de trésorerie, une seule fois**. C'est exactement ce que le tribunal demande pour le premier semestre.

### Plus tard — la version embarquée (vidéo et audio)

Pour les techniciens et les clients, dans un second temps :

- **Photo de la plaque** : fluide, charge et année lus par la vision. Elle complète le parc (M4) et pré-remplit les garanties (M6).
- **Vidéo de la machine** : elle déclenche le devis de remplacement sur place (M2). Un devis issu d'une intervention et envoyé vite est signé à 58 %.
- **Bon d'intervention en message vocal** : il alimente M3 dès la sortie de chez le client.
- **Diagnostic à distance** : 36 % des dépannages se sont terminés sans pièce par un geste simple (porte mal fermée, dégivrage, condenseur à nettoyer), soit 12 300 heures de technicien par an.
- **Prédiction de la pièce à emporter** : la bonne pièce est dans le top 3 dans 63 % des cas, dans le top 5 dans 73 % (testé sur 6 mois de pannes jamais vues).

---

## 5. La valeur totale

### La marge utilisée

Les comptes de Brévane permettent de l'estimer. Sur 12 mois, il y a 7,7 M€ de factures liées au matériel (installations, acomptes, ventes de matériel). En face, environ 4,8 M€ d'achats de matériel et de sous-traitance : 5,2 M€ d'achats au compte de résultat, moins 0,4 M€ de pièces posées en dépannage. Cela donne **environ 38 % de marge avant la pose**, et **environ 31 % après le salaire des 13 monteurs**. La DAF n'a pas de comptabilité analytique : c'est une estimation à confirmer avec elle.

### Le tableau

| Module | Marge par an | Niveau de certitude |
| --- | --- | --- |
| M1 Devis le jour même | 0,5 à 0,75 M€ | Mesuré, à type de devis égal |
| M2 R404A | 0,59 à 0,73 M€ | Objectif : 10 % des machines les plus en panne |
| M3 Tout facturer | 0,2 M€ | Sûr |
| M4 Contrôles d'étanchéité | 0,15 à 0,2 M€ | Dépend du taux d'acceptation (30 % supposé) |
| M5 Contrats | 0,1 à 0,2 M€ de chiffre d'affaires | Moyen ; marge non chiffrée |
| M6 Garanties | 0,02 M€ | Sûr |
| Dépannages perdus sur les machines remplacées | environ -0,1 M€ | Estimation |
| M7 Recouvrement | 0,8 M€ de trésorerie, une fois | Sûr |

- **Avec ce qui est mesuré ou sûr (M1, M3, M6)** : 0,7 à 0,95 M€ de marge par an.
- **En ajoutant M2 et M4** : environ 1,4 à 1,8 M€ par an, au-dessus de l'objectif du tribunal.
- **Tout de suite** : 66,7 k€ d'interventions encore facturables et 804 k€ TTC d'impayés jamais relancés.

### Les limites à assumer

- L'effet de la vitesse sur les devis est observé dans les données, ce n'est pas une expérience contrôlée. On le mesure à type de devis égal, mais des devis plus simples partent peut-être plus vite.
- La capacité de pose est à vérifier : 13 monteurs, pas d'embauche possible. Les fichiers n'enregistrent qu'environ 370 heures de pose par monteur et par an à Paris, ce qui laisse penser qu'il y a de la place, mais ils ne montrent pas tout leur temps. Chaque remplacement retire aussi environ 2 dépannages par an aux techniciens.
- La marge est une estimation, faute de comptabilité par activité.

---

## 6. L'expérience

### Les écrans

1. **La carte du parc** : tous les clients et leurs machines, filtrables par module, par site et par commercial. La forme est libre : carte géographique (adresses géocodées), liste ou vue par client. Chaque client montre ses machines, ses alertes et l'argent en jeu.
2. **La file d'actions** : l'écran principal. Les actions sont triées par valeur × probabilité × urgence. Chacune affiche :
   - ce qu'il faut faire ;
   - pourquoi, avec les lignes de données qui le prouvent ;
   - le montant ;
   - l'échéance (6 semaines pour une facture, 60 jours pour une garantie, date de fin de contrat, fin 2029 pour le R404A) ;
   - le document prêt ;
   - les boutons Valider, Modifier, Ignorer.
3. **La fiche client et la fiche machine** : tout l'historique au même endroit (contrat, interventions, factures, devis, contrôles, garanties, appels).
4. **Le compteur** : l'argent récupéré, signé et encaissé, par module, face à l'objectif de 1 M€.

### L'envoi des messages

Le règlement du hackathon interdit de contacter les personnes présentes dans les données, qui sont fictives. Pour la démo, les envois partent donc vers une boîte d'envoi de démonstration visible dans l'application, et sont présentés comme tels.

---

## 7. L'offre commerciale

### Ce que Brévane reçoit lundi

- La file d'actions déjà remplie : 293 interventions à facturer, 978 relances, 16 renouvellements de décembre, les machines au R404A sur la tournée de la semaine, 78 contrôles d'étanchéité à proposer, 17 garanties à réclamer.
- La carte du parc, Paris et Lyon réunis.
- Rien à installer pour les techniciens.

### Le prix

- **1 500 € par mois, tout compris**, sans frais d'installation, résiliable. C'est une charge et non un investissement, donc pas besoin de l'accord de l'administratrice judiciaire, qui doit approuver tout investissement au-delà de 10 k€.
- **Option sans risque** : 0 € fixe et 3 % de ce que Radar fait encaisser ou signer.
- **Nos coûts** : la rédaction par l'IA et l'hébergement restent sous 200 € par mois (estimation).

### Pourquoi Marion signe

- Le premier lundi, Radar trouve 66,7 k€ de travail jamais facturé : plus de trois ans et demi d'abonnement.
- Sur un an : 0,7 à 0,95 M€ de marge mesurée, et 0,8 M€ de trésorerie au premier semestre.
- Pas d'embauche, pas de licenciement : les mêmes équipes, mieux outillées. Ça répond à sa question sur l'ADV et le service client.

### Le pitch de 20 secondes

> « Radar lit toutes les données de Brévane et, chaque matin, donne aux équipes la liste des actions qui rapportent : facturer ce qui a été fait, envoyer les devis le jour même, remplacer les machines que la loi va condamner, relancer les impayés. Le premier lundi, il trouve 66 700 euros de travail jamais facturé, soit plus de trois ans d'abonnement. Sur un an, c'est de 0,7 à près de 1 million d'euros de marge mesurée, sans embaucher personne. »

### Pour Kaoly

Toutes les PME de maintenance ont les mêmes fuites : interventions non facturées, devis lents, contrats non renouvelés, impayés. Toutes les entreprises du froid en Europe ont la même échéance R404A de fin 2029. Radar se réutilise avec les connecteurs de chaque logiciel et la grille tarifaire de chaque entreprise.

---

## 8. Architecture

- **Chargement** : les 20 fichiers bruts sont lus au démarrage, sans aucun chiffre écrit en dur. Lyon est normalisé (séparateur, BOM, nombres, dates, durées) et les clients sont rapprochés.
- **Le socle** : tables clients, machines, contrats, interventions, factures, devis, avec les champs calculés de la section 3.
- **Les détecteurs** : une fonction par module, qui prend le socle et renvoie des actions avec leurs preuves. Les règles métier sont écrites en code, testables, et le moteur de facturation se vérifie sur les factures de Paris.
- **L'IA** :
  - lire le texte libre (bons lyonnais, e-mails, notes d'appel) ;
  - rapprocher clients et machines quand les identifiants manquent ;
  - rédiger en français les devis, relances, propositions et pages « pourquoi maintenant » ;
  - résumer l'historique d'un client.
- **Une action** : module, client, machine, titre, preuves (fichier et lignes), montant, probabilité, échéance, score, document, statut (à valider, validée, envoyée, encaissée ou signée, ignorée).
- **Hébergement** : une URL publique sans connexion. Le règlement disqualifie une application seulement locale.
- **Le schéma d'orchestration exigé** : il montre la recherche (analyse des exports et de la réglementation), le routage entre modèles et agents (détecteurs, rédaction, rapprochement) et la construction (agents de code, dépôt, déploiement).

### Ce qui existe déjà

Dans `docs/research/` (mode d'emploi dans son README) :
- `compte_a_rebours_radar.py` : le classement des machines au R404A, les prix de remplacement calés sur les devis acceptés, l'effet de la vitesse sur la signature, les RDV de la semaine.
- `premier_coup_engine.py` : la prédiction de pièce, pour la version embarquée.
- `load.py`, puis `a1_billing.py` à `a7_predict.py` : les scripts d'analyse qui recalculent les chiffres de ce document à partir des fichiers bruts. `load.py` normalise les 20 fichiers (Lyon compris) ; `a2_expected.py` contient la logique de facturation attendue (grille et contrats), qui reproduit 99,3 % des factures de Paris.

---

## 9. Ordre de construction suggéré

1. Le socle de données et la file d'actions, déployés en ligne tôt.
2. Trois modules en profondeur, parce qu'ils portent le plus d'argent et se montrent bien :
   - **M3** Tout facturer : de l'argent tout de suite et une preuve vérifiable ;
   - **M1 et M2** Devis et R404A : le plus gros montant et l'histoire de la loi ;
   - **M7** Recouvrement : la trésorerie.
3. Les autres modules (M4, M5, M6) en détection avec un document simple.
4. La carte et les fiches client.
5. La démo, le schéma d'orchestration et le README.

---

## 10. La démo en 3 minutes

1. **Le problème** : le tribunal attend 1 M€ de plus par an, et Brévane ne peut ni embaucher ni licencier.
2. **La carte** : 5 259 clients et 28 580 machines, Paris et Lyon enfin réunis. Le compteur de l'argent qui dort.
3. **La file d'actions de lundi** : en tête, 293 interventions à facturer avant la règle des 6 semaines (66,7 k€). On ouvre le bon du Bistrot Basilic : 1 105 € jamais facturés, et les initiales LMA résolues.
4. **Le R404A** : l'Hôtel Le Opale, sa chambre froide de 17 ans et 6 pannes, la loi, le devis argumenté calé sur les prix déjà signés. On le valide.
5. **Le recouvrement** : 978 factures jamais relancées. La relance d'une chaîne, et un litige « je suis sous contrat » réglé seul par un avoir.
6. **Le compteur face à l'objectif et l'offre** : 1 500 € par mois, et le premier lundi rembourse plus de trois ans d'abonnement.
7. **La suite** : la version embarquée, avec la vidéo et l'audio sur le terrain.

---

## 11. Questions probables du jury

- **« Pourquoi croire vos chiffres ? »** Chaque montant renvoie aux lignes de données qui le justifient, et le moteur de facturation recalcule 99,3 % des factures de Paris au centime.
- **« Ce n'est pas un tableau de bord de plus ? »** Non : chaque ligne est une action avec son document. On mesure l'argent encaissé, pas des indicateurs.
- **« Et si l'IA se trompe ? »** Les montants viennent des règles, pas de l'IA. Rien ne part sans validation, et un doute sur un client ou un technicien se tranche par une question fermée.
- **« La marge de vos devis ? »** Environ 38 % avant la pose et 31 % après les monteurs, d'après les comptes de Brévane. À confirmer avec la DAF.
- **« La loi sur le R404A, vous êtes sûrs ? »** Le règlement (UE) 2024/573 n'autorise plus que le gaz recyclé depuis 2025 pour entretenir ces machines, et seulement jusqu'à fin 2029.
- **« Les monteurs suivront ? »** Le radar étale la vague sur 3 ans et commence par les machines les plus coûteuses en pannes. Chaque remplacement retire aussi environ 2 dépannages par an.
- **« Combien ça coûte à faire tourner ? »** Moins de 200 € par mois.
- **« Ça marche ailleurs ? »** Les mêmes fuites existent dans toutes les PME de maintenance, et l'échéance R404A concerne tout le froid européen.
