/**
 * PROTOTYPE · DONNÉES EN DUR.
 *
 * Tout ce fichier est figé à la main pour prototyper le parcours de démo (docs/RADAR.md, section 10).
 * Les valeurs sont relevées dans data/ et dans docs/RADAR.md, mais rien n'est calculé ici.
 * Avant toute fusion dans main, chaque constante doit être remplacée par un appel à l'API (/api/...).
 */

export type Module = "m2" | "m3" | "m7";

export type Role = { id: string; nom: string; poste: string; phrase: string; modules: Module[] | "tous" };

export const ROLES: Role[] = [
  { id: "pdg", nom: "Marion Kone", poste: "Présidente", phrase: "L'argent récupéré, signé et encaissé, module par module.", modules: "tous" },
  { id: "daf", nom: "Lina Poirier", poste: "Direction financière", phrase: "Les factures oubliées et les erreurs avant envoi.", modules: ["m3", "m7"] },
  { id: "adv", nom: "Karine Laine", poste: "Administration des ventes", phrase: "Des devis pré-remplis, calés sur les prix déjà signés.", modules: ["m2"] },
  { id: "rec", nom: "Anthony Traoré", poste: "Recouvrement", phrase: "Les relances dans l'ordre, et les litiges réglés seuls.", modules: ["m7", "m3"] },
];

export const DATE_DONNEES = "1er décembre 2026";

export const MODULES: Record<Module, { code: string; nom: string }> = {
  m2: { code: "M2", nom: "R404A" },
  m3: { code: "M3", nom: "Tout facturer" },
  m7: { code: "M7", nom: "Recouvrement" },
};

/** Les chiffres de la file (docs/RADAR.md, section 4). */
export const RESUME = [
  { code: "M3", libelle: "interventions à facturer", valeur: "293", montant: "66,7 k€" },
  { code: "M2", libelle: "RDV cette semaine sur une machine au R404A", valeur: "57", montant: "" },
  { code: "M7", libelle: "factures jamais relancées", valeur: "978", montant: "804 k€ TTC" },
  { code: "M4", libelle: "contrôles d'étanchéité à proposer", valeur: "78", montant: "" },
  { code: "M6", libelle: "garanties à réclamer", valeur: "17", montant: "4,3 k€" },
];

export type Action = {
  id: string;
  module: Module;
  client: string;
  site: "Paris" | "Lyon";
  quoi: string;
  pourquoi: string;
  montant: string;
  echeance: string;
  urgent?: boolean;
  ecran: Ecran;
};

export type Ecran = "role" | "carte" | "file" | "basilic" | "client" | "machine" | "devis" | "relance" | "envois" | "terrain";

export const ACTIONS: Action[] = [
  {
    id: "LY26-5799",
    module: "m3",
    client: "Le Bistrot Basilic Bis 74",
    site: "Lyon",
    quoi: "Facturer le bon LY26-5799",
    pourquoi: "Compresseur remplacé le 26 novembre, aucune facture",
    montant: "1 105 €",
    echeance: "avant le 7 janv.",
    urgent: true,
    ecran: "basilic",
  },
  {
    id: "EQ-207240",
    module: "m2",
    client: "Hôtel Le Opale Centre 62",
    site: "Paris",
    quoi: "Proposer le remplacement de la chambre froide",
    pourquoi: "R404A, 17ᵉ année, 6 interventions depuis juillet 2025, pas de contrat",
    montant: "7 666 €",
    echeance: "visite jeu. 3 déc.",
    urgent: true,
    ecran: "client",
  },
  {
    id: "RESTO-CAMPUS",
    module: "m7",
    client: "Resto'Campus (16 restaurants)",
    site: "Paris",
    quoi: "Relancer 19 factures en un seul envoi",
    pourquoi: "Échues depuis août, jamais relancées",
    montant: "7 370 € TTC",
    echeance: "en retard",
    ecran: "relance",
  },
  {
    id: "FA2026-012299",
    module: "m7",
    client: "Boulangerie Doré Centre 88",
    site: "Paris",
    quoi: "Émettre un avoir avant de relancer",
    pourquoi: "Dépannage facturé alors que le contrat Premium couvre tout",
    montant: "1 413 € TTC",
    echeance: "litige",
    ecran: "relance",
  },
];

