import { useEffect, useRef, useState } from "react";
import { useOuvrirPanneau } from ".";
import { dateLongue, euros, grandMontant, minusculeInitiale, nombre, useEchelles, useR404A, type R404A } from "../../demo/api";
import { Chargement, CitationEntretien, Erreur, MessageRadar, Source } from "./ui";

/** Vrai compte à rebours jusqu'à la fin de l'entretien au R404A (horloge, pas une attente). */
function CompteARebours({ fin }: { fin: string }) {
  const cible = new Date(`${fin}T00:00:00`).getTime();
  const [maintenant, setMaintenant] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setMaintenant(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const jours = Math.max(0, Math.floor((cible - maintenant) / 86_400_000));
  return <strong>{nombre(jours)} days</strong>;
}

function Proposition({ p }: { p: NonNullable<R404A["proposition"]> }) {
  const [voix, setVoix] = useState<"" | "en-cours" | "lecture" | "echec">("");
  const audio = useRef<HTMLAudioElement | null>(null);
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
      const a = new Audio(URL.createObjectURL(await r.blob()));
      a.onended = () => setVoix("");
      audio.current = a;
      await a.play();
      setVoix("lecture");
    } catch {
      setVoix("echec");
    }
  };
  return (
    <article className="piece">
      <header className="piece__tete">
        <div>
          <strong>Replacement proposal</strong>
          <div className="demo-discret">Preview, not sent</div>
        </div>
      </header>
      <div className="piece__client">
        <span className="demo-discret">Customer</span>
        <strong>{p.client_nom}</strong>
        <span className="demo-discret">
          {minusculeInitiale(p.machine)}, {nombre(p.pannes_24_mois)} breakdowns in two years
        </span>
      </div>
      <table className="piece__lignes">
        <tbody>
          <tr>
            <td>Replacement, at the median price of comparable accepted replacements</td>
            <td>{euros(p.montant_ht)} excl. VAT</td>
          </tr>
        </tbody>
      </table>
      <p>
        Two slots in the branch's quietest month ({p.mois_creux}): {p.creneaux.map((c) => c.libelle).join(" or ")}.
      </p>
      <h4 style={{ margin: 0 }}>Call script</h4>
      <p className="piece__lettre">{p.script}</p>
      <button type="button" className="demo-bouton" style={{ marginLeft: 0, alignSelf: "flex-start" }} onClick={ecouter} disabled={voix === "en-cours"}>
        {voix === "en-cours" ? "Preparing voice…" : voix === "lecture" ? "Play again" : "Listen to the script"}
      </button>
      {voix === "echec" && <p className="demo-erreur">Voice didn't respond. The script is still readable above.</p>}
      <ol className="piece__sources">
        {p.preuves.map((x, i) => (
          <li key={i}>
            [{i + 1}] {x.libelle} ·{" "}
            <span className="demo-source">
              {x.fichier.split("/").pop()}
              {x.ligne ? `, row ${nombre(x.ligne)}` : ""}
            </span>
          </li>
        ))}
      </ol>
    </article>
  );
}

