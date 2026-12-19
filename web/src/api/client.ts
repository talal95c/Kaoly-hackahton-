/** Appels typés à l'API Radar, toujours en chemins relatifs /api/... (même origine en production). */
import type {
  ActionDetail,
  Architecture,
  ConfirmationPlaque,
  Dictee,
  DocumentModifie,
  EnvoiDemo,
  Execution,
  FilTerrain,
  FiltresActions,
  Geste,
  LecturePlaque,
  Meta,
  ModuleEtat,
  PageActions,
  PhotoTest,
  ProfilTerrain,
  PieceCatalogue,
  ReponseConfirmationPlaque,
  ReponseGeste,
  ReponseRelance,
  Technicien,
  VerbeAction,
} from "./modeles";

export class ErreurApi extends Error {
  readonly statut: number;
  constructor(statut: number, message: string) {
    super(message);
    this.name = "ErreurApi";
    this.statut = statut;
  }
}

function messageParStatut(statut: number): string {
  if (statut === 404) return "Cet élément est introuvable. Il a peut-être été recalculé lors de la dernière exécution.";
  if (statut === 409) return "Cette opération n'est pas possible dans l'état actuel de l'action.";
  if (statut === 422) return "La demande a été refusée : une valeur saisie n'est pas valable.";
  if (statut === 429) return "Le plafond d'appels au modèle est atteint pour aujourd'hui.";
  if (statut === 502 || statut === 503 || statut === 504) return "Le serveur de Radar ne répond pas pour le moment.";
  if (statut >= 500) return "Le serveur de Radar a rencontré un problème.";
  return "La demande n'a pas abouti.";
}

function detailLisible(corps: unknown): string | undefined {
  if (corps && typeof corps === "object" && "detail" in corps) {
    const detail = (corps as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const premier = detail[0] as { msg?: unknown };
      if (typeof premier?.msg === "string") return `Valeur refusée : ${premier.msg}`;
    }
  }
  return undefined;
}

export async function requete<T>(chemin: string, init?: RequestInit): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`/api${chemin}`, {
      ...init,
      headers: { Accept: "application/json", ...(typeof init?.body === "string" ? { "Content-Type": "application/json" } : {}), ...init?.headers },
    });
  } catch {
    throw new ErreurApi(0, "Impossible de joindre le serveur de Radar. Vérifiez la connexion puis réessayez.");
  }
  const type = reponse.headers.get("content-type") ?? "";
  if (!reponse.ok) {
    let detail: string | undefined;
    if (type.includes("json")) {
      try {
        detail = detailLisible(await reponse.json());
      } catch {
        detail = undefined;
      }
    }
    throw new ErreurApi(reponse.status, detail ?? messageParStatut(reponse.status));
  }
  if (!type.includes("json")) {
    throw new ErreurApi(reponse.status, "Le serveur de Radar n'est pas joignable à cette adresse (réponse inattendue).");
  }
  return (await reponse.json()) as T;
}

function chaineRequete(params: Record<string, string | number | undefined>): string {
  const recherche = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(params)) {
    if (valeur !== undefined && valeur !== "") recherche.set(cle, String(valeur));
  }
  const texte = recherche.toString();
  return texte ? `?${texte}` : "";
}

const idUrl = (id: string) => encodeURIComponent(id);

export const api = {
  meta: () => requete<Meta>("/meta"),
  modules: () => requete<ModuleEtat[]>("/modules"),
  actions: (f: FiltresActions) =>
    requete<PageActions>(
      `/actions${chaineRequete({ module: f.module, site: f.site, statut: f.statut, q: f.q, tri: f.tri, page: f.page, taille: f.taille })}`,
    ),
  action: (id: string) => requete<ActionDetail>(`/actions/${idUrl(id)}`),
  transition: (id: string, verbe: VerbeAction) =>
    requete<ActionDetail>(`/actions/${idUrl(id)}/${verbe}`, { method: "POST" }),
  modifierDocument: (id: string, doc: DocumentModifie) =>
    requete<ActionDetail>(`/actions/${idUrl(id)}/document`, { method: "PUT", body: JSON.stringify(doc) }),
  boiteEnvoi: () => requete<EnvoiDemo[]>("/boite-envoi"),
  architecture: () => requete<Architecture>("/architecture"),
  executions: () => requete<Execution[]>("/executions"),
  relancer: () => requete<ReponseRelance>("/executions", { method: "POST" }),
  urlFlux: (executionId: string) => `/api/executions/flux${chaineRequete({ execution_id: executionId })}`,
  profil: (id: string) => requete<ProfilTerrain>(`/terrain/profil/${encodeURIComponent(id)}`),
  techniciens: () => requete<Technicien[]>("/terrain/techniciens"),
  fil: (technicienId: string, jour?: string) =>
    requete<FilTerrain>(`/terrain/fil${chaineRequete({ technicien_id: technicienId, jour })}`),
  pieces: (q: string) => requete<PieceCatalogue[]>(`/terrain/pieces${chaineRequete({ q })}`),
  geste: (geste: Geste) => requete<ReponseGeste>("/terrain/gestes", { method: "POST", body: JSON.stringify(geste) }),
  photosTest: () => requete<PhotoTest[]>("/terrain/photos-test"),
  /** Photo prise sur le téléphone (fichier) ou photo de test du serveur (identifiant). */
  lirePlaque: (planifId: string, technicienId: string, source: { photo: Blob } | { photoTest: string }) => {
    const corps = new FormData();
    corps.set("planif_id", planifId);
    corps.set("technicien_id", technicienId);
    if ("photo" in source) corps.set("photo", source.photo, source.photo instanceof File ? source.photo.name : "plaque.jpg");
    else corps.set("photo_test", source.photoTest);
    return requete<LecturePlaque>("/terrain/plaque", { method: "POST", body: corps });
  },
  confirmerPlaque: (c: ConfirmationPlaque) =>
    requete<ReponseConfirmationPlaque>("/terrain/plaque/confirmer", { method: "POST", body: JSON.stringify(c) }),
  dictee: (planifId: string, technicienId: string, audio: Blob, nomFichier: string) => {
    const corps = new FormData();
    corps.set("planif_id", planifId);
    corps.set("technicien_id", technicienId);
    corps.set("audio", audio, nomFichier);
    return requete<Dictee>("/terrain/dictee", { method: "POST", body: corps });
  },
  /** L'essentiel de la carte dit à voix haute : renvoie un fichier audio. */
  voix: async (planifId: string, technicienId: string): Promise<Blob> => {
    let reponse: Response;
    try {
      reponse = await fetch(`/api/terrain/voix${chaineRequete({ planif_id: planifId, technicien_id: technicienId })}`);
    } catch {
      throw new ErreurApi(0, "Impossible de joindre le serveur de Radar. Vérifiez la connexion puis réessayez.");
    }
    const type = reponse.headers.get("content-type") ?? "";
    if (!reponse.ok) {
      let detail: string | undefined;
      if (type.includes("json")) {
        try {
          detail = detailLisible(await reponse.json());
        } catch {
          detail = undefined;
        }
      }
      throw new ErreurApi(reponse.status, detail ?? messageParStatut(reponse.status));
    }
    if (!type.startsWith("audio/") && !type.includes("octet-stream")) {
      throw new ErreurApi(reponse.status, "Le serveur n'a pas renvoyé de son.");
    }
    return reponse.blob();
  },
};

export function messageErreur(erreur: unknown): string {
  if (erreur instanceof ErreurApi) return erreur.message;
  return "Une erreur inattendue est survenue.";
}
