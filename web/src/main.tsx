import type React from "react";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErreurApi } from "./api/client";
import { EtatVide, FournisseurToasts } from "./design";
import { CHEMIN_FILE, ECRANS } from "./coquille/decouverte";
import { MiseEnPageBureau, MiseEnPageTerrain } from "./coquille/MisesEnPage";
import { FournisseurRelance } from "./coquille/relance";
import type { DefinitionEcran } from "./coquille/ecran";
import EspaceRadar from "./radar/EspaceRadar";
import Activite from "./radar/Activite";
import { FournisseurDemo } from "./demo/FournisseurDemo";
import "./fabric/theme.css";
import "./fabric/fabric.css";
import "./design/styles.css";
import "./fabric/bureau.css";

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      refetchOnWindowFocus: false,
      retry: (n, erreur) => n < 1 && !(erreur instanceof ErreurApi && erreur.statut >= 400 && erreur.statut < 500),
    },
  },
});

function TitreOnglet({ ecran }: { ecran: DefinitionEcran }) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = ecran.chemin === "/" ? "Radar — Brévane Froid & Cuisine" : `${ecran.titre} · Radar`;
    window.scrollTo(0, 0);
  }, [ecran, pathname]);
  return null;
}

function Introuvable() {
  return (
    <div className="page">
      <EtatVide
        centre
        titre="Cette page n'existe pas"
        texte="Le lien est peut-être ancien."
        action={
          <div className="rang">
            <Link to={CHEMIN_FILE} className="bouton bouton--principal">
              Ouvrir la file d'actions
            </Link>
            <Link to="/terrain" className="bouton">
              Version technicien
            </Link>
          </div>
        }
      />
    </div>
  );
}

function PleinEcran({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function Application() {
  return (
    <Routes>
      <Route path="/radar" element={<EspaceRadar />} />
      <Route path="/radar/actions" element={<Activite />} />
      {ECRANS.map(({ ecran, default: Composant, dossier }) => {
        const Mise = ecran.plein ? PleinEcran : ecran.navigation === "terrain" ? MiseEnPageTerrain : MiseEnPageBureau;
        return (
          <Route
            key={dossier}
            path={ecran.chemin}
            element={
              <Mise>
                <TitreOnglet ecran={ecran} />
                <Composant />
              </Mise>
            }
          />
        );
      })}
      <Route
        path="*"
        element={
          <MiseEnPageBureau>
            <Introuvable />
          </MiseEnPageBureau>
        }
      />
    </Routes>
  );
}

createRoot(document.getElementById("racine") as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <FournisseurToasts>
          <FournisseurRelance>
            <FournisseurDemo>
              <Application />
            </FournisseurDemo>
          </FournisseurRelance>
        </FournisseurToasts>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
