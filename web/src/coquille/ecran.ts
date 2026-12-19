import type { ComponentType } from "react";
import type { NomIcone } from "../design/icones";

/** Ce que chaque écran exporte (web/src/ecrans/<nom>/index.tsx) pour être découvert par la coquille. */
export interface DefinitionEcran {
  /** Chemin react-router, ex. « /file » ou « /actions/:id ». */
  chemin: string;
  /** Libellé dans la navigation et le titre de l'onglet. */
  titre: string;
  /** Rang dans la navigation. */
  ordre: number;
  /** 'bureau' : navigation de supervision ; 'terrain' : mise en page mobile ; null : route sans entrée de menu. */
  navigation: "bureau" | "terrain" | null;
  icone?: NomIcone;
  /** Plein écran : ni en-tête ni navigation (parcours de démo). */
  plein?: boolean;
}

export interface ModuleEcran {
  ecran: DefinitionEcran;
  default: ComponentType;
}
