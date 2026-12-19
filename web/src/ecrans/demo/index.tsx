import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { DefinitionEcran } from "../../coquille/ecran";
import { ilYa, useEtatFlux } from "../../demo/api";
import Chapitre2 from "./Chapitre2";
import Chapitre3 from "./Chapitre3";
import Chapitre4 from "./Chapitre4";
import Chapitre5 from "./Chapitre5";
import "./demo.css";

export const ecran: DefinitionEcran = { chemin: "/app/:chapitre?", titre: "Radar", ordre: 1, navigation: null, plein: true };

const CHAPITRES = ["Radar", "Vos outils", "Le fil d'un devis", "Le marché R404A", "Le résumé"] as const;

/** Le panneau latéral : devis et propositions s'y ouvrent comme une pièce, à côté de la conversation. */
type Panneau = { titre: string; contenu: ReactNode } | null;
const ContextePanneau = createContext<(p: Panneau) => void>(() => {});
export const useOuvrirPanneau = () => useContext(ContextePanneau);

function BarreDuHaut() {
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: async () => (await fetch("/api/meta")).json() as Promise<{ socle_construit_le: string }>,
  });
  const flux = useEtatFlux();
  const [, rafraichir] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => rafraichir((n) => n + 1), 30_000); // l'horloge du « il y a », pas une attente
    return () => window.clearInterval(id);
  }, []);
  return (
    <header className="demo-barre">
      <a href="/" className="demo-logo" aria-label="Radar, page d'accueil">
        <span className="demo-logo__point" aria-hidden="true" /> Radar
      </a>
      <span className="demo-barre__espace">Brévane Froid &amp; Cuisine</span>
      <span className="demo-badge" title="Rien ne part réellement : les envois arrivent dans une boîte de démonstration.">
        Mode démonstration
      </span>
      <span className="demo-barre__droite">
        {meta.data?.socle_construit_le && <span className="demo-discret">Données lues {ilYa(meta.data.socle_construit_le)}</span>}
        {flux !== "ouvert" && <span className="demo-discret" role="status">Reconnexion au direct…</span>}
        <Link to="/aujourdhui" className="demo-lien">Actions du jour</Link>
        <span className="demo-avatar" title="Équipe ADV de Brévane">ADV</span>
      </span>
    </header>
  );
}

function RepliqueUtilisateur({ children }: { children: ReactNode }) {
  return <p className="demo-replique">{children}</p>;
}

export default function Session() {
  const { chapitre } = useParams();
  const naviguer = useNavigate();
  const demande = Math.min(5, Math.max(2, Number(chapitre) || 2));
  // Jusqu'où la session est allée : on ne retire jamais un chapitre déjà ouvert.
  const [jusqua, setJusqua] = useState(demande);
  const [choix, setChoix] = useState<Record<number, string>>({});
  const [panneau, setPanneau] = useState<Panneau>(null);
  const refs = useRef<Record<number, HTMLElement | null>>({});

  const aller = useCallback(
    (n: number, replique?: string) => {
      if (n <= 1) return window.location.assign("/");
      const cible = Math.min(5, n);
      if (replique) setChoix((c) => ({ ...c, [cible]: replique }));
      setJusqua((j) => Math.max(j, cible));
      naviguer(`/app/${cible}`, { replace: true });
      window.setTimeout(() => refs.current[cible]?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    },
    [naviguer],
  );

  useEffect(() => {
    setJusqua((j) => Math.max(j, demande));
    document.title = `${CHAPITRES[demande - 1]} · Radar`;
  }, [demande]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "Escape") setPanneau(null);
      if (e.key === "ArrowRight") aller(demande + 1);
      if (e.key === "ArrowLeft") aller(demande - 1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [demande, aller]);

  const section = (n: number, contenu: ReactNode) =>
    jusqua >= n && (
      <section ref={(el) => { refs.current[n] = el; }} className="demo-section" aria-label={CHAPITRES[n - 1]}>
        {choix[n] && <RepliqueUtilisateur>{choix[n]}</RepliqueUtilisateur>}
        {contenu}
      </section>
    );

  return (
    <ContextePanneau.Provider value={setPanneau}>
      <div className={`demo${panneau ? " demo--panneau" : ""}`}>
        <BarreDuHaut />
        <div className="demo-corps">
          <main className="demo-colonne">
            {section(2, <Chapitre2 suivant={aller} />)}
            {section(3, <Chapitre3 suivant={aller} />)}
            {section(4, <Chapitre4 suivant={aller} />)}
            {section(5, <Chapitre5 />)}
          </main>
          {panneau && (
            <aside className="demo-panneau" aria-label={panneau.titre}>
              <div className="demo-panneau__tete">
                <strong>{panneau.titre}</strong>
                <span className="demo-panneau__actions">
                  <button type="button" className="demo-lien" onClick={() => window.print()}>Télécharger en PDF</button>
                  <button type="button" className="demo-lien" onClick={() => setPanneau(null)} aria-label="Fermer le panneau">Fermer</button>
                </span>
              </div>
              <div className="demo-panneau__corps">{panneau.contenu}</div>
            </aside>
          )}
        </div>
        <footer className="demo-pied">
          <nav className="demo-points" aria-label="Repères de la session">
            {CHAPITRES.map((titre, i) => (
              <button
                key={titre}
                type="button"
                className={`demo-point${i + 1 === demande ? " demo-point--actif" : ""}`}
                aria-current={i + 1 === demande ? "step" : undefined}
                aria-label={`${i + 1}. ${titre}`}
                title={`${i + 1}. ${titre} (← →)`}
                onClick={() => aller(i + 1)}
              />
            ))}
          </nav>
          <Link to="/architecture" className="demo-lien demo-pied__droite">Architecture</Link>
        </footer>
      </div>
    </ContextePanneau.Provider>
  );
}
