/** L'état de la démo, gardé dans sessionStorage : il survit au changement de profil (rechargement de page). */
import type { Demarrage } from "./api";
import { ETAPES, rang, type IdEtape } from "./scenario";

const CLE = "dara.demo";
const CLE_PROFIL = "radar.profil";

export type EtatDemo = { etape: IdEtape; debut: string; coupure: number };

export function lireEtat(): EtatDemo | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(CLE) ?? "null") as EtatDemo | null;
    return v && rang(v.etape) >= 0 ? v : null;
  } catch {
    return null;
  }
}

export function ecrireEtat(e: EtatDemo | null) {
  try {
    if (e) sessionStorage.setItem(CLE, JSON.stringify(e));
    else sessionStorage.removeItem(CLE);
  } catch {
    /* stockage bloqué : la démo vaut pour la page ouverte */
  }
}

/**
 * Le bouton « Démo » de la landing : remet le dossier Opale à zéro côté serveur (coupure du journal,
 * rédactions IA préchauffées), ouvre la vue de l'assistante. Lève une erreur lisible si le serveur refuse.
 */
export async function demarrerDemo(): Promise<void> {
  const r = await fetch("/api/demo/demarrer", { method: "POST" });
  if (!r.ok) {
    let detail = `Le serveur de démonstration ne répond pas (${r.status}).`;
    try {
      detail = (await r.json()).detail ?? detail;
    } catch {
      /* corps vide */
    }
    throw new Error(detail);
  }
  const d = (await r.json()) as Demarrage;
  ecrireEtat({ etape: ETAPES[0].id, debut: d.horodatage, coupure: d.coupure });
  try {
    sessionStorage.setItem(CLE_PROFIL, ETAPES[0].profil);
  } catch {
    /* idem */
  }
  window.location.assign("/radar");
}

/** « Tester le produit » : le parcours libre, sans scénario. */
export function quitterDemo(vers = "/") {
  ecrireEtat(null);
  window.location.assign(vers);
}
