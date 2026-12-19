import { nombre, useIntegration } from "../../demo/api";
import { Chargement, Erreur, MessageRadar } from "./ui";

export default function Chapitre2({ suivant }: { suivant: (n: number, replique?: string) => void }) {
  const { data, error, isLoading } = useIntegration();
  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  return (
    <>
      <h1>Your tools, read as they are</h1>
      <p className="demo-discret">Dara plugs into the exports Brévane already produces. Nothing is replaced, nothing is re-entered.</p>

      <div className="demo-connexions" role="table" aria-label="Sources read">
        {data.sources.map((s) => (
          <div key={s.fichier} className="demo-connexion" role="row">
            <span role="cell" className="demo-connexion__outil">
              <strong>{s.outil.charAt(0).toUpperCase() + s.outil.slice(1)}</strong>
              <span className="demo-discret"> · {s.contenu.toLowerCase()}, {s.agence}</span>
            </span>
            <span role="cell" className="demo-discret demo-connexion__lignes">{nombre(s.lignes)} rows</span>
            <span role="cell" className="demo-etat-lu">Read</span>
          </div>
        ))}
        <div className="demo-connexion" role="row">
          <span role="cell" className="demo-connexion__outil">
            <strong>Email and phone</strong>
            <span className="demo-discret"> · emails, calls, Teams</span>
          </span>
          <span role="cell" className="demo-discret demo-connexion__lignes">
            {nombre(data.echanges.courriels + data.echanges.appels + data.echanges.teams)} rows
          </span>
          <span role="cell" className="demo-etat-lu">Read</span>
        </div>
      </div>

      <MessageRadar>
        <p>
          I read {nombre(data.lignes_lues)} rows{data.duree_ms ? ` in ${nombre(data.duree_ms / 1000, 1)} seconds` : ""}:{" "}
          {nombre(data.clients)} customers, {nombre(data.machines)} machines, {nombre(data.interventions)} jobs, Paris and Lyon combined.
        </p>
        <p>I'm done reading. Where shall we start?</p>
      </MessageRadar>

      <div className="demo-suggestions">
        <button type="button" className="demo-choix" onClick={() => suivant(3, "Quotes")}>Quotes</button>
        <button type="button" className="demo-choix" onClick={() => suivant(4, "The R404A market")}>The R404A market</button>
      </div>
    </>
  );
}
