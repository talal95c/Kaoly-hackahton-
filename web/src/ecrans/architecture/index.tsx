import { useEffect, useRef, useState } from "react";
import { useArchitecture } from "../../api/hooks";
import type { DefinitionEcran } from "../../coquille/ecran";
import { EnTetePage, EtatErreur, SqueletteLignes } from "../../design";

export const ecran: DefinitionEcran = { chemin: "/architecture", titre: "Architecture", ordre: 90, navigation: "bureau" };

let compteur = 0;

/** Rend un diagramme Mermaid produit par l'API (généré par radar/registre/schema.py, jamais écrit à la main). */
function Schema({ source, titre }: { source: string; titre: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    let annule = false;
    import("mermaid").then(async ({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, theme: "neutral", securityLevel: "strict", flowchart: { htmlLabels: true } });
      try {
        const { svg } = await mermaid.render(`schema-${++compteur}`, source);
        if (!annule && ref.current) ref.current.innerHTML = svg;
      } catch (e) {
        if (!annule) setErreur(String(e));
      }
    });
    return () => {
      annule = true;
    };
  }, [source]);
  return (
    <section className="carte" style={{ padding: 24, marginBottom: 24, overflowX: "auto" }} aria-label={titre}>
      <h2 style={{ marginTop: 0 }}>{titre}</h2>
      {erreur ? <pre style={{ whiteSpace: "pre-wrap" }}>{source}</pre> : <div ref={ref} style={{ minWidth: 640 }} />}
    </section>
  );
}

const euros = (v: number) => v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 4 });
const entier = (v: number) => v.toLocaleString("fr-FR");

export default function Architecture() {
  const { data, isLoading, error, refetch } = useArchitecture();
  if (isLoading) return <SqueletteLignes />;
  if (error || !data) return <EtatErreur erreur={error} onReessayer={() => refetch()} />;
  const u = data.usage_ia;
  const derniere = data.executions[0];
  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 16px" }}>
      <EnTetePage
        titre="Architecture"
        sousTitre="Ces schémas sont générés par le code (registre des modules, routeur de modèles, définitions d'agents) : ils ne peuvent pas contredire ce qui tourne."
      />
      <Schema titre="Comment l'IA fait tourner Radar" source={data.schema_execution} />

      <section className="carte" style={{ padding: 24, marginBottom: 24 }} aria-label="Coût de l'IA">
        <h2 style={{ marginTop: 0 }}>Ce que l'IA a coûté, mesuré appel par appel</h2>
        <p>
          {entier(u.appels)} appels au modèle, {entier(u.documents)} documents, {euros(u.cout_eur)} au total, soit{" "}
          {euros(u.cout_moyen_par_document_eur)} par document. Aujourd'hui : {entier(u.appels_du_jour)} appels sur un plafond de{" "}
          {entier(u.plafond_quotidien)}.
        </p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th>Modèle</th><th>Niveau</th><th>Appels</th><th>Jetons (entrée / sortie)</th><th>Durée moyenne</th><th>Rejets du contrôleur</th><th>Coût</th>
              </tr>
            </thead>
            <tbody>
              {u.par_modele.map((m) => (
                <tr key={m.modele + m.niveau}>
                  <td>{m.modele}</td>
                  <td>{m.niveau === "masse" ? "documents nombreux" : m.niveau === "argumente" ? "documents argumentés" : m.niveau}</td>
                  <td>{entier(m.appels)}</td>
                  <td>{entier(m.jetons_entree)} / {entier(m.jetons_sortie)}</td>
                  <td>{(m.duree_moyenne_ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s</td>
                  <td>{entier(m.rejets_controleur)}</td>
                  <td>{euros(m.cout_eur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {derniere && (
          <p className="discret">
            Dernière exécution de la chaîne : {entier(derniere.lignes_lues)} lignes lues, {entier(derniere.actions)} actions, en{" "}
            {(derniere.duree_ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s.
          </p>
        )}
      </section>

      <Schema titre="Comment l'IA a construit Radar" source={data.schema_construction} />

      <section className="carte" style={{ padding: 24, marginBottom: 48 }} aria-label="Registre de construction">
        <h2 style={{ marginTop: 0 }}>Registre de construction : une ligne par sous-agent</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left" }}><th>Rôle</th><th>Modèle</th><th>Tâche</th><th>Durée</th></tr>
            </thead>
            <tbody>
              {data.construction.map((l, i) => (
                <tr key={i}>
                  <td>{l.role ?? "—"}</td>
                  <td>{l.modele ?? "—"}</td>
                  <td>{l.tache ?? "—"}</td>
                  <td>{l.duree_s != null ? `${Math.round(l.duree_s / 60)} min` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
