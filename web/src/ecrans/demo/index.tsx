import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { DefinitionEcran } from "../../coquille/ecran";
import { envoyer } from "./api";
import Chapitre2 from "./Chapitre2";
import Chapitre3 from "./Chapitre3";
import Chapitre4 from "./Chapitre4";
import Chapitre5 from "./Chapitre5";
import "./demo.css";

export const ecran: DefinitionEcran = { chemin: "/demo/:chapitre?", titre: "Démo", ordre: 1, navigation: null, plein: true };

/** Les cinq chapitres. Le premier est la landing (page à part). */
export const CHAPITRES = [
  { n: 1, titre: "Radar" },
  { n: 2, titre: "L'intégration" },
  { n: 3, titre: "Le fil d'un devis" },
  { n: 4, titre: "Le marché R404A" },
  { n: 5, titre: "Le résumé" },
] as const;

const LANDING = "/landing.html";

export default function Demo() {
  const { chapitre } = useParams();
  const n = Math.min(5, Math.max(2, Number(chapitre) || 2));
  const naviguer = useNavigate();
  const qc = useQueryClient();
  const [rejeu, setRejeu] = useState<"" | "en-cours" | "fait">("");

  const aller = useCallback(
    (cible: number) => {
      if (cible <= 1) window.location.assign(LANDING);
      else naviguer(`/demo/${Math.min(5, cible)}`);
    },
    [naviguer],
  );

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      if (cible && ["INPUT", "TEXTAREA", "SELECT"].includes(cible.tagName)) return;
      if (e.key === "ArrowRight") aller(n + 1);
      if (e.key === "ArrowLeft") aller(n - 1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [n, aller]);

  useEffect(() => {
    document.title = `${CHAPITRES[n - 1].titre} · Radar`;
    window.scrollTo(0, 0);
  }, [n]);

  const rejouer = async () => {
    setRejeu("en-cours");
    try {
      await envoyer("/api/demo/rejouer");
      await qc.invalidateQueries();
      setRejeu("fait");
      naviguer("/demo/2");
    } catch {
      setRejeu("");
    }
  };

  return (
    <div className="demo">
      <header className="demo-entete">
        <a href={LANDING} className="demo-logo" aria-label="Radar, retour à l'accueil">
          <span className="demo-logo__point" aria-hidden="true" /> Radar
        </a>
        <span className="demo-entete__chapitre">{CHAPITRES[n - 1].titre}</span>
      </header>

      <main className="demo-colonne" key={n}>
        {n === 2 && <Chapitre2 suivant={aller} />}
        {n === 3 && <Chapitre3 suivant={aller} />}
        {n === 4 && <Chapitre4 suivant={aller} />}
        {n === 5 && <Chapitre5 />}
      </main>

      <footer className="demo-pied">
        <nav className="demo-points" aria-label="Chapitres de la démo">
          {CHAPITRES.map((c) => (
            <button
              key={c.n}
              type="button"
              className={`demo-point${c.n === n ? " demo-point--actif" : ""}`}
              aria-current={c.n === n ? "step" : undefined}
              aria-label={`${c.n}. ${c.titre}`}
              title={`${c.n}. ${c.titre}`}
              onClick={() => aller(c.n)}
            />
          ))}
        </nav>
        <div className="demo-pied__liens">
          <button type="button" className="demo-lien" onClick={rejouer} disabled={rejeu === "en-cours"}>
            {rejeu === "en-cours" ? "Remise à zéro…" : rejeu === "fait" ? "Démo remise à zéro" : "Rejouer la démo"}
          </button>
          <Link to="/architecture" className="demo-lien">Architecture</Link>
        </div>
      </footer>
    </div>
  );
}
