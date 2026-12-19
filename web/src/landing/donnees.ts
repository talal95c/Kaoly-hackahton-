/** Données vivantes de la landing. Chaque chiffre de Brévane affiché vient de l'API (chemins relatifs /api/...). */
import { useEffect, useState } from "react";
import type { Meta, ModuleEtat } from "../api/modeles";
import type { DossierDevis, Echelles, Marches, R404A, Resume } from "../demo/api";

export interface Etat<T> {
  data?: T;
  erreur: boolean;
  chargement: boolean;
}

export function useApi<T>(chemin: string): Etat<T> {
  const [etat, setEtat] = useState<Etat<T>>({ erreur: false, chargement: true });
  useEffect(() => {
    let vivant = true;
    fetch(`/api${chemin}`, { headers: { Accept: "application/json" } })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw new Error(String(r.status));
        return (await r.json()) as T;
      })
      .then((data) => vivant && setEtat({ data, erreur: false, chargement: false }))
      .catch(() => vivant && setEtat({ erreur: true, chargement: false }));
    return () => {
      vivant = false;
    };
  }, [chemin]);
  return etat;
}

export const useMeta = () => useApi<Meta>("/meta");
export const useModules = () => useApi<ModuleEtat[]>("/modules");
export const useMarches = () => useApi<Marches>("/demo/marches");
export const useResume = () => useApi<Resume>("/demo/resume");
export const useDevis = () => useApi<DossierDevis>("/demo/devis");
export const useR404A = () => useApi<R404A>("/demo/r404a");
export const useEchelles = () => useApi<Echelles>("/demo/echelles");

/**
 * Les termes de l'offre commerciale : des constantes produit, pas des données de Brévane.
 * Tout multiple de retour affiché est calculé à partir de ces termes et des chiffres de l'API.
 */
export const OFFRE = {
  /** Abonnement mensuel, hors taxes. */
  prixMensuel: 1500,
  /** Seuil de la garantie : factures oubliées à faire émettre… */
  garantieMontant: 15000,
  /** …dans ce nombre de premiers jours, sinon le mois n'est pas facturé. */
  garantieJours: 30,
} as const;

/** Une valeur d'indicateur d'un module, par sa clé (jamais de chiffre écrit en dur). */
export function indicateur(modules: ModuleEtat[] | undefined, module: string, cle: string): number | undefined {
  const m = modules?.find((x) => x.manifeste.id === module);
  return m?.indicateurs.find((i) => i.cle === cle)?.valeur ?? undefined;
}

/** Le nom du produit, tel que le public le voit. Les textes de l'API disent encore « Radar ». */
export const dara = (s: string | null | undefined) => (s ?? "").replace(/Radar/g, "Dara");

const nombreFmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const decimalFmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const euroFmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euroCourtFmt = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Un tiret, jamais un chiffre inventé, tant que l'API n'a pas répondu. */
export const ATTENTE = "—";
export const nombre = (n?: number | null) => (n == null ? ATTENTE : nombreFmt.format(n));
export const decimal = (n?: number | null) => (n == null ? ATTENTE : decimalFmt.format(n));
export const pourcent = (n?: number | null) => (n == null ? ATTENTE : `${decimalFmt.format(n)}\u202f%`);
export const euros = (n?: number | null) => (n == null ? ATTENTE : euroFmt.format(n));
export const eurosCourts = (n?: number | null) => (n == null ? ATTENTE : euroCourtFmt.format(n));
export const dateLongue = (iso?: string | null) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    : ATTENTE;
