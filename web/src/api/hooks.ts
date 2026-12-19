/** Hooks react-query : une clé par ressource, invalidées ensemble après chaque décision. */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { ActionDetail, DocumentModifie, FiltresActions, Geste, VerbeAction } from "./modeles";

export const cles = {
  meta: ["meta"] as const,
  modules: ["modules"] as const,
  actions: (f: FiltresActions) => ["actions", f] as const,
  action: (id: string) => ["action", id] as const,
  compteur: ["compteur"] as const,
  boiteEnvoi: ["boite-envoi"] as const,
  architecture: ["architecture"] as const,
  techniciens: ["terrain", "techniciens"] as const,
  fil: (t: string, jour?: string) => ["terrain", "fil", t, jour ?? ""] as const,
  pieces: (q: string) => ["terrain", "pieces", q] as const,
};

export const useMeta = () => useQuery({ queryKey: cles.meta, queryFn: api.meta });
export const useModules = () => useQuery({ queryKey: cles.modules, queryFn: api.modules });
export const useActions = (f: FiltresActions) =>
  useQuery({ queryKey: cles.actions(f), queryFn: () => api.actions(f), placeholderData: keepPreviousData });
export const useAction = (id: string) => useQuery({ queryKey: cles.action(id), queryFn: () => api.action(id) });
export const useCompteur = () => useQuery({ queryKey: cles.compteur, queryFn: api.compteur });
export const useBoiteEnvoi = () => useQuery({ queryKey: cles.boiteEnvoi, queryFn: api.boiteEnvoi });
export const useArchitecture = () => useQuery({ queryKey: cles.architecture, queryFn: api.architecture });
export const useTechniciens = () => useQuery({ queryKey: cles.techniciens, queryFn: api.techniciens });
export const useFil = (technicienId: string | null, jour?: string) =>
  useQuery({
    queryKey: cles.fil(technicienId ?? "", jour),
    queryFn: () => api.fil(technicienId as string, jour),
    enabled: Boolean(technicienId),
    placeholderData: keepPreviousData,
  });
export const usePieces = (q: string) =>
  useQuery({ queryKey: cles.pieces(q), queryFn: () => api.pieces(q), enabled: q.trim().length >= 2 });

/** Après une décision, tout ce qui en dépend est relu : file, compteur, modules, boîte d'envoi. */
export function rafraichirApresDecision(client: QueryClient, detail?: ActionDetail) {
  if (detail) client.setQueryData(cles.action(detail.action.id), detail);
  void client.invalidateQueries({ queryKey: ["actions"] });
  void client.invalidateQueries({ queryKey: cles.compteur });
  void client.invalidateQueries({ queryKey: cles.modules });
  void client.invalidateQueries({ queryKey: cles.boiteEnvoi });
  void client.invalidateQueries({ queryKey: cles.meta });
}

export function useDecision(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (verbe: VerbeAction) => api.transition(id, verbe),
    onSuccess: (detail) => rafraichirApresDecision(client, detail),
  });
}

export function useModifierDocument(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (doc: DocumentModifie) => api.modifierDocument(id, doc),
    onSuccess: (detail) => rafraichirApresDecision(client, detail),
  });
}

export function useGeste() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (geste: Geste) => api.geste(geste),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["terrain", "fil"] });
      void client.invalidateQueries({ queryKey: ["actions"] });
      void client.invalidateQueries({ queryKey: cles.modules });
      void client.invalidateQueries({ queryKey: cles.compteur });
    },
  });
}
