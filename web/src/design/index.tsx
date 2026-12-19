/** Composants de base de Dara. Voir README.md. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Link, type LinkProps } from "react-router-dom";
import type { UseQueryResult } from "@tanstack/react-query";
import { messageErreur } from "../api/client";
import { formatDate, formatDateHeure, formatMontant, formatMontantArrondi, libelleStatut } from "../format";
import { Icone } from "./icones";

export { Icone } from "./icones";
export type { NomIcone } from "./icones";

const classes = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { classes };

/* ---------- Bouton ---------- */
type Variante = "principal" | "secondaire" | "discret" | "danger" | "succes";
interface PropsBouton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  grand?: boolean;
  plein?: boolean;
  chargement?: boolean;
  icone?: Parameters<typeof Icone>[0]["nom"];
}
export function Bouton({ variante = "secondaire", grand, plein, chargement, icone, children, className, disabled, ...reste }: PropsBouton) {
  return (
    <button
      type="button"
      {...reste}
      disabled={disabled || chargement}
      aria-busy={chargement || undefined}
      className={classes("bouton", `bouton--${variante}`, grand && "bouton--grand", plein && "bouton--plein", className)}
    >
      {chargement ? <span className="roue" aria-hidden /> : icone ? <Icone nom={icone} taille={16} /> : null}
      {children}
    </button>
  );
}
export function BoutonLien({ variante = "secondaire", grand, icone, children, className, ...reste }: LinkProps & { variante?: Variante; grand?: boolean; icone?: Parameters<typeof Icone>[0]["nom"] }) {
  return (
    <Link {...reste} className={classes("bouton", `bouton--${variante}`, grand && "bouton--grand", className)}>
      {icone ? <Icone nom={icone} taille={16} /> : null}
      {children}
    </Link>
  );
}

/* ---------- Étiquettes ---------- */
export type Ton = "neutre" | "accent" | "alerte" | "attention" | "succes" | "info";
export function Etiquette({ ton = "neutre", pastille, contour, children, titre }: { ton?: Ton; pastille?: boolean; contour?: boolean; children: ReactNode; titre?: string }) {
  return (
    <span className={classes("etiquette", ton !== "neutre" && `etiquette--${ton}`, contour && "etiquette--contour")} title={titre}>
      {pastille ? <span className="pastille" aria-hidden /> : null}
      {children}
    </span>
  );
}
const TONS_STATUT: Record<string, Ton> = { a_valider: "attention", validee: "accent", deposee: "info", encaissee: "succes", ignoree: "neutre" };
export function EtiquetteStatut({ statut }: { statut: string }) {
  return (
    <Etiquette ton={TONS_STATUT[statut] ?? "neutre"} pastille>
      {libelleStatut(statut)}
    </Etiquette>
  );
}
export function CodeModule({ code, titre }: { code: string; titre?: string }) {
  return (
    <span className="code-module" title={titre}>
      {code}
    </span>
  );
}

/* ---------- Carte ---------- */
export function Carte({ titre, actions, children, serre, className, id }: { titre?: ReactNode; actions?: ReactNode; children: ReactNode; serre?: boolean; className?: string; id?: string }) {
  return (
    <section className={classes("carte", className)} id={id}>
      {titre || actions ? (
        <div className="carte__tete">
          {typeof titre === "string" ? <h2>{titre}</h2> : titre}
          {actions ? <div className="rang pousse">{actions}</div> : null}
        </div>
      ) : null}
      <div className={classes("carte__corps", serre && "carte__corps--serre")}>{children}</div>
    </section>
  );
}

/* ---------- Tableau ---------- */
export function Tableau({ children, legende }: { children: ReactNode; legende?: string }) {
  return (
    <div className="tableau-conteneur">
      <table className="tableau">
        {legende ? <caption className="visuellement-cache">{legende}</caption> : null}
        {children}
      </table>
    </div>
  );
}

/* ---------- Champs ---------- */
export function Champ({ libelle, cache, ...reste }: InputHTMLAttributes<HTMLInputElement> & { libelle: string; cache?: boolean }) {
  return (
    <label className="champ">
      <span className={cache ? "visuellement-cache" : "champ__libelle"}>{libelle}</span>
      <input className="champ__saisie" {...reste} />
    </label>
  );
}
export function ZoneTexte({ libelle, ...reste }: TextareaHTMLAttributes<HTMLTextAreaElement> & { libelle: string }) {
  return (
    <label className="champ">
      <span className="champ__libelle">{libelle}</span>
      <textarea className="champ__saisie" {...reste} />
    </label>
  );
}
export function Selecteur({ libelle, options, cache, ...reste }: SelectHTMLAttributes<HTMLSelectElement> & { libelle: string; cache?: boolean; options: { valeur: string; libelle: string }[] }) {
  return (
    <label className="champ">
      <span className={cache ? "visuellement-cache" : "champ__libelle"}>{libelle}</span>
      <select className="champ__saisie" {...reste}>
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.libelle}
          </option>
        ))}
      </select>
    </label>
  );
}
export function ChampRecherche({ libelle, ...reste }: InputHTMLAttributes<HTMLInputElement> & { libelle: string }) {
  return (
    <label className="recherche">
      <span className="visuellement-cache">{libelle}</span>
      <Icone nom="recherche" taille={16} />
      <input type="search" className="champ__saisie" placeholder={libelle} {...reste} />
    </label>
  );
}

