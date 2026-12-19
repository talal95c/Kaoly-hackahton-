/** Formats fr-FR et libellés humains. Aucune valeur technique (snake_case, null, NaN) ne doit atteindre l'écran. */

const euros2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const euros0 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const centimes = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const nombre = new Intl.NumberFormat("fr-FR");
const nombre1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const pourcent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

const fini = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** 1 105,00 € */
export const formatMontant = (v: number | null | undefined) => (fini(v) ? euros2.format(v) : "—");
/** 1 105 € (grands chiffres) */
export const formatMontantArrondi = (v: number | null | undefined) => (fini(v) ? euros0.format(v) : "—");
/** 0,0042 € (coûts d'appels au modèle) */
export const formatCout = (v: number | null | undefined) => (fini(v) ? centimes.format(v) : "—");
/** 1 234 k€ compact pour les pastilles */
export function formatMontantCourt(v: number | null | undefined): string {
  if (!fini(v)) return "—";
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${nombre1.format(v / 1_000_000)} M€`;
  if (abs >= 10_000) return `${nombre.format(Math.round(v / 1000))} k€`;
  return euros0.format(v);
}
export const formatNombre = (v: number | null | undefined) => (fini(v) ? nombre.format(v) : "—");
export const formatDecimal = (v: number | null | undefined) => (fini(v) ? nombre1.format(v) : "—");
/** 0,42 → 42 % */
export const formatPourcent = (v: number | null | undefined) => (fini(v) ? pourcent.format(v) : "—");

export function formatDuree(ms: number | null | undefined): string {
  if (!fini(ms)) return "—";
  if (ms < 1000) return `${nombre.format(Math.round(ms))} ms`;
  const s = ms / 1000;
  if (s < 60) return `${nombre1.format(s)} s`;
  const min = Math.floor(s / 60);
  return `${min} min ${Math.round(s % 60)} s`;
}

/** Lit « 2026-11-26 » comme une date locale (sans décalage de fuseau) ; accepte aussi un horodatage complet. */
export function lireDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  const jour = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const d = jour ? new Date(Number(jour[1]), Number(jour[2]) - 1, Number(jour[3])) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

const fmtDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const fmtDateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fmtDateHeure = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** 26 novembre 2026 */
export const formatDate = (v: string | null | undefined) => {
  const d = lireDate(v);
  return d ? fmtDate.format(d) : "—";
};
export const formatDateCourte = (v: string | null | undefined) => {
  const d = lireDate(v);
  return d ? fmtDateCourte.format(d) : "—";
};
/** jeudi 26 novembre */
export const formatJour = (v: string | null | undefined) => {
  const d = lireDate(v);
  return d ? fmtJour.format(d) : "—";
};
export const formatJourCourt = (v: string | null | undefined) => {
  const d = lireDate(v);
  return d ? fmtJourCourt.format(d) : "—";
};
export const formatHeure = (v: string | null | undefined) => {
  const d = lireDate(v);
  return d ? fmtHeure.format(d) : "—";
};
/** 26 novembre 2026 à 14:05 */
export const formatDateHeure = (v: string | null | undefined) => {
  const d = lireDate(v);
  return d ? fmtDateHeure.format(d).replace(" ", " ") : "—";
};

/** Nombre de jours entre la date de référence et l'échéance (négatif = dépassée). */
export function joursAvant(echeance: string | null | undefined, reference: string | null | undefined): number | null {
  const e = lireDate(echeance);
  const r = lireDate(reference);
  if (!e || !r) return null;
  return Math.round((e.getTime() - r.getTime()) / 86_400_000);
}

export function formatDelai(jours: number | null): string {
  if (jours === null) return "";
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "demain";
  if (jours === -1) return "depuis hier";
  if (jours < 0) return `dépassée de ${nombre.format(-jours)} jours`;
  return `dans ${nombre.format(jours)} jours`;
}

/** Dernier recours : « facture_a_emettre » → « Facture a emettre ». */
export function texteHumain(v: string | null | undefined): string {
  if (!v) return "";
  const t = v.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const choisir = (table: Record<string, string>, v: string | null | undefined) => (v ? table[v] ?? texteHumain(v) : "");

export const LIBELLES_STATUT: Record<string, string> = {
  a_valider: "À valider",
  validee: "Validée",
  deposee: "Dans la boîte d'envoi",
  encaissee: "Encaissée",
  ignoree: "Ignorée",
};
export const libelleStatut = (v: string | null | undefined) => choisir(LIBELLES_STATUT, v);

export const LIBELLES_SITE: Record<string, string> = { paris: "Paris", lyon: "Lyon" };
export const libelleSite = (v: string | null | undefined) => choisir(LIBELLES_SITE, v);

export const LIBELLES_NATURE: Record<string, string> = {
  recurrent_annuel: "Récurrent, par an",
  ponctuel: "Ponctuel",
  tresorerie: "Trésorerie à encaisser",
};
export const libelleNature = (v: string | null | undefined) => choisir(LIBELLES_NATURE, v);

const TYPES_ACTION: Record<string, string> = {
  facture_a_emettre: "Facture à émettre",
  relance_impaye: "Relance d'impayé",
  devis_remplacement: "Devis de remplacement",
  devis_a_envoyer: "Devis à envoyer",
  avoir_a_emettre: "Avoir à émettre",
  reconquete: "Contrat à reconquérir",
  abonnement: "Abonnement à proposer",
  renouvellement: "Contrat à renouveler",
  devis_a_relancer: "Devis à relancer",
  relance_devis: "Relance de devis",
  controle_etancheite: "Contrôle d'étanchéité",
  proposition_contrat: "Proposition de contrat",
  renouvellement_contrat: "Renouvellement de contrat",
  revision_contrat: "Révision de contrat",
  dossier_garantie: "Dossier de garantie",
  avoir: "Avoir",
};
export const libelleTypeAction = (v: string | null | undefined) => choisir(TYPES_ACTION, v);

const TYPES_DOCUMENT: Record<string, string> = {
  facture: "Facture",
  relance: "Relance",
  devis: "Devis",
  proposition: "Proposition",
  dossier_garantie: "Dossier de garantie",
  avoir: "Avoir",
  courrier: "Courrier",
};
export const libelleTypeDocument = (v: string | null | undefined) => choisir(TYPES_DOCUMENT, v);

const NIVEAUX: Record<string, string> = { masse: "Modèle rapide", argumente: "Modèle fort" };
export const libelleNiveau = (v: string | null | undefined) => choisir(NIVEAUX, v);

const EVENEMENTS: Record<string, string> = {
  creee: "Détectée",
  redigee: "Document rédigé",
  controlee: "Document contrôlé",
  validee: "Validée",
  modifiee: "Document modifié",
  ignoree: "Ignorée",
  deposee: "Déposée dans la boîte d'envoi",
  encaissee: "Encaissée",
  retablie: "Remise à valider",
  geste_terrain: "Geste d'un technicien",
  execution: "Exécution de Radar",
  rejet_controleur: "Rejetée par le contrôleur",
};
export const libelleEvenement = (v: string | null | undefined) => choisir(EVENEMENTS, v);

export function libelleActeur(v: string | null | undefined): string {
  if (!v) return "";
  if (v === "radar") return "Radar";
  if (v === "bureau") return "Bureau";
  if (v.startsWith("technicien:")) return `Technicien ${v.slice("technicien:".length)}`;
  if (v.startsWith("ia:")) return `IA (${v.slice(3)})`;
  return texteHumain(v);
}

const GESTES: Record<string, string> = {
  piece_posee: "Pièce posée",
  devis_demande: "Devis demandé",
  controle_fait: "Contrôle d'étanchéité fait",
};
export const libelleGeste = (v: string | null | undefined) => choisir(GESTES, v);

const UNITES: Record<string, string> = { eur: "€", nombre: "", pourcent: "%", jours: "jours" };
export function formatIndicateur(valeur: number, unite: string | undefined): string {
  if (unite === "eur") return formatMontantArrondi(valeur);
  if (unite === "pourcent") return formatPourcent(valeur > 1 ? valeur / 100 : valeur);
  if (unite === "jours") return `${formatDecimal(valeur)} jours`;
  return `${formatNombre(valeur)}${UNITES[unite ?? ""] ? ` ${UNITES[unite ?? ""]}` : ""}`;
}

/** Valeur brute d'une cellule de fichier (preuve, ligne du socle) rendue lisible. */
export function formatValeurBrute(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined || v === "") return "vide";
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (typeof v === "number") return Number.isFinite(v) ? nombre.format(v) : "vide";
  if (v === "NaN" || v === "nan" || v === "None" || v === "null") return "vide";
  return v;
}

export function libelleOrigine(origine: string | null | undefined, modele?: string | null, precalcule?: boolean, redigeLe?: string | null): string {
  if (origine === "ia") {
    if (precalcule) return redigeLe ? `Rédigé à l'avance le ${formatDate(redigeLe)}${modele ? ` par ${modele}` : ""}` : "Rédigé à l'avance par le modèle";
    return modele ? `Rédigé par ${modele}` : "Rédigé par le modèle";
  }
  if (origine === "modifie") return "Modifié par le bureau";
  if (origine === "gabarit") return "Gabarit rempli par le code";
  return "Pas encore de document";
}

export const libelleOrigineCourte = (v: string | null | undefined) =>
  v === "ia" ? "IA" : v === "modifie" ? "Modifié" : v === "gabarit" ? "Gabarit" : "—";

export function pluriel(n: number, singulier: string, plurielForme?: string): string {
  return `${formatNombre(n)} ${n > 1 ? plurielForme ?? `${singulier}s` : singulier}`;
}
