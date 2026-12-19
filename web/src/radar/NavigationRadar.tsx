import { Link } from "react-router-dom";
import { Icone } from "../design/icones";
import { Profils, fileProfil, terrain as individuel, accueilTerrain } from "./Profils";
import "./activite.css";

export function NavigationRadar({ terrain = false, historique = false }: { terrain?: boolean; historique?: boolean }) {
  return <aside>
    <Link to={individuel ? accueilTerrain : "/radar"}><Icone nom="radar" /> Radar</Link>
    {!individuel && <>
      <Link to={fileProfil} aria-current={!terrain && !historique}><Icone nom="file" /> À traiter</Link>
      <Link to="/radar/actions?vue=suivi&statut=en_cours" aria-current={!terrain && historique}><Icone nom="horloge" /> Suivi</Link>
    </>}
    <Profils/>
  </aside>;
}