/* ---------- Onglets ---------- */
export function Onglets<T extends string>({ onglets, actif, onChange, libelle }: { onglets: { id: T; libelle: string; compte?: ReactNode }[]; actif: T; onChange: (id: T) => void; libelle: string }) {
  return (
    <div className="onglets" role="tablist" aria-label={libelle}>
      {onglets.map((o) => (
        <button key={o.id} role="tab" type="button" className="onglet" aria-selected={o.id === actif} onClick={() => onChange(o.id)}>
          {o.libelle}
          {o.compte !== undefined ? <span className="onglet__compte">{o.compte}</span> : null}
        </button>
      ))}
    </div>
  );
}

/* ---------- Squelettes ---------- */
export function Squelette({ largeur = "100%", hauteur = 14, style }: { largeur?: number | string; hauteur?: number; style?: CSSProperties }) {
  return <span className="squelette" style={{ width: largeur, height: hauteur, ...style }} aria-hidden />;
}
export function SqueletteLignes({ lignes = 6, hauteur = 44 }: { lignes?: number; hauteur?: number }) {
  return (
    <div className="pile" style={{ gap: 8, padding: 16 }} role="status" aria-label="Loading">
      {Array.from({ length: lignes }, (_, i) => (
        <Squelette key={i} hauteur={hauteur} largeur={`${100 - ((i * 7) % 18)}%`} />
      ))}
    </div>
  );
}

/* ---------- États ---------- */
export function EtatVide({ titre, texte, action, centre }: { titre: string; texte?: ReactNode; action?: ReactNode; centre?: boolean }) {
  return (
    <div className={classes("etat", centre && "etat--centre")} role="status">
      <Icone nom="radar" taille={28} />
      <p className="etat__titre">{titre}</p>
      {texte ? <p className="etat__texte">{texte}</p> : null}
      {action}
    </div>
  );
}
export function EtatErreur({ erreur, onReessayer, titre = "Couldn't load the data", centre }: { erreur: unknown; onReessayer?: () => void; titre?: string; centre?: boolean }) {
  return (
    <div className={classes("etat", "etat--erreur", centre && "etat--centre")} role="alert">
      <Icone nom="alerte" taille={28} />
      <p className="etat__titre">{titre}</p>
      <p className="etat__texte">{messageErreur(erreur)}</p>
      {onReessayer ? (
        <Bouton icone="relancer" onClick={onReessayer}>
          Try again
        </Bouton>
      ) : null}
    </div>
  );
}

/** Rend chargement, erreur (avec Réessayer) ou les données d'une requête. */
export function Requete<T>({ requete, chargement, children }: { requete: UseQueryResult<T>; chargement?: ReactNode; children: (donnees: T) => ReactNode }) {
  if (requete.isPending) return <>{chargement ?? <SqueletteLignes />}</>;
  if (requete.isError) return <EtatErreur erreur={requete.error} onReessayer={() => void requete.refetch()} />;
  return <>{children(requete.data as T)}</>;
}

/* ---------- Montant / Date ---------- */
export function Montant({ valeur, unite, arrondi, className }: { valeur: number | null | undefined; unite?: string | null; arrondi?: boolean; className?: string }) {
  return (
    <span className={classes("num", className)} style={{ whiteSpace: "nowrap" }}>
      {arrondi ? formatMontantArrondi(valeur) : formatMontant(valeur)}
      {unite ? <span className="discret petit"> {unite === "HT" ? "excl. VAT" : unite === "TTC" ? "incl. VAT" : unite}</span> : null}
    </span>
  );
}
export function DateFr({ valeur, heure }: { valeur: string | null | undefined; heure?: boolean }) {
  if (!valeur) return <span className="discret">—</span>;
  return <time dateTime={valeur}>{heure ? formatDateHeure(valeur) : formatDate(valeur)}</time>;
}