export default function Chapitre4({ suivant }: { suivant: (n: number, replique?: string) => void }) {
  const { data, error, isLoading } = useR404A();
  const echelles = useEchelles();
  const ouvrir = useOuvrirPanneau();
  const [etape, setEtape] = useState(0);
  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  const e = echelles.data;
  const p = data.proposition;
  const reglement = e?.reglement;
  const ouvrirProposition = () => p && ouvrir({ titre: `Proposal for ${p.client_nom}`, contenu: <Proposition p={p} /> });

  return (
    <>
      <MessageRadar>
        <p>
          Since 1 January 2025, an R404A installation can only be serviced with recycled refrigerant, and not at all from
          1 January 2030
          <Source n={1} fichier={reglement?.libelle ?? "Regulation (EU) 2024/573, Article 13"} url={reglement?.url} detail="Official text on EUR-Lex." />. That leaves
          <CompteARebours fin={reglement?.fin_entretien ?? "2030-01-01"} />.
        </p>
        <p>
          Brévane services {nombre(data.machines_r404a)} R404A machines across {nombre(data.clients_r404a)} customers, of which{" "}
          {nombre(data.machines_pannes)} have already broken down at least three times in two years
          <Source n={2} fichier="parc_equipements.csv" detail="Installed base, plus Paris and Lyon repair calls over 24 months." />.
        </p>
        {e && (
          <>
            <p>This rule isn't just French: it applies across Europe.</p>
            <ul className="demo-echelles">
              <li>
                Across Brévane's customers, replacing this installed base is worth {grandMontant(e.breve.valeur)}{" "}
                <span className="demo-discret">
                  (from {grandMontant(e.breve.bas)} to {grandMontant(e.breve.haut)})
                </span>
                <Source n={3} fichier={e.breve.source.libelle} detail={e.methode} />.
              </li>
              <li>
                In France, roughly {grandMontant(e.france.valeur)}{" "}
                <span className="demo-discret">
                  (estimate, from {grandMontant(e.france.bas)} to {grandMontant(e.france.haut)})
                </span>
                <Source
                  n={4}
                  fichier={e.france.source.source ?? e.france.source.libelle}
                  url={e.france.source.url}
                  detail={`${nombre(e.france.etablissements)} ${e.france.source.libelle}, ${e.france.source.annee_donnee} data.`}
                />
                .
              </li>
              <li>
                In the European Union, roughly {grandMontant(e.europe.valeur)}{" "}
                <span className="demo-discret">
                  (estimate, from {grandMontant(e.europe.bas)} to {grandMontant(e.europe.haut)})
                </span>
                <Source
                  n={5}
                  fichier={e.europe.source.source ?? e.europe.source.libelle}
                  url={e.europe.source.url}
                  detail={`${nombre(e.europe.etablissements)} ${e.europe.source.libelle}, ${e.europe.source.annee_donnee} data.`}
                />
                .
              </li>
            </ul>
            <p className="demo-discret">This is {e.nature}.</p>
          </>
        )}
      </MessageRadar>

      <CitationEntretien c={data.citation} />

      {etape === 0 && (
        <div className="demo-suggestions">
          <button type="button" className="demo-choix" onClick={() => setEtape(1)}>
            Where do we start?
          </button>
        </div>
      )}

      {etape >= 1 && (
        <>
          <p className="demo-replique">Where do we start?</p>
          <MessageRadar>
            <p>
              With customers we already visit. This week, {nombre(data.tournees.total)} appointments involve an R404A machine:
              the technician is on site, so the conversation costs no extra trip.
            </p>
            <ul className="demo-liste">
              {data.tournees.exemples.slice(0, 3).map((t, i) => (
                <li key={i}>
                  {dateLongue(t.date)}: {t.client_nom}, {minusculeInitiale(t.machine)}
                  {t.technicien ? <span className="demo-discret"> ({t.technicien})</span> : null}
                </li>
              ))}
            </ul>
            <p>
              Then, where the installed base is dense:{" "}
              {data.villes
                .slice(0, 3)
                .map((v) => `${v.ville} (${nombre(v.machines)} machines)`)
                .join(", ")}
              . And for installs, the historically quiet months: {data.mois_creux.map((m) => m.mois).join(", ")}.
            </p>
          </MessageRadar>
          {p && etape === 1 && (
            <div className="demo-suggestions">
              <button
                type="button"
                className="demo-choix"
                onClick={() => {
                  setEtape(2);
                  ouvrirProposition();
                }}
              >
                Prepare the proposal for {p.client_nom}
              </button>
            </div>
          )}
        </>
      )}

      {etape >= 2 && p && (
        <>
          <p className="demo-replique">Prepare the proposal for {p.client_nom}</p>
          <MessageRadar>
            <p>
              It's ready: replacement at {euros(p.montant_ht)} excl. VAT, two slots in {p.mois_creux} and the call script to listen to. Nothing has been
              called or sent.
            </p>
            <button type="button" className="demo-lien" style={{ alignSelf: "flex-start" }} onClick={ouvrirProposition}>
              Open the proposal
            </button>
          </MessageRadar>
          <div className="demo-suggestions">
            <button type="button" className="demo-choix" onClick={() => suivant(5, "Summarise what you did")}>
              Summarise what you did
            </button>
          </div>
        </>
      )}
    </>
  );
}
