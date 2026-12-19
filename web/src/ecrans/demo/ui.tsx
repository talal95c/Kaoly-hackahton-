/** Briques de la conversation : Radar écrit en texte simple, ce qu'il propose arrive dans une carte à un seul bouton principal. */
import { useState, type ReactNode } from "react";
import type { Citation } from "../../demo/api";

export function MessageRadar({ children }: { children: ReactNode }) {
  return (
    <div className="demo-msg">
      <span className="demo-msg__qui" aria-hidden="true">R</span>
      <div className="demo-msg__texte">{children}</div>
    </div>
  );
}

export function Carte({
  titre,
  children,
  action,
  etat,
}: {
  titre: ReactNode;
  children?: ReactNode;
  action?: { libelle: string; onClick: () => void; enCours?: boolean; desactive?: boolean };
  etat?: ReactNode;
}) {
  return (
    <section className="demo-carte">
      <h3 className="demo-carte__titre">{titre}</h3>
      {children && <div className="demo-carte__corps">{children}</div>}
      {(action || etat) && (
        <div className="demo-carte__pied">
          {etat && <span className="demo-carte__etat">{etat}</span>}
          {action && (
            <button
              type="button"
              className="demo-bouton"
              onClick={action.onClick}
              disabled={action.desactive || action.enCours}
              aria-busy={action.enCours || undefined}
            >
              {action.enCours ? "Un instant…" : action.libelle}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Citation d'entretien : italique discret, avec le poste, jamais en bandeau. */
export function CitationEntretien({ c }: { c: Citation | null | undefined }) {
  if (!c) return null;
  return (
    <figure className="demo-citation">
      <blockquote>« {c.citation} »</blockquote>
      <figcaption>
        — {c.qui}, <span className="demo-source">{c.fichier.split("/").pop()}</span>
      </figcaption>
    </figure>
  );
}

/** « D'où ça vient », replié par défaut. */
export function Provenance({ children, libelle = "D'où ça vient" }: { children: ReactNode; libelle?: string }) {
  return (
    <details className="demo-provenance">
      <summary>{libelle}</summary>
      <div>{children}</div>
    </details>
  );
}

export function Chargement() {
  return <p className="demo-discret">Radar lit les données…</p>;
}

export function Erreur({ e }: { e: unknown }) {
  return <p className="demo-erreur">{e instanceof Error ? e.message : "Les données n'ont pas pu être chargées."}</p>;
}

/** Source numérotée dans le texte, comme Perplexity : un clic montre le fichier et le détail. */
export function Source({ n, fichier, detail, url }: { n: number; fichier: string; detail?: string; url?: string | null }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <span className="demo-src">
      <button type="button" className="demo-src__n" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)} aria-label={`Source ${n} : ${fichier}`}>
        {n}
      </button>
      {ouvert && (
        <span className="demo-src__bulle" role="note">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="demo-source">{fichier}</a>
          ) : (
            <span className="demo-source">{fichier}</span>
          )}
          {detail && <span>{detail}</span>}
        </span>
      )}
    </span>
  );
}
