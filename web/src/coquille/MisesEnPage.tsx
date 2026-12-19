import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMeta } from "../api/hooks";
import { Bouton, Icone } from "../design";
import { formatDate } from "../format";
import { CHEMIN_FILE, ECRANS_BUREAU } from "./decouverte";
import { useRelance } from "./relance";
import "./coquille.css";

function Marque({ sousTitre }: { sousTitre: string }) {
  return (
    <Link to="/" className="marque" aria-label="Radar, accueil">
      <span className="marque__logo" aria-hidden>
        <Icone nom="radar" taille={20} />
      </span>
      <span className="marque__textes">
        <span className="marque__nom">Radar</span>
        <span className="marque__sous-titre">{sousTitre}</span>
      </span>
    </Link>
  );
}

function RechercheGlobale() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const [texte, setTexte] = useState(pathname === CHEMIN_FILE ? params.get("q") ?? "" : "");
  useEffect(() => {
    if (pathname === CHEMIN_FILE) setTexte(params.get("q") ?? "");
  }, [pathname, params]);
  const soumettre = (e: FormEvent) => {
    e.preventDefault();
    const suite = new URLSearchParams(pathname === CHEMIN_FILE ? params : undefined);
    if (texte.trim()) suite.set("q", texte.trim());
    else suite.delete("q");
    suite.delete("page");
    navigate(`${CHEMIN_FILE}${suite.toString() ? `?${suite}` : ""}`);
  };
  return (
    <form role="search" onSubmit={soumettre} className="coquille__recherche">
      <label className="recherche">
        <span className="visuellement-cache">Chercher un client, un n° de bon, une machine</span>
        <Icone nom="recherche" taille={16} />
        <input type="search" className="champ__saisie" placeholder="Client, n° de bon, machine…" value={texte} onChange={(e) => setTexte(e.target.value)} />
      </label>
    </form>
  );
}

export function MiseEnPageBureau({ children }: { children: ReactNode }) {
  const meta = useMeta();
  const relance = useRelance();
  const actif = relance.etat === "demarrage" || relance.etat === "en_cours";
  return (
    <div className="coquille">
      <a href="#contenu" className="lien-evitement">
        Aller au contenu
      </a>
      <header className="coquille__entete">
        <div className="coquille__barre">
          <Marque sousTitre="Brévane Froid & Cuisine" />
          <nav className="coquille__nav" aria-label="Navigation principale">
            {ECRANS_BUREAU.map(({ ecran }) => (
              <NavLink key={ecran.chemin} to={ecran.chemin} end={ecran.chemin === "/"} className="coquille__lien">
                {ecran.icone ? <Icone nom={ecran.icone} taille={16} /> : null}
                {ecran.titre}
              </NavLink>
            ))}
          </nav>
          <div className="coquille__outils">
            <RechercheGlobale />
            {meta.data ? (
              <span className="coquille__date" title="Date de référence des données">
                Données au <strong>{formatDate(meta.data.date_reference)}</strong>
              </span>
            ) : null}
            <Bouton variante="principal" icone="relancer" chargement={actif} onClick={actif ? relance.ouvrir : relance.lancer} className="coquille__relancer">
              <span className="coquille__relancer-texte">{actif ? "Radar tourne…" : "Relancer Radar"}</span>
            </Bouton>
            <Link to="/terrain" className="bouton bouton--discret coquille__terrain" title="Version technicien">
              <Icone nom="terrain" taille={16} />
              <span className="coquille__relancer-texte">Technicien</span>
            </Link>
          </div>
        </div>
      </header>
      <main id="contenu" className="coquille__contenu">
        {children}
      </main>
    </div>
  );
}

export function MiseEnPageTerrain({ children }: { children: ReactNode }) {
  return (
    <div className="terrain-coquille">
      <header className="terrain-coquille__entete">
        <Marque sousTitre="Technicien" />
        <Link to={CHEMIN_FILE} className="terrain-coquille__bureau">
          Bureau
        </Link>
      </header>
      <main id="contenu" className="terrain-coquille__contenu">
        {children}
      </main>
    </div>
  );
}
