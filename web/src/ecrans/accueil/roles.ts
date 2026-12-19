/** Les rôles du bureau et les modules que chacun traite. Le rôle filtre « Aujourd’hui » ; il n’y a pas de connexion. */
export type IdRole = "direction" | "adv" | "recouvrement";

export interface Role {
  id: IdRole;
  nom: string;
  /** null : tous les modules */
  modules: string[] | null;
}

export const ROLES: Role[] = [
  { id: "direction", nom: "Management", modules: null },
  { id: "adv", nom: "Sales admin", modules: ["m1", "m2", "m3", "m5"] },
  { id: "recouvrement", nom: "Collections", modules: ["m7", "m3"] },
];

/** Les deux familles de « Aujourd’hui ». */
export const A_RATTRAPER = ["m3", "m7"];
export const RADAR_A_REMARQUE = ["m1", "m2", "m5"];

const CLE = "radar.role";

export const trouverRole = (id: string | null | undefined) => ROLES.find((r) => r.id === id) ?? null;

export function lireRole(): Role | null {
  try {
    return trouverRole(localStorage.getItem(CLE));
  } catch {
    return null;
  }
}

export function memoriserRole(id: IdRole | null) {
  try {
    if (id) localStorage.setItem(CLE, id);
    else localStorage.removeItem(CLE);
  } catch {
    /* navigation privée : le rôle reste en mémoire de page */
  }
}

/** Les modules du rôle qui existent dans l’API (tous pour la direction). */
export function modulesDuRole(role: Role | null, disponibles: string[]): string[] {
  if (!role || !role.modules) return disponibles;
  return role.modules.filter((m) => disponibles.includes(m));
}
