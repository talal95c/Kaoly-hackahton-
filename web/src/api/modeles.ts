/** Noms courts des types de l'API. Seul fichier qui lit ./types.ts (régénéré par `pnpm gen:api`). */
import type { components } from "./types";

type S = components["schemas"];

export type Preuve = S["Preuve"];
export type PreuveRelue = S["PreuveRelue"];
export type LigneCalcul = S["LigneCalcul"];
export type Action = S["Action"];
export type Controle = S["Controle"];
export type DocumentAction = S["Document"];
export type Evenement = S["Evenement"];
export type Indicateur = S["Indicateur"];
export type ManifesteModule = S["ManifesteModule"];
export type EtapeExecution = S["EtapeExecution"];
export type Execution = S["Execution"];
export type Meta = S["Meta"];
export type ActionResume = S["ActionResume"];
export type PageActions = S["PageActions"];
export type ActionDetail = S["ActionDetail"];
export type DocumentModifie = S["DocumentModifie"];
export type ModuleEtat = S["ModuleEtat"];
export type EnvoiDemo = S["EnvoiDemo"];
export type UsageModele = S["UsageModele"];
export type UsageIA = S["UsageIA"];
export type LigneConstruction = S["LigneConstruction"];
export type Architecture = S["Architecture"];
export type ProfilTerrain = S["ProfilTerrain"];
export type Technicien = S["Technicien"];
export type Signal = S["Signal"];
export type PieceAEmporter = S["PieceAEmporter"];
export type GesteFait = S["GesteFait"];
export type CarteIntervention = S["CarteIntervention"];
export type FilTerrain = S["FilTerrain"];
export type PieceCatalogue = S["PieceCatalogue"];
export type Geste = S["GesteTerrain"];
export type ReponseGeste = S["ReponseGeste"];
export type TraceExecution = S["TraceExecution"];
export type PiecePosee = S["PiecePosee"];
export type LecturePlaque = S["LecturePlaque"];
export type ConfirmationPlaque = S["ConfirmationPlaque"];
export type ReponseConfirmationPlaque = S["ReponseConfirmationPlaque"];
export type PhotoTest = S["PhotoTest"];
export type PieceDictee = S["PieceDictee"];
export type Dictee = S["Dictee"];
export type ReponseRelance = S["ReponseRelance"];

export type Statut = ActionResume["statut"];
export type Site = ActionResume["site"];
export type NatureMontant = ActionResume["nature_montant"];
export type OrigineDocument = DocumentAction["origine"];
export type Tri = "score" | "montant" | "echeance";
export type VerbeAction = "valider" | "ignorer" | "encaisser" | "retablir" | "rediger";

export interface FiltresActions {
  module?: string;
  site?: string;
  statut?: string;
  q?: string;
  tri?: Tri;
  page?: number;
  taille?: number;
}
