import { useState } from "react";
import { nombre, useIntegration } from "./api";
import { Chargement, Erreur, MessageRadar } from "./ui";

export default function Chapitre2({ suivant }: { suivant: (n: number) => void }) {
  const { data, error, isLoading } = useIntegration();
  const [tout, setTout] = useState(false);
  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  const visibles = tout ? data.sources : data.sources.slice(0, 3);
  return (
    <>
      <h1>Radar se pose sur vos outils, sans rien remplacer</h1>
      <p className="demo-discret">
        Sellsy, Sage et l'appli terrain à Paris ; EBP et les bons papier ressaisis à Lyon. Radar lit leurs exports tels quels.
      </p>

      <ul className="demo-liste" style={{ listStyle: "none", padding: 0, gap: 10 }}>
        {visibles.map((s) => (
          <li key={s.fichier}>
            <strong>{s.contenu}</strong> · {s.outil}, {s.agence}{" "}
            <span className="demo-discret">
              — <span className="demo-source">{s.fichier}</span>, {nombre(s.lignes)} lignes
            </span>
          </li>
        ))}
      </ul>
      {!tout && data.sources.length > 3 && (
        <button type="button" className="demo-lien" style={{ alignSelf: "flex-start" }} onClick={() => setTout(true)}>
          Voir les {data.sources.length} exports
        </button>
      )}

      <p>
        En tout, {nombre(data.lignes_lues)} lignes lues
        {data.duree_ms ? ` en ${nombre(data.duree_ms / 1000, 1)} secondes` : ""} : {nombre(data.clients)} clients,{" "}
        {nombre(data.machines)} machines et {nombre(data.interventions)} interventions, Paris et Lyon réunis.
      </p>

      <MessageRadar>
        <p>J'ai fini de lire. Par où commence-t-on ?</p>
      </MessageRadar>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginLeft: 42 }}>
        <button type="button" className="demo-choix" onClick={() => suivant(3)}>
          Les devis
        </button>
        <button type="button" className="demo-choix" onClick={() => suivant(4)}>
          Le marché R404A
        </button>
      </div>
    </>
  );
}
