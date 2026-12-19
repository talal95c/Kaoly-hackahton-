# Socle Radar — contrat des tables

Généré par `uv run python -m radar.socle.construire --vues` (colonnes et types : `DESCRIBE`).
Ouvrir : `from radar.socle import connexion; con = connexion()` (lecture seule ; `var/socle.duckdb` ou
`$RADAR_SOCLE`). Date de référence : 1er décembre 2026 (`socle_meta`). Sites : `'paris'` | `'lyon'`.
Toutes les tables ont `src_fichier` + `src_ligne` (ligne du fichier brut, en-tête = 1 ; JSONL : 1re ligne = 1) :
c'est la preuve à citer.

## Pièges traités

- Lyon : `;`, BOM, décimales à virgule, dates `13/07/22` / `13/07/2022`, durées `1h16` : tout est typé ici.
- `interventions` : 326 doublons Paris retirés. Durée négative : `duree_min` NULL, `duree_brute` garde la saisie,
  `duree_facturable` = |durée| (les factures réelles confirment un signe inversé). `formule_a_date` = contrat
  actif à la date de la DEMANDE (logique a1). Lyon : `equipement_id` NULL si texte libre ; `type_equipement`
  est alors déduit du texte et `equipement_id_probable` = la seule machine de ce type chez le client.
- Techniciens lyonnais : initiales → matricule (site, dates d'emploi, planning du jour, puis métier vs type de
  machine). DDE souvent non résolu (deux frigoristes) : `technicien_id` NULL, voir `technicien_candidats`.
- `pieces_posees` : à Lyon, si le bon n'a rien dans pieces_utilisees, réf. du texte libre (bons `resolu`
  seulement, réf. au catalogue) → `source='texte_libre'`. Dans un bon « pièce à commander », la réf. citée est la
  pièce manquante : jamais comptée.
- `factures` : 1 721 factures lyonnaises sans bon, 1 582 rattachées (même client, 0-90 j, montant)
  → `rapprochement='client_date_montant'`. `facturation.facturee` les inclut ; `ecart` = facturé − attendu ;
  `anomalie` ∈ encore_facturable | jamais_facturee | facturee_a_tort_contrat | pieces_non_facturees |
  sous_facturee | sur_facturee. Novembre 2026 n'est pas fini de facturer : encore facturable, pas perdu.
- `clients.groupe_id` relie les doublons (SIRET sans espaces, sinon nom normalisé + CP). `machines.charge_kg`
  NULL sur une bonne partie de Lyon : `teq_co2` et `frequence_controle_mois` alors NULL.

## Tables

### `clients` — 5 381 lignes

`client_id` VARCHAR · `site` VARCHAR · `nom` VARCHAR · `enseigne` VARCHAR · `segment` VARCHAR · `adresse` VARCHAR · `code_postal` VARCHAR · `ville` VARCHAR · `siret` VARCHAR · `telephone` VARCHAR · `email` VARCHAR · `contact` VARCHAR · `commercial` VARCHAR · `actif` BOOLEAN · `groupe_id` VARCHAR · `nb_comptes_groupe` BIGINT · `doublon_paris_lyon` BOOLEAN · `date_creation` DATE · `encours_autorise` DOUBLE · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `machines` — 28 580 lignes

`equipement_id` VARCHAR · `client_id` VARCHAR · `site` VARCHAR · `type_equipement` VARCHAR · `metier` VARCHAR · `marque` VARCHAR · `modele` VARCHAR · `numero_serie` VARCHAR · `fluide` VARCHAR · `charge_kg` DOUBLE · `prg` INTEGER · `teq_co2` DOUBLE · `frequence_controle_mois` INTEGER · `dernier_controle` DATE · `prochain_controle` DATE · `controle_en_retard` BOOLEAN · `date_mise_en_service` DATE · `age_ans` DOUBLE · `vendu_par_brevane` BOOLEAN · `emplacement` VARCHAR · `contrat_id` VARCHAR · `contrat_formule` VARCHAR · `contrat_statut` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `contrats` — 1 675 lignes

`contrat_id` VARCHAR · `client_id` VARCHAR · `site` VARCHAR · `formule` VARCHAR · `date_debut` DATE · `reconduction` VARCHAR · `prix_annuel_ht` DOUBLE · `nb_equipements` INTEGER · `date_fin` DATE · `statut` VARCHAR · `dernier_renouvellement` DATE · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `interventions` — 53 893 lignes

`intervention_id` VARCHAR · `site` VARCHAR · `client_id` VARCHAR · `client_nom` VARCHAR · `equipement_id` VARCHAR · `materiel_texte` VARCHAR · `equipement_id_probable` VARCHAR · `type_equipement` VARCHAR · `type` VARCHAR · `priorite` VARCHAR · `symptome` VARCHAR · `technicien_brut` VARCHAR · `technicien_id` VARCHAR · `technicien_ambigu` BOOLEAN · `technicien_candidats` VARCHAR[] · `technicien_resolution` VARCHAR · `date_demande` TIMESTAMP · `date_intervention` DATE · `debut_intervention` TIMESTAMP · `duree_min` INTEGER · `duree_brute` INTEGER · `duree_facturable` INTEGER · `trajet_min` INTEGER · `statut` VARCHAR · `resultat` VARCHAR · `code_panne` VARCHAR · `compte_rendu` VARCHAR · `rapport` VARCHAR · `intervention_origine` VARCHAR · `formule_a_date` VARCHAR · `contrat_id_a_date` VARCHAR · `contrat_id_saisi` VARCHAR · `canal` VARCHAR · `nb_equipements` INTEGER · `date_saisie` DATE · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `factures` — 41 324 lignes

