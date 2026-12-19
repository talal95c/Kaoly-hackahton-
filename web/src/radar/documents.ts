import { profil } from "./Profils";
export type DocumentRecent = {
  id: string;
  titre: string;
  client: string;
};

const CLE = "radar.documents-recents." + profil.id;
const LIMITE = 5;

function estDocument(valeur: unknown): valeur is DocumentRecent {
  if (!valeur || typeof valeur !== "object") return false;
  const document = valeur as Partial<DocumentRecent>;
  return typeof document.id === "string" && typeof document.titre === "string" && typeof document.client === "string";
}

export function lireDocumentsRecents(): DocumentRecent[] {
  try {
    const valeur: unknown = JSON.parse(localStorage.getItem(CLE) ?? "[]");
    return Array.isArray(valeur) ? valeur.filter(estDocument).slice(0, LIMITE) : [];
  } catch {
    return [];
  }
}

export function memoriserDocument(document: DocumentRecent) {
  try {
    const autres = lireDocumentsRecents().filter(({ id }) => id !== document.id);
    localStorage.setItem(CLE, JSON.stringify([document, ...autres].slice(0, LIMITE)));
  } catch {
    // L'ouverture du document reste disponible si le stockage local est bloqué.
  }
}
