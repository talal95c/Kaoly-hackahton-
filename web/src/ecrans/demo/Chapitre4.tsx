import { useRef, useState } from "react";
import { dateLongue, euros, nombre, useR404A , minusculeInitiale } from "./api";
import { Carte, Chargement, CitationEntretien, Erreur, MessageRadar, Provenance } from "./ui";

export default function Chapitre4({ suivant }: { suivant: (n: number) => void }) {
  const { data, error, isLoading } = useR404A();
  const [etape, setEtape] = useState(0);
  const [voix, setVoix] = useState<"" | "en-cours" | "lecture" | "echec">("");
  const audio = useRef<HTMLAudioElement | null>(null);
  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  const p = data.proposition;

  const ecouter = async () => {
    if (audio.current) {
      audio.current.currentTime = 0;
      void audio.current.play();
      setVoix("lecture");
      return;
    }
    setVoix("en-cours");
    try {
      const r = await fetch("/api/demo/r404a/voix");
      if (!r.ok) throw new Error();
      const url = URL.createObjectURL(await r.blob());
      const a = new Audio(url);
      a.onended = () => setVoix("");
      audio.current = a;
      await a.play();
      setVoix("lecture");
    } catch {
      setVoix("echec");
    }
  };

  return (
    <>
      <h1>Le marché qui vient à nous</h1>

      <MessageRadar>
        <p>
          Depuis le 1er janvier 2025, le règlement européen 2024/573 n'autorise plus l'entretien des installations au R404A qu'avec du
          fluide recyclé, et plus du tout après le {new Date(`${data.fin_entretien}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.
        </p>
        <p>
          Brévane entretient {nombre(data.machines_r404a)} machines au R404A chez {nombre(data.clients_r404a)} clients.{" "}
          {nombre(data.machines_pannes)} d'entre elles sont déjà tombées en panne au moins trois fois en deux ans.
        </p>
        <Provenance>
          <span>{data.regle}</span>
          <span>Parc : parc_equipements.csv ; pannes : interventions de Paris et de Lyon, 24 mois.</span>
        </Provenance>
      </MessageRadar>

      <CitationEntretien c={data.citation} />

      {etape === 0 && (
        <button type="button" className="demo-choix" style={{ marginLeft: 42, alignSelf: "flex-start" }} onClick={() => setEtape(1)}>
          Par où commencer ?
        </button>
      )}

      {etape >= 1 && (
        <MessageRadar>
          <p>
            Par là où nous sommes déjà. Cette semaine, {nombre(data.tournees.total)} rendez-vous tombent sur une machine au R404A : le
            technicien est sur place, la conversation coûte zéro déplacement.
          </p>
          <p>
            Le parc est dense :{" "}
            {data.villes.slice(0, 3).map((v, i) => (
              <span key={v.code_postal}>
                {i > 0 ? (i === 2 ? " et " : ", ") : ""}
                {v.ville} ({v.code_postal}, {nombre(v.machines)} machines)
              </span>
            ))}
            .
          </p>
          {data.mois_creux.length > 0 && (
            <p>
              Et l'historique montre les mois creux pour poser :{" "}
              {data.mois_creux.map((m) => `${m.mois} (${nombre(m.interventions_par_mois)} interventions par mois)`).join(", ")}.
            </p>
          )}
          <Provenance libelle="Voir le détail">
            {data.villes.map((v) => (
              <span key={v.code_postal}>
                {v.ville}, {v.code_postal} : {nombre(v.machines)} machines
              </span>
            ))}
            {data.tournees.exemples.map((t, i) => (
              <span key={i}>
                {dateLongue(t.date)} : {t.client_nom}, {minusculeInitiale(t.machine)}
                {t.technicien ? ` (${t.technicien})` : ""}
              </span>
            ))}
          </Provenance>
        </MessageRadar>
      )}

      {etape === 1 && p && (
        <button type="button" className="demo-choix" style={{ marginLeft: 42, alignSelf: "flex-start" }} onClick={() => setEtape(2)}>
          Montre-moi un client
        </button>
      )}

      {etape >= 2 && p && (
        <>
          <MessageRadar>
            <p>
              {p.client_nom} : {minusculeInitiale(p.machine)}, {nombre(p.pannes_24_mois)} pannes en deux ans. {p.visite ?? ""}
            </p>
          </MessageRadar>
          <Carte
            titre={`Remplacement proposé : ${euros(p.montant_ht)} hors taxes`}
            action={{ libelle: voix === "lecture" ? "Réécouter le script" : "Écouter le script d'appel", onClick: ecouter, enCours: voix === "en-cours" }}
            etat="Aperçu, non envoyé"
          >
            <p>
              Deux créneaux dans la période la plus creuse ({p.mois_creux}) : {p.creneaux.map((c) => c.libelle).join(" ou ")}.
            </p>
            <Provenance libelle="Lire le script d'appel">
              <span style={{ fontStyle: "italic" }}>{p.script}</span>
            </Provenance>
            <Provenance>
              {p.preuves.map((x, i) => (
                <span key={i}>
                  {x.libelle} · <span className="demo-source">{x.fichier.split("/").pop()}{x.ligne ? `, ligne ${nombre(x.ligne)}` : ""}</span>
                </span>
              ))}
              <span>Prix : médiane des remplacements comparables acceptés (devis.csv). Créneaux : mois le plus creux de l'historique de l'agence.</span>
            </Provenance>
            {voix === "echec" && <p className="demo-erreur">La voix n'a pas répondu : le script reste lisible ci-dessus.</p>}
          </Carte>
          <button type="button" className="demo-choix" onClick={() => suivant(5)}>
            Résumer ce que Radar a fait →
          </button>
        </>
      )}
    </>
  );
}
