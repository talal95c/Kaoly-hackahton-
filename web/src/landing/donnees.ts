/** Live data for the landing page. Every number shown comes from the Radar API (relative /api/... paths). */
import { useEffect, useState } from "react";
import type { Execution, Meta, ModuleEtat, PageActions } from "../api/modeles";

export type Total = { cle: string; libelle: string; actions: number; montant: number; contribution?: number };
export type PageAvecTotaux = PageActions & { totaux?: { par_module?: Total[]; par_statut?: Total[] } };

export interface Etat<T> {
  data?: T;
  erreur: boolean;
}

export function useApi<T>(chemin: string): Etat<T> {
  const [etat, setEtat] = useState<Etat<T>>({ erreur: false });
  useEffect(() => {
    let vivant = true;
    fetch(`/api${chemin}`, { headers: { Accept: "application/json" } })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw new Error(String(r.status));
        return (await r.json()) as T;
      })
      .then((data) => vivant && setEtat({ data, erreur: false }))
      .catch(() => vivant && setEtat({ erreur: true }));
    return () => {
      vivant = false;
    };
  }, [chemin]);
  return etat;
}

export const useMeta = () => useApi<Meta>("/meta");
export const useModules = () => useApi<ModuleEtat[]>("/modules");
export const useExecutions = () => useApi<Execution[]>("/executions");
export const useActions = (requete: string) => useApi<PageAvecTotaux>(`/actions${requete}`);

const nombreFmt = new Intl.NumberFormat("en-GB");
const euroFmt = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euroCourtFmt = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** A dash, never an invented number, while the API has not answered. */
export const ATTENTE = "—";
export const nombre = (n?: number | null) => (n == null ? ATTENTE : nombreFmt.format(Math.round(n)));
export const euros = (n?: number | null) => (n == null ? ATTENTE : euroFmt.format(n));
export const eurosCourts = (n?: number | null) => (n == null ? ATTENTE : euroCourtFmt.format(n));
export const dateLongue = (iso?: string | null) =>
  iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ATTENTE;