`facture_id` VARCHAR · `site` VARCHAR · `client_id` VARCHAR · `client_libelle` VARCHAR · `nature` VARCHAR · `intervention_id` VARCHAR · `rapprochement` VARCHAR · `rapprochement_montant_exact` BOOLEAN · `contrat_id` VARCHAR · `montant_ht` DOUBLE · `tva` DOUBLE · `montant_ttc` DOUBLE · `date_facture` DATE · `date_echeance` DATE · `date_reglement` DATE · `nb_relances` INTEGER · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `pieces_posees` — 10 239 lignes

`intervention_id` VARCHAR · `ref_piece` VARCHAR · `quantite` INTEGER · `source` VARCHAR · `origine` VARCHAR · `prix_vente_ht` DOUBLE · `prix_achat_ht` DOUBLE · `designation` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `facturation` — 52 821 lignes

`intervention_id` VARCHAR · `site` VARCHAR · `client_id` VARCHAR · `type` VARCHAR · `statut` VARCHAR · `formule_a_date` VARCHAR · `date_intervention` DATE · `technicien_id` VARCHAR · `duree_facturable` INTEGER · `montant_attendu_ht` DOUBLE · `deplacement` DOUBLE · `main_oeuvre_h` DOUBLE · `main_oeuvre` DOUBLE · `pieces` DOUBLE · `controle` DOUBLE · `pieces_source` VARCHAR · `regle` VARCHAR · `detail` VARCHAR · `facturee` BOOLEAN · `facturee_par` VARCHAR · `facture_id` VARCHAR · `nb_factures` BIGINT · `montant_facture_ht` DOUBLE · `montant_facture_ref_ht` DOUBLE · `ecart` DOUBLE · `encore_facturable` BOOLEAN · `date_limite_facturation` DATE · `anomalie` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `devis` — 4 864 lignes

`devis_id` VARCHAR · `agence` VARCHAR · `client_ref` VARCHAR · `date_demande` DATE · `date_envoi` DATE · `origine` VARCHAR · `objet` VARCHAR · `montant_ht` DOUBLE · `statut` VARCHAR · `date_reponse` DATE · `redige_par` VARCHAR · `intervention_liee` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `catalogue` — 571 lignes

`ref` VARCHAR · `libelle` VARCHAR · `famille` VARCHAR · `marque` VARCHAR · `prix_achat_ht` DOUBLE · `prix_vente_ht` DOUBLE · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `garanties` — 84 lignes

`demande_id` VARCHAR · `intervention_id` VARCHAR · `equipement_id` VARCHAR · `fabricant` VARCHAR · `ref_piece` VARCHAR · `date_demande` DATE · `montant_reclame_ht` DOUBLE · `statut` VARCHAR · `avoir_ht` DOUBLE · `saisi_par` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `planifiees` — 190 lignes

`planif_id` VARCHAR · `date_prevue` DATE · `creneau_prevu` VARCHAR · `agence` VARCHAR · `client_ref` VARCHAR · `client_nom` VARCHAR · `equipement_id` VARCHAR · `type` VARCHAR · `priorite` VARCHAR · `technicien` VARCHAR · `statut` VARCHAR · `piece_attendue` VARCHAR · `intervention_origine` VARCHAR · `notes_dispatch` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `planning` — 30 817 lignes

`date` DATE · `matricule` VARCHAR · `statut` VARCHAR · `astreinte` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `salaries` — 160 lignes

`matricule` VARCHAR · `prenom` VARCHAR · `nom` VARCHAR · `initiales` VARCHAR · `poste` VARCHAR · `service` VARCHAR · `site` VARCHAR · `manager` VARCHAR · `date_entree` DATE · `date_sortie` DATE · `contrat` VARCHAR · `temps_travail_pct` BIGINT · `niveau_technique` VARCHAR · `cout_annuel_charge_tranche` VARCHAR · `email` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `stock_magasins` — 571 lignes

`ref` VARCHAR · `stock_gennevilliers` BIGINT · `stock_venissieux` BIGINT · `seuil_reappro` BIGINT · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `stock_vehicules` — 2 480 lignes

`technicien` VARCHAR · `ref` VARCHAR · `quantite` BIGINT · `quantite_cible_kit` BIGINT · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `appels` — 93 113 lignes

`date_heure` TIMESTAMP · `file` VARCHAR · `numero_appelant` VARCHAR · `client_ref` VARCHAR · `attente_s` BIGINT · `decroche` VARCHAR · `duree_s` BIGINT · `agent` VARCHAR · `motif` VARCHAR · `note` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `courriels` — 37 462 lignes

`id` VARCHAR · `thread` VARCHAR · `boite` VARCHAR · `date` TIMESTAMP · `de` VARCHAR · `a` VARCHAR · `objet` VARCHAR · `corps` VARCHAR · `pieces_jointes` VARCHAR[] · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `teams` — 10 830 lignes

`id` VARCHAR · `canal` VARCHAR · `date` TIMESTAMP · `auteur` VARCHAR · `texte` VARCHAR · `reponse_a` VARCHAR · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `prg_fluides` — 6 lignes

`fluide` VARCHAR · `prg` INTEGER · `src_fichier` VARCHAR · `src_ligne` INTEGER

### `socle_meta` — 19 lignes

`objet` VARCHAR · `lignes` BIGINT · `date_reference` DATE · `construit_le` TIMESTAMP · `duree_construction_s` DOUBLE