/* ---------- Chiffre / Jauge ---------- */
export function Chiffre({ libelle, valeur, note, ton }: { libelle: string; valeur: ReactNode; note?: ReactNode; ton?: Ton }) {
  const couleur = ton === "succes" ? "var(--succes)" : ton === "accent" ? "var(--accent)" : ton === "attention" ? "var(--attention)" : undefined;
  return (
    <div className="chiffre">
      <span className="chiffre__libelle">{libelle}</span>
      <span className="chiffre__valeur" style={couleur ? { color: couleur } : undefined}>
        {valeur}
      </span>
      {note ? <span className="chiffre__note">{note}</span> : null}
    </div>
  );
}
export function Jauge({ parts, max, libelle }: { parts: { valeur: number; couleur: string }[]; max: number; libelle: string }) {
  const sur = max > 0 ? max : 1;
  return (
    <div className="jauge" role="img" aria-label={libelle}>
      {[...parts]
        .sort((a, b) => b.valeur - a.valeur)
        .map((p, i) => (
          <span key={i} className="jauge__part" style={{ width: `${Math.min(100, (Math.max(0, p.valeur) / sur) * 100)}%`, background: p.couleur }} />
        ))}
    </div>
  );
}

/* ---------- En-tête de page ---------- */
export function EnTetePage({ titre, sousTitre, actions, ariane }: { titre: ReactNode; sousTitre?: ReactNode; actions?: ReactNode; ariane?: ReactNode }) {
  return (
    <header className="entete-page">
      <div className="entete-page__textes">
        {ariane ? <nav className="fil-ariane" aria-label="Breadcrumb">{ariane}</nav> : null}
        <h1>{titre}</h1>
        {sousTitre ? <p className="entete-page__sous-titre">{sousTitre}</p> : null}
      </div>
      {actions ? <div className="rang">{actions}</div> : null}
    </header>
  );
}

/* ---------- Tiroir / Modale ---------- */
function useEchap(ouvert: boolean, onFermer: () => void) {
  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
    };
    window.addEventListener("keydown", surTouche);
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", surTouche);
      document.body.style.overflow = avant;
    };
  }, [ouvert, onFermer]);
}
function Panneau({ ouvert, onFermer, titre, children, pied, mode }: { ouvert: boolean; onFermer: () => void; titre: ReactNode; children: ReactNode; pied?: ReactNode; mode: "tiroir" | "modale" }) {
  useEchap(ouvert, onFermer);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ouvert) ref.current?.focus();
  }, [ouvert]);
  if (!ouvert) return null;
  return (
    <div className={classes("voile", mode === "modale" && "voile--centre")} onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div className={mode} role="dialog" aria-modal="true" aria-label={typeof titre === "string" ? titre : undefined} tabIndex={-1} ref={ref}>
        <div className="tiroir__tete">
          {typeof titre === "string" ? <h2>{titre}</h2> : titre}
          <Bouton variante="discret" className="pousse" icone="fermer" onClick={onFermer} aria-label="Close" />
        </div>
        <div className="tiroir__corps">{children}</div>
        {pied ? <div className="tiroir__pied">{pied}</div> : null}
      </div>
    </div>
  );
}
export const Tiroir = (p: Omit<Parameters<typeof Panneau>[0], "mode">) => <Panneau {...p} mode="tiroir" />;
export const Modale = (p: Omit<Parameters<typeof Panneau>[0], "mode">) => <Panneau {...p} mode="modale" />;

/* ---------- Toasts ---------- */
interface Toast {
  id: number;
  texte: string;
  ton: "info" | "erreur";
}
const ContexteToast = createContext<(texte: string, ton?: "info" | "erreur") => void>(() => undefined);
export function FournisseurToasts({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const suivant = useRef(0);
  const retirer = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const afficher = useCallback((texte: string, ton: "info" | "erreur" = "info") => {
    const id = ++suivant.current;
    setToasts((t) => [...t.slice(-2), { id, texte, ton }]);
  }, []);
  const valeur = useMemo(() => afficher, [afficher]);
  return (
    <ContexteToast.Provider value={valeur}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={classes("toast", t.ton === "erreur" && "toast--erreur")}
            role={t.ton === "erreur" ? "alert" : "status"}
            onAnimationEnd={(e) => e.animationName === "toast-vie" && retirer(t.id)}
          >
            <Icone nom={t.ton === "erreur" ? "alerte" : "coche"} taille={16} />
            <span>{t.texte}</span>
            <button type="button" onClick={() => retirer(t.id)} aria-label="Dismiss message">
              <Icone nom="fermer" taille={14} />
            </button>
          </div>
        ))}
      </div>
    </ContexteToast.Provider>
  );
}
export const useToast = () => useContext(ContexteToast);
