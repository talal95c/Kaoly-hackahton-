/** Accès aux routes /api/demo : tout chiffre du parcours vient d'ici. */
import { useEffect, useRef } from "react";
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
export const useR404A = () => useQuery({ queryKey: ["demo", "r404a"], queryFn: () => lire<R404A>("/api/demo/r404a") });
export const useMarches = () => useQuery({ queryKey: ["demo", "marches"], queryFn: () => lire<Marches>("/api/demo/marches") });
export const useResume = () => useQuery({ queryKey: ["demo", "resume"], queryFn: () => lire<Resume>("/api/demo/resume") });

/** Écoute le journal (SSE) : chaque événement réel rafraîchit les données de la démo. Aucun minuteur. */
export function useFluxDemo(surEvenement?: (e: { id: number; type: string; action_id: string | null }) => void) {
  const qc = useQueryClient();
  const rappel = useRef(surEvenement);
  rappel.current = surEvenement;
  useEffect(() => {
    const source = new EventSource("/api/demo/flux");
    source.onmessage = (m) => {
      const e = JSON.parse(m.data);
      qc.invalidateQueries({ queryKey: ["demo"] });
      if (e.action_id) qc.invalidateQueries({ queryKey: ["action", e.action_id] });
      rappel.current?.(e);
    };
    return () => source.close();
  }, [qc]);
}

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
