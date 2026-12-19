/** Les rôles du bureau et les modules que chacun traite. Le rôle filtre la file d'actions ; il n'y a pas de connexion. */
export type IdRole = "direction" | "adv" | "recouvrement" | "qhse";

export interface Role {
  id: IdRole;
  nom: string;
  qui: string;
  promesse: string;
  /** null : tous les modules */
  modules: string[] | null;
}

export const ROLES: Role[] = [
  { id: "direction", nom: "Direction", qui: "Présidente, DAF", promesse: "Toutes les actions, triées par ce qu'elles rapportent.", modules: null },
  { id: "adv", nom: "Administration des ventes", qui: "Assistantes ADV, gestionnaire des contrats", promesse: "Devis à envoyer le jour même, remplacements R404A, renouvellements.", modules: ["m1", "m2", "m5"] },
  { id: "recouvrement", nom: "Facturation et recouvrement", qui: "Assistante facturation, chargée de recouvrement", promesse: "Interventions à facturer avant six semaines, relances des impayés.", modules: ["m3", "m7"] },
  { id: "qhse", nom: "QHSE et garanties", qui: "Responsable QHSE, acheteuse", promesse: "Contrôles d'étanchéité dus, garanties constructeur à réclamer.", modules: ["m4", "m6"] },
];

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
    /* navigation privée : le rôle reste dans l'adresse */
  }
}

/** Les modules du rôle qui existent dans l'API (tous pour la direction). */
export function modulesDuRole(role: Role | null, disponibles: string[]): string[] {
  if (!role || !role.modules) return disponibles;
  return role.modules.filter((m) => disponibles.includes(m));
}