/* ---------- M3 · le bon du Bistrot Basilic ---------- */

export const BASILIC = {
  bon: "LY26-5799",
  client: "Le Bistrot Basilic Bis 74",
  code: "411LY0374",
  adresse: "140 rue Sainte-Catherine, 69001 Lyon",
  date: "jeudi 26 novembre 2026",
  type: "Retour",
  materiel: "le groupe froid cuisine",
  observation: "COMPRESSEUR HERMÉTIQUE REMPLACÉ RÉF COMP-GLA-100, REMISE EN ROUTE, CONTRÔLE OK",
  piece: "COMP-GLA-100",
  signe: "LMA",
  candidats: [
    { nom: "Lucas Maillard", poste: "Technicien frigoriste, Vénissieux", retenu: true, raison: "Un groupe froid relève du frigoriste." },
    { nom: "Laurent Maillard", poste: "Technicien cuisine pro, Vénissieux", retenu: false, raison: "Cuisine professionnelle, pas de froid." },
    { nom: "Leïla Martinez", poste: "Saisie des rapports, Vénissieux", retenu: false, raison: "N'intervient pas chez les clients." },
    { nom: "Laurent Marty", poste: "Chef d'équipe, Gennevilliers", retenu: false, raison: "Site de Paris." },
  ],
  lignes: [
    { libelle: "Compresseur hermétique Glacéo 100 (COMP-GLA-100)", detail: "prix catalogue", montant: "1 019,48 €" },
    { libelle: "Main-d'œuvre, 18 min sur site", detail: "1 h minimum, tarif Lyon 86 €/h", montant: "86,00 €" },
    { libelle: "Déplacement", detail: "retour : jamais refacturé", montant: "0,00 €" },
  ],
  total: "1 105,48 € HT",
  joursRestants: 37,
  joursEcoules: 5,
  limite: "jeudi 7 janvier 2027",
};

/* ---------- M2 · l'Hôtel Le Opale ---------- */

export const OPALE = {
  nom: "Hôtel Le Opale Centre 62",
  code: "CLI-18816",
  segment: "Hôtel",
  adresse: "173 avenue Jean Jaurès, 93500 Pantin",
  contact: "Benoît Julien",
  courriel: "direction@hotelleopalecentre62.fr",
  depuis: "avril 2018",
  commercial: "Franck Maillard",
  contrat: "Aucun contrat",
  chiffres: [
    { v: "10", l: "machines" },
    { v: "2", l: "au R404A" },
    { v: "1 811 €", l: "réparations en 24 mois" },
    { v: "0", l: "contrat" },
  ],
  machines: [
    { id: "EQ-207240", type: "Chambre froide négative", marque: "Glacéo GLA-CF549", annee: "2010", fluide: "R404A · 18,57 kg", alerte: true },
    { id: "EQ-207235", type: "Machine à glaçons", marque: "Frigonord FRI-MÀ281", annee: "2018", fluide: "R404A · 0,47 kg", alerte: false },
    { id: "EQ-207224", type: "Armoire réfrigérée", marque: "Kalda KAL-AR762", annee: "2020", fluide: "R290 · 0,15 kg", alerte: false },
    { id: "EQ-207253", type: "Saladette", marque: "Inoxa INO-S/237", annee: "2024", fluide: "R290 · 0,12 kg", alerte: false },
    { id: "EQ-207206", type: "Four mixte", marque: "Inoxa INO-FM732", annee: "2020", fluide: "", alerte: false },
    { id: "EQ-207200", type: "Lave-vaisselle à capot", marque: "Inoxa INO-LÀ483", annee: "2008", fluide: "", alerte: false },
  ],
  prochaineVisite: { date: "jeudi 3 décembre", heure: "8 h – 10 h", technicien: "Maxime Bourgeois", ref: "PLAN-2026-0023" },
};

