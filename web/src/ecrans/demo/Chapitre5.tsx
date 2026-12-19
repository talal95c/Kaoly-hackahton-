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
      <h2>What Dara found</h2>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        {data.marches.marches.map((m) => (
          <div key={m.module} className="demo-carte" style={{ marginLeft: 0 }}>
            <span className="demo-discret">{m.libelle}</span>
            <span className="demo-grand">{millions(m.resultat_attendu)}</span>
            <span className="demo-discret">expected outcome, across {nombre(m.actions)} prepared actions</span>
          </div>
        ))}
      </section>
      <Provenance libelle="How this figure is calculated">
        <span>{data.marches.definition}</span>
      </Provenance>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2>During this demo</h2>
        {data.pendant_la_demo.length === 0 ? (
          <p className="demo-discret">Nothing yet: the log fills up as actions happen.</p>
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
            While reading, Dara also found {nombre(m3.encore_facturables)} jobs never invoiced, still billable for{" "}
            {euros(m3.montant_encore_facturable)}
            {m3.perdues_lyon ? `, plus ${nombre(m3.perdues_lyon)} more in Lyon past the deadline (${euros(m3.montant_perdu_lyon)})` : ""}.
          </p>
          <CitationEntretien c={m3.citation} />
        </MessageRadar>
      )}
    </>
  );
}
