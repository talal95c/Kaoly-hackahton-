/**
 * Le scénario de la démo : le parcours normal du produit, déroulé sur le dossier Hôtel Le Opale.
 * Aucune étape n'avance seule : chaque passage est déclenché par un geste réel (un clic dans le produit,
 * un événement du journal reçu par le flux SSE, un changement de profil). Pas de bouton « Suivant ».
 */

export type IdEtape =
  | "integration"
  | "terrain"
  | "devis-pret"
  | "validation"
  | "vers-presidente"
  | "presidente"
  | "onglet-devis"
  | "onglet-r404a"
  | "resume";

/** Identifiants des éléments du produit que le halo peut désigner (attribut data-demo-cible). */
export type IdCible =
  | "suggestion-devis"
  | "ouvrir-terrain"
  | "ouvrir-devis"
  | "valider-devis"
  | "profil-presidente"
  | "insight-devis"
  | "insight-r404a"
  | "question-resume"
  | "retour-accueil";

export type Etape = {
  id: IdEtape;
  /** Profil attendu à cette étape (Karine Laine, ADV ; Marion Kone, direction générale). */
  profil: "E022" | "E001";
  /** Ce que la personne qui présente fait maintenant : une consigne courte, affichée dans la pastille. */
  consigne: string;
  /** L'élément à cliquer, mis en lumière par le halo. */
  cible?: IdCible;
};

export const ETAPES: readonly Etape[] = [
  { id: "integration", profil: "E022", consigne: "Dara se présente. Demandez-lui les devis.", cible: "suggestion-devis" },
  { id: "terrain", profil: "E022", consigne: "Sur le téléphone : dictez le compte rendu, puis « C'est fait, lance le devis ».", cible: "ouvrir-terrain" },
  { id: "devis-pret", profil: "E022", consigne: "Le technicien a fini. Ouvrez le devis dès qu'il est prêt.", cible: "ouvrir-devis" },
  { id: "validation", profil: "E022", consigne: "Regardez « D'où ça vient », puis validez et envoyez.", cible: "valider-devis" },
  { id: "vers-presidente", profil: "E022", consigne: "Devis envoyé. Passez au profil de Marion, la présidente.", cible: "profil-presidente" },
  { id: "presidente", profil: "E001", consigne: "Ouvrez l'insight des devis.", cible: "insight-devis" },
  { id: "onglet-devis", profil: "E001", consigne: "Ouvrez maintenant l'insight R404A.", cible: "insight-r404a" },
  { id: "onglet-r404a", profil: "E001", consigne: "Demandez à Dara ce qu'on a fait aujourd'hui.", cible: "question-resume" },
  { id: "resume", profil: "E001", consigne: "Revenez à l'accueil pour l'offre.", cible: "retour-accueil" },
];

export const rang = (id: IdEtape) => ETAPES.findIndex((e) => e.id === id);
export const etapeParId = (id: IdEtape) => ETAPES[rang(id)] ?? ETAPES[0];

/** Le dossier de démo, tel que le backend le nomme (radar/demo/api.py : DEMO_PLANIF). */
export const PLANIF_DEMO = "PLAN-2026-0023";

/** Un événement du journal concerne le dossier de démo si son action vient du terrain (…:terrain:PLAN-…). */
export const duDossierDemo = (actionId: string | null) => !!actionId && actionId.endsWith(`:terrain:${PLANIF_DEMO}`);
