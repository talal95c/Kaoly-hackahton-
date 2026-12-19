import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErreurApi } from "./api/client";
import { EtatVide, FournisseurToasts } from "./design";
import { ECRANS } from "./coquille/decouverte";
import { MiseEnPageBureau, MiseEnPageTerrain } from "./coquille/MisesEnPage";
import { FournisseurRelance } from "./coquille/relance";
import type { DefinitionEcran } from "./coquille/ecran";
import "./design/styles.css";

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
        texte="Le lien est peut-être ancien. La file d'actions reste accessible."
        action={
          <Link to="/file" className="bouton bouton--principal">
            Ouvrir la file d'actions
          </Link>
        }
      />
    </div>
  );
}

function Application() {
  return (
    <Routes>
      {ECRANS.map(({ ecran, default: Composant, dossier }) => {
        const Mise = ecran.navigation === "terrain" ? MiseEnPageTerrain : MiseEnPageBureau;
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
            <Application />
          </FournisseurRelance>
        </FournisseurToasts>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
