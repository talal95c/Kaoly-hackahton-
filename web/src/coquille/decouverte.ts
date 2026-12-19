import type { ModuleEcran } from "./ecran";

/** Chaque dossier de src/ecrans qui exporte `ecran` et un composant par défaut devient une route. */
const trouves = import.meta.glob<ModuleEcran>("../ecrans/*/index.tsx", { eager: true });

export const ECRANS: (ModuleEcran & { dossier: string })[] = Object.entries(trouves)
  .filter(([, m]) => m && m.ecran && typeof m.default === "function")
  .map(([chemin, m]) => ({ ...m, dossier: chemin.split("/").at(-2) ?? chemin }))
  .sort((a, b) => a.ecran.ordre - b.ecran.ordre);

export const ECRANS_BUREAU = ECRANS.filter((e) => e.ecran.navigation === "bureau");

/** La file d'actions du bureau si elle existe (/file), sinon la page de secours. */
export const CHEMIN_FILE = ECRANS.some((e) => e.ecran.chemin === "/file") ? "/file" : "/secours/file";
