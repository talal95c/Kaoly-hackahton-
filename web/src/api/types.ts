/**
 * Types de l'API Radar, au format produit par openapi-typescript.
 * Écrits à la main d'après radar/contrats et radar/api/schemas.py ;
 * régénérés depuis l'OpenAPI par `pnpm gen:api` (ce fichier est alors remplacé).
 * Le reste du front n'importe jamais ce fichier directement : il passe par ./modeles.ts.
 */

export type paths = Record<string, never>;

export interface components {
  schemas: {
    Preuve: {
      fichier: string;
      ligne?: number | null;
      table: string;
      cle: string;
      libelle: string;
      extrait?: { [key: string]: string | number | boolean | null };
    };
    PreuveRelue: {
      fichier: string;
      ligne?: number | null;
      table: string;
      cle: string;
      libelle: string;
      extrait?: { [key: string]: string | number | boolean | null };
      trouvee: boolean;
      ligne_socle?: { [key: string]: string | number | boolean | null };
    };
    LigneCalcul: {
      libelle: string;
      quantite?: number | null;
      unite?: string | null;
      prix_unitaire?: number | null;
      montant: number;
      source?: string | null;
    };
    Action: {
      id: string;
      module: string;
      type_action: string;
      titre: string;
      resume: string;
      site: "paris" | "lyon";
      client_id: string;
      client_nom: string;
      machine_id?: string | null;
      technicien_id?: string | null;
      montant: number;
      unite_montant?: "HT" | "TTC";
      nature_montant: "recurrent_annuel" | "ponctuel" | "tresorerie";
      probabilite?: number;
      echeance?: string | null;
      echeance_libelle?: string | null;
      score?: number;
      regle_id: string;
      calcul?: components["schemas"]["LigneCalcul"][];
      preuves?: components["schemas"]["Preuve"][];
      faits?: { [key: string]: string | number | boolean | null };
      question?: string | null;
    };
    Controle: {
      conforme: boolean;
      ecarts?: string[];
      verifies?: number;
    };
    Document: {
      action_id: string;
      type_document: string;
      destinataire?: string | null;
      objet: string;
      corps: string;
      origine: "ia" | "gabarit" | "modifie";
      modele?: string | null;
      version_prompt?: string | null;
      precalcule?: boolean;
      redige_le?: string | null;
      jetons_entree?: number;
      jetons_sortie?: number;
      duree_ms?: number;
      cout_eur?: number;
      tentatives?: number;
      controle?: components["schemas"]["Controle"] | null;
    };
    Evenement: {
      id?: number | null;
      horodatage: string;
      action_id?: string | null;
      type: string;
      acteur?: string;
      donnees?: { [key: string]: unknown };
    };
    Entretien: {
      qui: string;
      citation: string;
      fichier: string;
    };
    Indicateur: {
      cle: string;
      libelle: string;
      valeur: number;
      unite?: "eur" | "nombre" | "pourcent" | "jours";
    };
    ManifesteModule: {
      id: string;
      code: string;
      nom: string;
      promesse: string;
      ordre: number;
      lit: string[];
      regle: string;
      source_regle?: string | null;
      types_action: string[];
      type_document: string;
      niveau_redaction: "masse" | "argumente";
      nature_montant: "recurrent_annuel" | "ponctuel" | "tresorerie";
      entretien?: components["schemas"]["Entretien"] | null;
    };
    EtapeExecution: {
      etape: string;
      objet: string;
      lignes?: number | null;
      actions?: number | null;
      euros?: number | null;
      duree_ms?: number;
      detail?: string | null;
    };
    Execution: {
      id: string;
      debut: string;
      fin?: string | null;
      declencheur: string;
      date_reference: string;
      etapes?: components["schemas"]["EtapeExecution"][];
      lignes_lues?: number;
      actions?: number;
      euros?: number;
      duree_ms?: number;
    };
    Meta: {
      produit?: string;
      date_reference: string;
      socle_construit_le: string | null;
      clients: number;
      machines: number;
      actions: number;
      ia_disponible: boolean;
      appels_ia_du_jour: number;
      plafond_ia_quotidien: number;
    };
    ActionResume: {
      id: string;
      module: string;
      code_module: string;
      type_action: string;
      titre: string;
      resume: string;
      site: "paris" | "lyon";
      client_id: string;
      client_nom: string;
      machine_id: string | null;
      montant: number;
      unite_montant: "HT" | "TTC";
      nature_montant: "recurrent_annuel" | "ponctuel" | "tresorerie";
      probabilite: number;
      echeance: string | null;
      echeance_libelle: string | null;
      score: number;
      statut: "a_valider" | "validee" | "deposee" | "encaissee" | "ignoree";
      origine_document?: "ia" | "gabarit" | "modifie" | null;
      origine_terrain?: boolean;
    };
    PageActions: {
      total: number;
      montant_total: number;
      page: number;
      taille: number;
      elements: components["schemas"]["ActionResume"][];
    };
    ActionDetail: {
      action: components["schemas"]["Action"];
      statut: "a_valider" | "validee" | "deposee" | "encaissee" | "ignoree";
      module: components["schemas"]["ManifesteModule"];
      document: components["schemas"]["Document"] | null;
      preuves: components["schemas"]["PreuveRelue"][];
      evenements: components["schemas"]["Evenement"][];
    };
    DocumentModifie: {
      objet: string;
      corps: string;
    };
    ModuleEtat: {
      manifeste: components["schemas"]["ManifesteModule"];
      indicateurs: components["schemas"]["Indicateur"][];
      actions: number;
      montant_detecte: number;
      a_valider: number;
      validees: number;
      montant_valide: number;
      montant_encaisse: number;
    };
    LigneCompteur: {
      module: string;
      code: string;
      nom: string;
      nature_montant: "recurrent_annuel" | "ponctuel" | "tresorerie";
      actions: number;
      detecte: number;
      valide: number;
      encaisse: number;
    };
    TotalCompteur: {
      detecte: number;
      valide: number;
      encaisse: number;
    };
    Compteur: {
      objectif_annuel: number;
      date_reference: string;
      lignes: components["schemas"]["LigneCompteur"][];
      resultat: components["schemas"]["TotalCompteur"];
      tresorerie: components["schemas"]["TotalCompteur"];
    };
    EnvoiDemo: {
      action_id: string;
      module: string;
      code_module: string;
      titre: string;
      client_nom: string;
      destinataire: string | null;
      type_document: string;
      objet: string;
      corps: string;
      montant: number;
      depose_le: string;
      origine: "ia" | "gabarit" | "modifie";
    };
    UsageModele: {
      modele: string;
      niveau: string;
      appels: number;
      jetons_entree: number;
      jetons_sortie: number;
      cout_eur: number;
      duree_moyenne_ms: number;
      rejets_controleur: number;
    };
    UsageIA: {
      appels: number;
      documents: number;
      cout_eur: number;
      cout_moyen_par_document_eur: number;
      appels_du_jour: number;
      plafond_quotidien: number;
      par_modele: components["schemas"]["UsageModele"][];
    };
    LigneConstruction: {
      horodatage?: string | null;
      role?: string | null;
      modele?: string | null;
      tache?: string | null;
      resultat?: string | null;
      duree_s?: number | null;
    };
    Architecture: {
      schema_execution: string;
      schema_construction: string;
      modules: components["schemas"]["ManifesteModule"][];
      executions: components["schemas"]["Execution"][];
      usage_ia: components["schemas"]["UsageIA"];
      construction: components["schemas"]["LigneConstruction"][];
    };
    Technicien: {
      id: string;
      prenom: string;
      nom: string;
      site: "paris" | "lyon";
      metier: string | null;
      interventions_semaine: number;
    };
    Signal: {
      type: "r404a" | "garantie" | "etancheite" | "contrat" | "impaye" | "piece" | "historique";
      ton: "alerte" | "opportunite" | "info";
      titre: string;
      detail: string;
      action_id?: string | null;
    };
    PieceAEmporter: {
      ref: string;
      designation: string;
      probabilite: number;
      en_stock_vehicule?: boolean | null;
    };
    GesteFait: {
      type: string;
      libelle: string;
      horodatage: string;
      action_id?: string | null;
    };
    CarteIntervention: {
      planif_id: string;
      jour: string;
      creneau: string | null;
      client_id: string;
      client_nom: string;
      adresse: string | null;
      ville: string | null;
      machine_id: string | null;
      machine_libelle: string | null;
      type: string;
      priorite: string | null;
      statut: string;
      notes: string | null;
      piece_attendue: string | null;
      signaux: components["schemas"]["Signal"][];
      pieces_a_emporter: components["schemas"]["PieceAEmporter"][];
      gestes: components["schemas"]["GesteFait"][];
    };
    FilTerrain: {
      technicien: components["schemas"]["Technicien"];
      jour: string;
      jours: string[];
      cartes: components["schemas"]["CarteIntervention"][];
    };
    PieceCatalogue: {
      ref: string;
      designation: string;
      prix_vente_ht: number;
    };
    Geste: {
      planif_id: string;
      technicien_id: string;
      type: "piece_posee" | "devis_demande" | "controle_fait";
      ref_piece?: string | null;
      quantite?: number;
      note?: string | null;
    };
    ReponseGeste: {
      geste: components["schemas"]["GesteFait"];
      action: components["schemas"]["ActionResume"] | null;
    };
    TraceExecution: {
      execution_id: string;
      type: "etape" | "fin" | "erreur";
      etape?: string | null;
      objet?: string | null;
      lignes?: number | null;
      actions?: number | null;
      euros?: number | null;
      duree_ms?: number | null;
      detail?: string | null;
    };
    ReponseRelance: {
      execution_id: string;
      deja_en_cours?: boolean;
    };
    Erreur: {
      detail: string;
      donnees?: { [key: string]: unknown } | null;
    };
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