export const MACHINE = {
  id: "EQ-207240",
  type: "Chambre froide négative",
  marque: "Glacéo GLA-CF549",
  serie: "GL10324860",
  miseEnService: "juin 2010",
  age: "17ᵉ année",
  emplacement: "Groupe froid sur le toit",
  fluide: "R404A",
  charge: "18,57 kg",
  co2: "72,8 t éq. CO2",
  controle: "tous les 6 mois",
  historique: [
    { date: "18 juil. 2025", type: "Dépannage", texte: "Claque au démarrage. Réarmement sécurité HP, condenseur encrassé nettoyé." },
    { date: "29 janv. 2026", type: "Dépannage", texte: "Claque au démarrage. Dégivrage manuel et réglage du régulateur. « Surveiller. »" },
    { date: "8 juin 2026", type: "Dépannage", texte: "La chambre est à 12 °C. Porte mal fermée, explications au client." },
    { date: "9 sept. 2026", type: "Dépannage", texte: "Claque au démarrage. Dégivrage manuel et réglage du régulateur." },
    { date: "24 nov. 2026", type: "Dépannage P1", texte: "Écran éteint, ne démarre plus. Régulateur REGUL-GLA-100 absent du kit, à commander." },
    { date: "25 nov. 2026", type: "Retour", texte: "Régulateur électronique changé (REGUL-GLA-100)." },
  ],
};

/** La répartition des lignes est illustrative ; seul le total est calé sur le prix médian signé. */
export const DEVIS = {
  numero: "DV26-R404A-0023",
  objet: "Remplacement de la chambre froide négative au R404A",
  lignes: [
    { libelle: "Groupe de condensation au R449A et évaporateur, chambre négative", montant: "6 180,00 €" },
    { libelle: "Récupération et traitement des 18,57 kg de R404A", montant: "486,00 €" },
    { libelle: "Pose, mise en service et premier contrôle d'étanchéité", montant: "1 000,00 €" },
  ],
  total: "7 666,00 € HT",
  repere: "Prix médian des devis de chambre froide négative acceptés en 24 mois : 7 666 €.",
  pourquoi: [
    "Depuis le 1er janvier 2025, une installation au R404A ne peut plus être entretenue qu'avec du gaz recyclé. Cette tolérance s'arrête fin 2029.",
    "Votre chambre froide a demandé 6 interventions depuis juillet 2025, et 1 811 € de réparations en 24 mois.",
    "Avec 72,8 t équivalent CO2, elle doit être contrôlée tous les 6 mois. Le R449A divise ce chiffre par près de trois.",
  ],
  signature: "Les devis envoyés en moins de 2 jours sont signés à 50 %, contre 34 % au-delà.",
};

/* ---------- M7 · recouvrement ---------- */

export const RELANCE = {
  chaine: "Resto'Campus",
  factures: 19,
  sites: 16,
  total: "7 370,29 € TTC",
  plusAncienne: "FA2026-007743 · échue le 26 août",
  delai: "Les chaînes paient en 102 jours (médiane), les indépendants en 35.",
  exemples: [
    { numero: "FA2026-007743", site: "Paris 9e", echeance: "26 août", montant: "205,20 €" },
    { numero: "FA2026-007679", site: "Évry-Courcouronnes", echeance: "2 sept.", montant: "110,40 €" },
    { numero: "FA2026-007911", site: "Paris 7e", echeance: "14 sept.", montant: "156,06 €" },
    { numero: "FA2026-009150", site: "Clichy", echeance: "26 sept.", montant: "205,20 €" },
    { numero: "FA2026-009813", site: "Clichy", echeance: "12 oct.", montant: "426,00 €" },
  ],
  courriel:
    "Bonjour,\n\nVous trouverez ci-dessous le relevé des 19 factures restant dues pour vos 16 restaurants, pour un total de 7 370,29 € TTC. La plus ancienne est échue depuis le 26 août.\n\nPour vous simplifier la tâche, toutes sont réunies dans un seul relevé, classées par restaurant. Pouvez-vous nous indiquer la date de règlement prévue ?\n\nBien cordialement,\nAnthony Traoré\nRecouvrement, Brévane Froid & Cuisine",
};

export const LITIGE = {
  client: "Boulangerie Doré Centre 88",
  facture: "FA2026-012299",
  date: "23 octobre 2026",
  montant: "1 413,17 € TTC",
  contrat: "CT-IDF-0821 · Premium, actif depuis septembre 2021",
  regle: "Premium : ni pièces, ni main-d'œuvre, ni déplacement facturés.",
  decision: "Avoir de 1 413,17 € TTC, la facture n'était pas due.",
};
