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
  return <strong>{nombre(jours)} jours</strong>;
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
          <strong>Proposition de remplacement</strong>
          <div className="demo-discret">Aperçu, non envoyé</div>
        </div>
      </header>
      <div className="piece__client">
        <span className="demo-discret">Client</span>
        <strong>{p.client_nom}</strong>
        <span className="demo-discret">
          {minusculeInitiale(p.machine)}, {nombre(p.pannes_24_mois)} pannes en deux ans
        </span>
      </div>
      <table className="piece__lignes">
        <tbody>
          <tr>
            <td>Remplacement, au prix médian des remplacements comparables acceptés</td>
            <td>{euros(p.montant_ht)} HT</td>
          </tr>
        </tbody>
      </table>
      <p>
        Deux créneaux dans le mois le plus creux de l'agence ({p.mois_creux}) : {p.creneaux.map((c) => c.libelle).join(" ou ")}.
      </p>
      <h4 style={{ margin: 0 }}>Script d'appel</h4>
      <p className="piece__lettre">{p.script}</p>
      <button type="button" className="demo-bouton" style={{ marginLeft: 0, alignSelf: "flex-start" }} onClick={ecouter} disabled={voix === "en-cours"}>
        {voix === "en-cours" ? "Préparation de la voix…" : voix === "lecture" ? "Réécouter" : "Écouter le script"}
      </button>
      {voix === "echec" && <p className="demo-erreur">La voix n'a pas répondu. Le script reste lisible ci-dessus.</p>}
      <ol className="piece__sources">
        {p.preuves.map((x, i) => (
          <li key={i}>
            [{i + 1}] {x.libelle} ·{" "}
            <span className="demo-source">
              {x.fichier.split("/").pop()}
              {x.ligne ? `, ligne ${nombre(x.ligne)}` : ""}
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
  const ouvrirProposition = () => p && ouvrir({ titre: `Proposition pour ${p.client_nom}`, contenu: <Proposition p={p} /> });

  return (
    <>
      <MessageRadar>
        <p>
          Depuis le 1er janvier 2025, une installation au R404A ne peut plus être entretenue qu'avec du fluide recyclé, et plus du tout à partir du
          1er janvier 2030
          <Source n={1} fichier={reglement?.libelle ?? "Règlement (UE) 2024/573, article 13"} url={reglement?.url} detail="Texte officiel sur EUR-Lex." />. Il
          reste <CompteARebours fin={reglement?.fin_entretien ?? "2030-01-01"} />.
        </p>
        <p>
          Brévane entretient {nombre(data.machines_r404a)} machines au R404A chez {nombre(data.clients_r404a)} clients, dont{" "}
          {nombre(data.machines_pannes)} déjà tombées en panne au moins trois fois en deux ans
          <Source n={2} fichier="parc_equipements.csv" detail="Parc, et dépannages de Paris et de Lyon sur 24 mois." />.
        </p>
        {e && (
          <>
            <p>Cette règle n'est pas française : elle s'applique dans toute l'Europe.</p>
            <ul className="demo-echelles">
              <li>
                Chez les clients de Brévane, le remplacement de ce parc représente {grandMontant(e.breve.valeur)}{" "}
                <span className="demo-discret">
                  (de {grandMontant(e.breve.bas)} à {grandMontant(e.breve.haut)})
                </span>
                <Source n={3} fichier={e.breve.source.libelle} detail={e.methode} />.
              </li>
              <li>
                En France, de l'ordre de {grandMontant(e.france.valeur)}{" "}
                <span className="demo-discret">
                  (estimation, de {grandMontant(e.france.bas)} à {grandMontant(e.france.haut)})
                </span>
                <Source
                  n={4}
                  fichier={e.france.source.source ?? e.france.source.libelle}
                  url={e.france.source.url}
                  detail={`${nombre(e.france.etablissements)} ${e.france.source.libelle}, données ${e.france.source.annee_donnee}.`}
                />
                .
              </li>
              <li>
                Dans l'Union européenne, de l'ordre de {grandMontant(e.europe.valeur)}{" "}
                <span className="demo-discret">
                  (estimation, de {grandMontant(e.europe.bas)} à {grandMontant(e.europe.haut)})
                </span>
                <Source
                  n={5}
                  fichier={e.europe.source.source ?? e.europe.source.libelle}
                  url={e.europe.source.url}
                  detail={`${nombre(e.europe.etablissements)} ${e.europe.source.libelle}, données ${e.europe.source.annee_donnee}.`}
                />
                .
              </li>
            </ul>
            <p className="demo-discret">Il s'agit de {e.nature}.</p>
          </>
        )}
      </MessageRadar>

      <CitationEntretien c={data.citation} />

      {etape === 0 && (
        <div className="demo-suggestions">
          <button type="button" className="demo-choix" onClick={() => setEtape(1)}>
            Par où commencer ?
          </button>
        </div>
      )}

      {etape >= 1 && (
        <>
          <p className="demo-replique">Par où commencer ?</p>
          <MessageRadar>
            <p>
              Par les clients chez qui nous allons déjà. Cette semaine, {nombre(data.tournees.total)} rendez-vous tombent sur une machine au R404A :
              le technicien est sur place, la conversation ne coûte aucun déplacement.
            </p>
            <ul className="demo-liste">
              {data.tournees.exemples.slice(0, 3).map((t, i) => (
                <li key={i}>
                  {dateLongue(t.date)} : {t.client_nom}, {minusculeInitiale(t.machine)}
                  {t.technicien ? <span className="demo-discret"> ({t.technicien})</span> : null}
                </li>
              ))}
            </ul>
            <p>
              Ensuite, là où le parc est dense :{" "}
              {data.villes
                .slice(0, 3)
                .map((v) => `${v.ville} (${nombre(v.machines)} machines)`)
                .join(", ")}
              . Et pour poser, les mois creux de l'historique : {data.mois_creux.map((m) => m.mois).join(", ")}.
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
                Préparer la proposition pour {p.client_nom}
              </button>
            </div>
          )}
        </>
      )}

      {etape >= 2 && p && (
        <>
          <p className="demo-replique">Préparer la proposition pour {p.client_nom}</p>
          <MessageRadar>
            <p>
              C'est prêt : remplacement à {euros(p.montant_ht)} hors taxes, deux créneaux en {p.mois_creux} et le script d'appel à écouter. Rien n'est
              appelé ni envoyé.
            </p>
            <button type="button" className="demo-lien" style={{ alignSelf: "flex-start" }} onClick={ouvrirProposition}>
              Ouvrir la proposition
            </button>
          </MessageRadar>
          <div className="demo-suggestions">
            <button type="button" className="demo-choix" onClick={() => suivant(5, "Résume ce que tu as fait")}>
              Résume ce que tu as fait
            </button>
          </div>
        </>
      )}
    </>
  );
}
