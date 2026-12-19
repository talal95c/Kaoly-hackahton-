/** Briques propres à la version technicien : feuille du bas, micro, voix. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, messageErreur } from "../../api/client";
import { Bouton, Icone } from "../../design";

export function Feuille({ ouverte, onFermer, titre, children }: { ouverte: boolean; onFermer: () => void; titre: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouverte) return;
    ref.current?.focus();
    const surTouche = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", surTouche);
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", surTouche);
      document.body.style.overflow = avant;
    };
  }, [ouverte, onFermer]);
  if (!ouverte) return null;
  return (
    <div className="feuille-voile" onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="feuille" role="dialog" aria-modal="true" aria-label={titre} tabIndex={-1} ref={ref}>
        <div className="feuille__tete">
          <h2>{titre}</h2>
          <button type="button" className="feuille__fermer" onClick={onFermer} aria-label="Fermer">
            <Icone nom="fermer" taille={22} />
          </button>
        </div>
        <div className="feuille__corps">{children}</div>
      </div>
    </div>
  );
}

export function Attente({ texte }: { texte: string }) {
  return (
    <div className="attente" role="status">
      <span className="attente__balayage" aria-hidden>
        <Icone nom="radar" taille={28} />
      </span>
      <p>{texte}</p>
    </div>
  );
}

export function MessageErreur({ erreur, onReessayer }: { erreur: unknown; onReessayer?: () => void }) {
  return (
    <div className="message-terrain message-terrain--alerte" role="alert">
      <Icone nom="alerte" taille={20} />
      <div className="pile" style={{ gap: 8 }}>
        <span>{typeof erreur === "string" ? erreur : messageErreur(erreur)}</span>
        {onReessayer ? (
          <Bouton grand onClick={onReessayer} icone="relancer">
            Réessayer
          </Bouton>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Micro ---------- */
const TYPES_AUDIO = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];

function extension(type: string): string {
  if (type.includes("mp4") || type.includes("aac")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("wav")) return "wav";
  return "webm";
}

function messageMicro(e: unknown): string {
  const nom = e instanceof DOMException ? e.name : "";
  if (nom === "NotAllowedError" || nom === "SecurityError") return "Le micro est refusé. Autorisez-le dans les réglages du navigateur, ou écrivez le compte rendu.";
  if (nom === "NotFoundError") return "Aucun micro n'a été trouvé sur cet appareil.";
  if (nom === "NotReadableError") return "Le micro est déjà utilisé par une autre application.";
  return "Le micro n'a pas pu démarrer sur cet appareil.";
}

export interface Enregistrement {
  audio: Blob;
  nomFichier: string;
}

export function useEnregistreur(surFin: (e: Enregistrement) => void) {
  const [etat, setEtat] = useState<"repos" | "demande" | "enregistre">("repos");
  const [erreur, setErreur] = useState<string | null>(null);
  const [duree, setDuree] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const flux = useRef<MediaStream | null>(null);
  const minuteur = useRef<number | null>(null);
  const finRef = useRef(surFin);
  finRef.current = surFin;

  const nettoyer = useCallback(() => {
    if (minuteur.current !== null) window.clearInterval(minuteur.current);
    minuteur.current = null;
    flux.current?.getTracks().forEach((t) => t.stop());
    flux.current = null;
  }, []);
  useEffect(() => () => {
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    nettoyer();
  }, [nettoyer]);

  const demarrer = useCallback(async () => {
    setErreur(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErreur("La dictée demande une connexion sécurisée (HTTPS) et un navigateur récent. Vous pouvez écrire le compte rendu.");
      return;
    }
    setEtat("demande");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      flux.current = stream;
      const type = TYPES_AUDIO.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const morceaux: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) morceaux.push(e.data);
      };
      rec.onstop = () => {
        const mime = rec.mimeType || type || "audio/webm";
        const audio = new Blob(morceaux, { type: mime });
        nettoyer();
        setEtat("repos");
        if (audio.size === 0) {
          setErreur("Aucun son n'a été enregistré. Réessayez en parlant près du téléphone.");
          return;
        }
        finRef.current({ audio, nomFichier: `compte-rendu.${extension(mime)}` });
      };
      recorder.current = rec;
      const debut = Date.now();
      setDuree(0);
      minuteur.current = window.setInterval(() => setDuree(Date.now() - debut), 250);
      rec.start();
      setEtat("enregistre");
    } catch (e) {
      nettoyer();
      setEtat("repos");
      setErreur(messageMicro(e));
    }
  }, [nettoyer]);

  const arreter = useCallback(() => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }, []);

  return { etat, erreur, duree, demarrer, arreter };
}

/* ---------- Voix de Radar ---------- */
export function useEcouter(planifId: string, technicienId: string) {
  const [etat, setEtat] = useState<"repos" | "chargement" | "lecture">("repos");
  const [erreur, setErreur] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);

  const liberer = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
  }, []);
  useEffect(() => liberer, [liberer]);

  const basculer = useCallback(async () => {
    if (etat === "lecture") {
      liberer();
      setEtat("repos");
      return;
    }
    if (etat === "chargement") return;
    setErreur(null);
    setEtat("chargement");
    try {
      const son = await api.voix(planifId, technicienId);
      liberer();
      url.current = URL.createObjectURL(son);
      const lecteur = new Audio(url.current);
      audio.current = lecteur;
      lecteur.onended = () => {
        liberer();
        setEtat("repos");
      };
      lecteur.onerror = () => {
        liberer();
        setEtat("repos");
        setErreur("Le son n'a pas pu être lu sur cet appareil.");
      };
      await lecteur.play();
      setEtat("lecture");
    } catch (e) {
      liberer();
      setEtat("repos");
      setErreur(e instanceof DOMException ? "Touchez de nouveau pour écouter : le téléphone a bloqué la lecture." : messageErreur(e));
    }
  }, [etat, liberer, planifId, technicienId]);

  return { etat, erreur, basculer };
}

export const formatChrono = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
