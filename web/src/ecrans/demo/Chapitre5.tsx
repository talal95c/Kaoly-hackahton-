import { euros, heure, millions, nombre, useFluxDemo, useResume } from "../../demo/api";
import { Chargement, CitationEntretien, Erreur, MessageRadar, Provenance } from "./ui";

export default function Chapitre5() {
  const { data, error, isLoading } = useResume();
  useFluxDemo();
  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  const m3 = data.m3;
  return (
    <>
      <h2>Ce que Radar a trouvé</h2>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        {data.marches.marches.map((m) => (
          <div key={m.module} className="demo-carte" style={{ marginLeft: 0 }}>
            <span className="demo-discret">{m.libelle}</span>
            <span className="demo-grand">{millions(m.resultat_attendu)}</span>
            <span className="demo-discret">de résultat attendu, sur {nombre(m.actions)} actions préparées</span>
          </div>
        ))}
      </section>
      <Provenance libelle="Comment ce chiffre est calculé">
        <span>{data.marches.definition}</span>
      </Provenance>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2>Pendant cette démo</h2>
        {data.pendant_la_demo.length === 0 ? (
          <p className="demo-discret">Rien encore : le journal se remplit au fil des gestes.</p>
        ) : (
          <ul className="demo-liste">
            {data.pendant_la_demo.map((f, i) => (
              <li key={i}>
                <span className="demo-discret">{heure(f.horodatage)}</span> · {f.libelle}
              </li>
            ))}
          </ul>
        )}
      </section>

      {m3.encore_facturables != null && (
        <MessageRadar>
          <p>
            Et en lisant, Radar a aussi trouvé {nombre(m3.encore_facturables)} interventions jamais facturées, encore facturables pour{" "}
            {euros(m3.montant_encore_facturable)}
            {m3.perdues_lyon ? `, et ${nombre(m3.perdues_lyon)} autres à Lyon dont le délai est passé (${euros(m3.montant_perdu_lyon)})` : ""}.
          </p>
          <CitationEntretien c={m3.citation} />
        </MessageRadar>
      )}
    </>
  );
}
