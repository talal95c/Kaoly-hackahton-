/** Accès aux routes /api/demo : tout chiffre du parcours vient d'ici. */
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

async function lire<T>(chemin: string): Promise<T> {
  const r = await fetch(chemin);
  if (!r.ok) {
    let detail = `Erreur ${r.status}`;
    try {
      detail = (await r.json()).detail ?? detail;
    } catch {
      /* corps vide */
    }
    throw new Error(detail);
  }
  return r.json() as Promise<T>;
}

export async function envoyer<T>(chemin: string, corps?: unknown): Promise<T> {
  const r = await fetch(chemin, {
    method: "POST",
    headers: corps === undefined ? undefined : { "content-type": "application/json" },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  if (!r.ok) {
    let detail = `Erreur ${r.status}`;
    try {
      detail = (await r.json()).detail ?? detail;
    } catch {
      /* corps vide */
    }
    throw new Error(detail);
  }
  return r.json() as Promise<T>;
}

export type Citation = { qui: string; citation: string; fichier: string };

export type Integration = {
  sources: { fichier: string; contenu: string; outil: string; agence: string; lignes: number }[];
  echanges: { appels: number; courriels: number; teams: number };
  lignes_lues: number;
  duree_ms: number | null;
  clients: number;
  machines: number;
  interventions: number;
  date_reference: string;
};

export type Etape = { cle: "terrain" | "demande" | "devis" | "validation" | "envoi"; libelle: string; fait_le: string | null };

export type DossierDevis = {
  evenement_terrain: EvenementTerrain;
  citation: Citation | null;
  mesures: {
    part_devis_rapides_pct: number | null;
    delai_median_envoi_jours: number | null;
    signature_rapide_pct: number | null;
    signature_lente_pct: number | null;
    source: string;
  };
  dossier: {
    planif_id: string;
    date: string;
    creneau: string;
    client_nom: string;
    machine_id: string;
    technicien_id: string;
    technicien_nom: string;
    machine: string;
    fluide: string | null;
    age_ans: number | null;
  };
  etapes: Etape[];
  devis_action_id: string | null;
  facture_action_id: string | null;
};

export type R404A = {
  regle: string | null;
  citation: Citation | null;
  machines_r404a: number | null;
  clients_r404a: number | null;
  machines_pannes: number | null;
  signature_rapide_pct: number | null;
  signature_lente_pct: number | null;
  fin_entretien: string;
  villes: { ville: string; code_postal: string; machines: number }[];
  tournees: { total: number; exemples: { date: string; client_nom: string; machine: string; technicien: string | null }[] };
  mois_creux: { mois: string; interventions_par_mois: number }[];
  /** Parc R404A par code postal (les 40 premiers), avec les machines déjà sur les tournées de la semaine. */
  parc_par_cp: { code_postal: string; ville: string; machines: number; sur_tournees: number }[];
  /** Plan de remplacement prévisionnel, mois par mois jusqu'à l'échéance (capacité des équipes, mois creux renforcés). */
  plan_mensuel: { mois: string; machines: number; cumul: number; creux: boolean }[];
  capacite_mensuelle: number | null;
  methode_plan: string | null;
  proposition: {
    action_id: string;
    client_nom: string;
    machine: string;
    machine_id: string;
    pannes_24_mois: number;
    montant_ht: number;
    visite: string | null;
    mois_creux: string;
    creneaux: { date: string; libelle: string }[];
    script: string;
    preuves: { fichier: string; ligne: number | null; libelle: string }[];
  } | null;
};

export type Marches = {
  marches: { module: string; libelle: string; actions: number; resultat_attendu: number }[];
  total: number;
  definition: string;
};

export type Resume = {
  marches: Marches;
  pendant_la_demo: { horodatage: string; libelle: string; acteur: string }[];
  m3: {
    encore_facturables: number | null;
    montant_encore_facturable: number | null;
    perdues_lyon: number | null;
    montant_perdu_lyon: number | null;
    citation: Citation | null;
  };
};

export const useIntegration = () => useQuery({ queryKey: ["demo", "integration"], queryFn: () => lire<Integration>("/api/demo/integration") });
export const useDossierDevis = () => useQuery({ queryKey: ["demo", "devis"], queryFn: () => lire<DossierDevis>("/api/demo/devis") });
/** POST /api/demo/demarrer : remet le dossier Opale à zéro (coupure du journal) et préchauffe les rédactions IA. */
export type Demarrage = { coupure: number; horodatage: string; prechauffe: { devis: boolean; r404a: boolean } };

/** GET /api/demo/devis/etats : l'état de chaque devis (export commercial + journal de la démo). */
export type EtatDevis = "demande" | "pret" | "envoye" | "signe" | "relance";
export type LigneDevis = {
  id: string;
  client_nom: string;
  objet: string;
  montant_ht: number | null;
  etat: EtatDevis;
  /** Libellé prêt à afficher, par ex. « Envoyé aujourd'hui », « Relancé il y a 3 jours ». */
  libelle_etat: string;
  date_etat: string | null;
  site: "paris" | "lyon" | null;
  action_id: string | null;
  /** Vrai pour le devis du dossier de démo (Hôtel Le Opale). */
  demo: boolean;
};
export type DevisEtats = { lignes: LigneDevis[]; comptes: Record<EtatDevis, number>; source: string };
export const useDevisEtats = () => useQuery({ queryKey: ["demo", "devis-etats"], queryFn: () => lire<DevisEtats>("/api/demo/devis/etats") });

export const useR404A = () => useQuery({ queryKey: ["demo", "r404a"], queryFn: () => lire<R404A>("/api/demo/r404a") });
export const useMarches = () => useQuery({ queryKey: ["demo", "marches"], queryFn: () => lire<Marches>("/api/demo/marches") });
export const useResume = () => useQuery({ queryKey: ["demo", "resume"], queryFn: () => lire<Resume>("/api/demo/resume") });

/** Un seul flux SSE du journal pour toute la session ; il se reconnecte seul (EventSource) et expose son état. */
type Ecouteur = (e: { id: number; type: string; action_id: string | null }) => void;
const ecouteurs = new Set<Ecouteur>();
const etats = new Set<(s: "ouvert" | "connexion") => void>();
let source: EventSource | null = null;
let etatFlux: "ouvert" | "connexion" = "connexion";
function brancher() {
  if (source) return;
  source = new EventSource("/api/demo/flux");
  const poser = (s: "ouvert" | "connexion") => {
    etatFlux = s;
    etats.forEach((f) => f(s));
  };
  source.onopen = () => poser("ouvert");
  source.onerror = () => poser("connexion");
  source.onmessage = (m) => {
    const e = JSON.parse(m.data);
    ecouteurs.forEach((f) => f(e));
  };
}

export function useEtatFlux() {
  const [s, setS] = useState(etatFlux);
  useEffect(() => {
    brancher();
    etats.add(setS);
    return () => void etats.delete(setS);
  }, []);
  return s;
}

/** Chaque événement réel du journal rafraîchit les données de la session. Aucun minuteur. */
export function useFluxDemo(surEvenement?: Ecouteur) {
  const qc = useQueryClient();
  const rappel = useRef(surEvenement);
  rappel.current = surEvenement;
  useEffect(() => {
    brancher();
    const f: Ecouteur = (e) => {
      qc.invalidateQueries({ queryKey: ["demo"] });
      rappel.current?.(e);
    };
    ecouteurs.add(f);
    return () => void ecouteurs.delete(f);
  }, [qc]);
}

export function ilYa(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "à l'instant";
  const m = Math.round(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return `il y a ${j} jour${j > 1 ? "s" : ""}`;
}

export type Echelle = {
  libelle: string;
  etablissements?: number;
  machines?: number;
  clients?: number;
  valeur: number;
  bas: number;
  haut: number;
  estimation: boolean;
  source: { libelle: string; annee_donnee?: number; source?: string; url: string | null; consulte_le?: string };
};
export type Echelles = {
  nature: string;
  methode: string;
  breve: Echelle;
  france: Echelle;
  europe: Echelle;
  reglement: { libelle: string; url: string; fin_entretien: string };
};
export const useEchelles = () => useQuery({ queryKey: ["demo", "echelles"], queryFn: () => lire<Echelles>("/api/demo/echelles") });

export type EvenementTerrain = {
  technicien_nom: string;
  metier: string | null;
  ou: string;
  dit: string | null;
  gestes: string[];
  horodatage: string;
} | null;

export const grandMontant = (v: number) =>
  v >= 1e9
    ? `${(v / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}\u202fMd€`
    : `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: v >= 1e8 ? 0 : 1 })}\u202fM€`;

export const nombre = (v: number | null | undefined, decimales = 0) =>
  v == null ? "—" : v.toLocaleString("fr-FR", { maximumFractionDigits: decimales, minimumFractionDigits: 0 });
export const euros = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
export const millions = (v: number | null | undefined) =>
  v == null ? "—" : `${(v / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} M€`;
export const dateLongue = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "—";
export const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export const minusculeInitiale = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
