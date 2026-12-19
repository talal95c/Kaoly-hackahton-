import { nombre, useIntegration } from "../../demo/api";
import { Chargement, Erreur, MessageRadar } from "./ui";

export default function Chapitre2({ suivant }: { suivant: (n: number, replique?: string) => void }) {
  const { data, error, isLoading } = useIntegration();
  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  return (
    <>
      <h1>Vos outils, lus tels quels</h1>
      <p className="demo-discret">Radar se branche sur les exports que Brévane produit déjà. Rien n'est remplacé, rien n'est ressaisi.</p>

      <div className="demo-connexions" role="table" aria-label="Sources lues">
        {data.sources.map((s) => (
          <div key={s.fichier} className="demo-connexion" role="row">
            <span role="cell" className="demo-connexion__outil">
              <strong>{s.outil.charAt(0).toUpperCase() + s.outil.slice(1)}</strong>
              <span className="demo-discret"> · {s.contenu.toLowerCase()}, {s.agence}</span>
            </span>
            <span role="cell" className="demo-discret demo-connexion__lignes">{nombre(s.lignes)} lignes</span>
            <span role="cell" className="demo-etat-lu">Lu</span>
          </div>
        ))}
        <div className="demo-connexion" role="row">
          <span role="cell" className="demo-connexion__outil">
            <strong>Messagerie et téléphonie</strong>
            <span className="demo-discret"> · courriels, appels, Teams</span>
          </span>
          <span role="cell" className="demo-discret demo-connexion__lignes">
            {nombre(data.echanges.courriels + data.echanges.appels + data.echanges.teams)} lignes
          </span>
          <span role="cell" className="demo-etat-lu">Lu</span>
        </div>
      </div>

      <MessageRadar>
        <p>
          J'ai lu {nombre(data.lignes_lues)} lignes{data.duree_ms ? ` en ${nombre(data.duree_ms / 1000, 1)} secondes` : ""} :{" "}
          {nombre(data.clients)} clients, {nombre(data.machines)} machines, {nombre(data.interventions)} interventions, Paris et Lyon réunis.
        </p>
        <p>J'ai fini de lire. Par où commence-t-on ?</p>
      </MessageRadar>

      <div className="demo-suggestions">
        <button type="button" className="demo-choix" onClick={() => suivant(3, "Les devis")}>Les devis</button>
        <button type="button" className="demo-choix" onClick={() => suivant(4, "Le marché R404A")}>Le marché R404A</button>
      </div>
    </>
  );
}
