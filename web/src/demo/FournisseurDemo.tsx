/**
 * Le moteur de la démo. Il garde l'étape atteinte et la fait avancer sur les seuls gestes réels :
 * - un clic dans le produit (le composant appelle `atteindre`) ;
 * - un événement du journal reçu par le flux SSE (geste du technicien, devis rédigé, devis validé) ;
 * - un changement de profil (la page se recharge sur le profil de la présidente).
 * L'étape ne recule jamais. Hors démo, tout ceci est inerte : le produit se comporte normalement.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useFluxDemo } from "./api";
import { ecrireEtat, lireEtat, quitterDemo, type EtatDemo } from "./etat";
import { ETAPES, duDossierDemo, etapeParId, rang, type Etape, type IdCible, type IdEtape } from "./scenario";
import { Pastille } from "./Pastille";
import "./demo-mode.css";

type ContexteDemo = {
  actif: boolean;
  etape: Etape | null;
  /** Rang de l'étape courante (0 à ETAPES.length - 1), -1 hors démo. */
  index: number;
  /** Fait avancer la démo jusqu'à `id` si elle n'y est pas déjà (jamais de retour en arrière). */
  atteindre: (id: IdEtape) => void;
  /** Vrai si la démo a atteint (ou dépassé) l'étape `id`. */
  aAtteint: (id: IdEtape) => boolean;
  quitter: () => void;
};

const Contexte = createContext<ContexteDemo>({
  actif: false,
  etape: null,
  index: -1,
  atteindre: () => {},
  aAtteint: () => false,
  quitter: () => {},
});

export const useDemo = () => useContext(Contexte);

/** Props à étaler sur l'élément désigné : `<button {...useCibleDemo("valider-devis")}>`. */
export function useCibleDemo(id: IdCible) {
  const { actif, etape } = useDemo();
  return { "data-demo-cible": id, "data-demo-halo": actif && etape?.cible === id ? "" : undefined } as const;
}

/** Le profil affiché, tel que la coquille de Talal le garde (radar/Profils.tsx). */
function profilCourant(): string | null {
  try {
    return sessionStorage.getItem("radar.profil");
  } catch {
    return null;
  }
}

export function FournisseurDemo({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<EtatDemo | null>(lireEtat);

  const atteindre = useCallback((id: IdEtape) => {
    setEtat((avant) => {
      if (!avant || rang(id) <= rang(avant.etape)) return avant;
      const apres = { ...avant, etape: id };
      ecrireEtat(apres);
      return apres;
    });
  }, []);

  // Le journal fait avancer la démo, même quand le geste vient d'un autre appareil (le téléphone).
  useFluxDemo(
    etat
      ? (e) => {
          if (e.id <= etat.coupure) return;
          if (e.type === "geste_terrain" || (duDossierDemo(e.action_id) && (e.type === "creee" || e.type === "redigee"))) atteindre("devis-pret");
          if (duDossierDemo(e.action_id) && (e.type === "validee" || e.type === "deposee")) atteindre("vers-presidente");
        }
      : undefined,
  );

  // Le changement de profil recharge la page : on arrive chez la présidente.
  useEffect(() => {
    if (etat && rang(etat.etape) >= rang("vers-presidente") && profilCourant() === "E001") atteindre("presidente");
  }, [etat, atteindre]);

  const valeur = useMemo<ContexteDemo>(() => {
    const etape = etat ? etapeParId(etat.etape) : null;
    const index = etat ? rang(etat.etape) : -1;
    return {
      actif: !!etat,
      etape,
      index,
      atteindre,
      aAtteint: (id) => index >= rang(id),
      quitter: () => quitterDemo(),
    };
  }, [etat, atteindre]);

  return (
    <Contexte.Provider value={valeur}>
      {children}
      {valeur.actif && valeur.etape && <Pastille etape={valeur.etape} index={valeur.index} total={ETAPES.length} quitter={valeur.quitter} />}
    </Contexte.Provider>
  );
}
