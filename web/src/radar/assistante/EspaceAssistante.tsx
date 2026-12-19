/**
 * Vue de l'assistante (Karine Laine, ADV) : la conversation avec Dara, rien d'autre.
 * Chaque message de Dara n'apparaît que lorsque son étape est atteinte (mode démo) ou après le même clic (parcours libre).
 * Tous les chiffres viennent de /api/demo/* et /api/actions/* ; aucune attente simulée.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { requete } from "../../api/client";
import { useCibleDemo, useDemo } from "../../demo/FournisseurDemo";
import { heure, ilYa, minusculeInitiale, nombre, useDossierDevis, useFluxDemo, type DossierDevis } from "../../demo/api";
import { formatMontantCourt, formatNombre } from "../../format";
import { Brouillon, type Dossier, type Espace, type Reponse, type Sujet } from "../EspaceRadar";
import { Profils, profil } from "../Profils";
import { Button } from "../../components/fabricui/button";
import { Badge } from "../../components/fabricui/badge";
import { Avatar } from "../../components/fabricui/avatar";
import { Ripple } from "../../components/fabricui/ripple";
import { Progress } from "../../components/fabricui/progress";
import { Skeleton } from "../../components/fabricui/skeleton";
import { Textarea } from "../../components/fabricui/textarea";
import { Toaster, toast } from "../../components/fabricui/toast";
import { TooltipProvider } from "../../components/fabricui/tooltip";
import { Icone } from "../../design/icones";
import { BulleUtilisatrice, MessageDara } from "./messages";
import { TiroirTelephone } from "./telephone";
import { CarteDevis, FeuilleDevis, estEnvoye, useDevis } from "./devis";
import "./assistante.css";

type Echange = { question: string; reponse?: Reponse; erreur?: string };
type Cle = "integration" | "q-devis" | "devis" | "terrain" | "envoye" | `c${number}`;
const SCENARIO: Cle[] = ["integration", "q-devis", "devis", "terrain", "envoye"];
const QUESTION_DEVIS = "Quels devis traiter en premier ?";

const capitale = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/* ---------- Message 1 : le point du matin, sur les dossiers de Karine ---------- */

function libelleSujet(s: Sujet) {
  const un = s.total <= 1;
  switch (s.module) {
    case "m1":
      return "devis à traiter";
    case "m3":
      return un ? "intervention à facturer" : "interventions à facturer";
    case "m5":
      return un ? "contrat à renouveler" : "contrats à renouveler";
    case "m7":
      return un ? "facture à relancer" : "factures à relancer";
    default:
      return minusculeInitiale(s.titre);
  }
}

function ListeDossiers({ dossiers }: { dossiers: Dossier[] }) {
  return (
    <ul className="da-dossiers">
      {dossiers.map((x) => (
        <li key={x.id}>
          <Link to={`/actions/${encodeURIComponent(x.id)}#document`}>
            <span className="da-dossiers__texte">
              <strong>{x.client_nom}</strong>
              <span>{x.titre}</span>
            </span>
            <span className="da-num">{formatMontantCourt(x.montant)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function MessageBrief({ q, d }: { q: UseQueryResult<Espace>; d?: DossierDevis }) {
  if (q.isPending)
    return (
      <div className="da-lecture" role="status">
        <Ripple size={64} state="searching" label="Dara prépare votre journée" />
        <span>Dara prépare votre journée…</span>
      </div>
    );
  if (q.isError || !q.data)
    return (
      <MessageDara etat="error">
        <p>Je n'arrive pas à relire vos dossiers : {q.error instanceof Error ? q.error.message : "le serveur ne répond pas"}.</p>
        <Button variant="ghost" onClick={() => void q.refetch()}>
          Réessayer
        </Button>
      </MessageDara>
    );
  const sujets = q.data.insights.filter((s) => s.total > 0);
  const prenom = q.data.profil.nom.split(" ")[0];
  // Un dossier par sujet : la réponse sur les devis détaillera les suivants.
  const premiers = sujets.flatMap((s) => s.dossiers.slice(0, 1));
  return (
    <MessageDara>
      <p>Bonjour {prenom}. Voici votre matinée.</p>
      {sujets.length > 0 ? (
        <ul className="da-brief">
          {sujets.map((s) => (
            <li key={s.module}>
              <strong>{formatNombre(s.total)}</strong>
              <span>{libelleSujet(s)}</span>
              <em>{formatMontantCourt(s.montant)}</em>
            </li>
          ))}
        </ul>
      ) : (
        <p>Rien d'urgent ce matin.</p>
      )}
      {premiers.length > 0 && (
        <>
          <p className="da-discret">À regarder en premier :</p>
          <ListeDossiers dossiers={premiers} />
        </>
      )}
      {d && (
        <p>
          {d.dossier.technicien_nom} est chez {d.dossier.client_nom} ce matin. Je vous préviens dès qu'il a terminé.
        </p>
      )}
    </MessageDara>
  );
}

/* ---------- Message 2 : quels devis envoyer en premier ---------- */

function MessagePriorites({ d, sujet }: { d: DossierDevis; sujet?: Sujet }) {
  const m = d.mesures;
  return (
    <MessageDara>
      <p>
        Après celui de ce matin, ceux-ci : ce sont les plus gros. Et le temps compte : un devis met en ce moment {nombre(m.delai_median_envoi_jours)} jours à partir ; envoyé
        sous deux jours, il est signé {nombre(m.signature_rapide_pct, 1)} % du temps, contre {nombre(m.signature_lente_pct, 1)} % au-delà.
      </p>
      {sujet && sujet.dossiers.length > 1 && <ListeDossiers dossiers={sujet.dossiers.slice(1, 4)} />}
      {sujet && sujet.total > 0 && (
        <Link className="da-tout" to="/radar/actions?site=paris&module=m1&statut=a_valider">
          Voir les {formatNombre(sujet.total)} devis à traiter
        </Link>
      )}
    </MessageDara>
  );
}

/* ---------- Message 3 : le technicien a fini ---------- */

function Frise({ etapes }: { etapes: DossierDevis["etapes"] }) {
  const faites = etapes.filter((e) => e.fait_le).length;
  return (
    <div className="da-frise">
      <Progress value={(faites / etapes.length) * 100} state={faites === etapes.length ? "done" : undefined} size="sm" aria-label={`Dossier : ${faites} étapes sur ${etapes.length}`} />
      <ol>
        {etapes.map((e) => (
          <li key={e.cle} data-fait={e.fait_le ? "" : undefined}>
            <span>{e.libelle}</span>
            <small>{e.fait_le ? heure(e.fait_le) : "—"}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Le fil ---------- */

export default function EspaceAssistante() {
  const demo = useDemo();
  useFluxDemo();
  const espace = useQuery({ queryKey: ["espace", profil.id], queryFn: () => requete<Espace>("/espace?profil=" + profil.id) });
  const sujetDevis = espace.data?.insights.find((x) => x.module === "m1");
  const dossier = useDossierDevis();
  const d = dossier.data;
  const ev = d?.evenement_terrain ?? null;
  const devisRedige = !!d?.etapes.find((e) => e.cle === "devis")?.fait_le;
  const envoyeLe = d?.etapes.find((e) => e.cle === "envoi")?.fait_le ?? d?.etapes.find((e) => e.cle === "validation")?.fait_le;
  const devis = useDevis(d?.devis_action_id ?? null, devisRedige);
  const envoye = estEnvoye(devis.action.data);
  // Le devis est prêt quand il est rédigé (journal), ou déjà rédigé par l'IA, ou si le modèle a échoué (texte du code).
  const docDevis = devis.action.data?.document;
  const devisPret =
    devisRedige || devis.redaction === "echec" || envoye || (devis.redaction === "" && !!docDevis && docDevis.origine !== "gabarit");

  const [devisDemande, demanderDevis] = useState(false);
  // La question relance la vraie mesure des devis : Dara réfléchit le temps réel de la requête.
  const [mesureEnCours, setMesureEnCours] = useState(false);
  const [telephone, ouvrirTelephone] = useState(false);
  const [feuille, ouvrirFeuille] = useState(false);
  const [echanges, setEchanges] = useState<Echange[]>([]);
  const [ordre, setOrdre] = useState<Cle[]>([]);
  const [question, saisir] = useState("");

  const cibleSuggestion = useCibleDemo("suggestion-devis");
  const cibleTerrain = useCibleDemo("ouvrir-terrain");
  const cibleOuvrirDevis = useCibleDemo("ouvrir-devis");
  const cibleValider = useCibleDemo("valider-devis");

  const montrerDevis = devisDemande || demo.aAtteint("terrain");
  const terrainArrive = montrerDevis && !!d && (!!ev || !!d.devis_action_id);
  const visibles = useMemo(() => {
    const v: Cle[] = ["integration"];
    if (montrerDevis) v.push("q-devis", "devis");
    if (terrainArrive) v.push("terrain");
    if (terrainArrive && envoye) v.push("envoye");
    return v;
  }, [montrerDevis, terrainArrive, envoye]);
  // L'ordre d'apparition : un message de Dara qui arrive se place après les questions déjà posées.
  const affiches = useMemo(() => [...ordre, ...SCENARIO.filter((k) => visibles.includes(k) && !ordre.includes(k))], [ordre, visibles]);
  useEffect(() => {
    if (affiches.length !== ordre.length) setOrdre(affiches);
  }, [affiches, ordre.length]);

  useEffect(() => {
    document.title = "Conversation · Dara";
  }, []);

  // Le journal a parlé : la démo avance (le moteur le fait aussi sur le flux ; ceci couvre un rechargement).
  const { actif, atteindre } = demo;
  useEffect(() => {
    if (actif && terrainArrive) atteindre("devis-pret");
  }, [actif, terrainArrive, atteindre]);
  useEffect(() => {
    if (actif && terrainArrive && envoye) atteindre("vers-presidente");
  }, [actif, terrainArrive, envoye, atteindre]);

  // L'arrivée du message du terrain, signalée par un toast (jamais au premier chargement).
  const vu = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!d) return;
    const h = ev?.horodatage ?? null;
    if (vu.current === undefined) vu.current = h;
    else if (h && h !== vu.current) {
      vu.current = h;
      toast.info(`${ev?.technicien_nom} vient de finir`, { description: d.dossier.client_nom });
    }
  }, [d, ev]);

  // Défilement doux vers le dernier message.
  const fin = useRef<HTMLDivElement>(null);
  const signature = `${affiches.join()}|${echanges.map((e) => (e.reponse ? 1 : e.erreur ? 2 : 0)).join()}|${devisRedige}|${!!devis.action.data}|${envoye}|${espace.isSuccess}|${dossier.isSuccess}`;
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fin.current?.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "end" });
  }, [signature]);

  const equipe = espace;

  const enCours = echanges.some((e) => !e.reponse && !e.erreur);
  async function poser(texte: string) {
    const t = texte.trim();
    if (!t || enCours) return;
    const n = echanges.length;
    const historique = echanges
      .filter((e) => e.reponse)
      .slice(-4)
      .flatMap((e) => [
        { role: "user", texte: e.question },
        { role: "assistant", texte: e.reponse!.texte },
      ]);
    setEchanges((a) => [...a, { question: t }]);
    setOrdre([...affiches, `c${n}`]);
    saisir("");
    try {
      const reponse = await requete<Reponse>("/espace/conversation", {
        method: "POST",
        body: JSON.stringify({ profil: profil.id, question: t, historique }),
      });
      setEchanges((a) => a.map((e, i) => (i === n ? { ...e, reponse } : e)));
    } catch (err) {
      setEchanges((a) => a.map((e, i) => (i === n ? { ...e, erreur: err instanceof Error ? err.message : "Dara n'a pas pu répondre." } : e)));
    }
  }
  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void poser(question);
  };

  const lien = d ? `${window.location.origin}/terrain?profil=${encodeURIComponent(d.dossier.technicien_id)}&demo=1` : "";
  const prenom = d?.dossier.technicien_nom.split(" ")[0] ?? "";

  const demanderLesDevis = () => {
    demanderDevis(true);
    setMesureEnCours(true);
    void dossier.refetch().finally(() => setMesureEnCours(false));
    demo.atteindre("terrain");
  };
  const ouvrirLeDevis = () => {
    ouvrirFeuille(true);
    demo.atteindre("validation");
  };
  const validerLeDevis = async () => {
    if (await devis.valider()) demo.atteindre("vers-presidente");
  };

  function rendu(k: Cle) {
    switch (k) {
      case "integration":
        return (
          <div key={k}>
            <MessageBrief q={espace} d={d} />
            {espace.isSuccess && !montrerDevis && (
              <div className="da-suggestions">
                <Button variant="ghost" onClick={demanderLesDevis} {...cibleSuggestion}>
                  {QUESTION_DEVIS}
                </Button>
              </div>
            )}
          </div>
        );
      case "q-devis":
        return <BulleUtilisatrice key={k}>{QUESTION_DEVIS}</BulleUtilisatrice>;
      case "devis":
        if (dossier.isPending || mesureEnCours)
          return (
            <MessageDara key={k} etat="thinking" libelle="Dara mesure les devis">
              <p className="da-discret">Dara mesure les délais des devis…</p>
              <Skeleton width="80%" />
              <Skeleton width="60%" />
            </MessageDara>
          );
        if (dossier.isError || !d)
          return (
            <MessageDara key={k} etat="error">
              <p>Je n'arrive pas à relire les devis : {dossier.error instanceof Error ? dossier.error.message : "le serveur ne répond pas"}.</p>
              <Button variant="ghost" onClick={() => void dossier.refetch()}>
                Réessayer
              </Button>
            </MessageDara>
          );
        return <MessagePriorites key={k} d={d} sujet={sujetDevis} />;
      case "terrain": {
        if (!d) return null;
        const x = d.dossier;
        return (
          <MessageDara key={k}>
            <div className="da-terrain">
              <Avatar name={ev?.technicien_nom ?? x.technicien_nom} size="sm" decorative />
              <div>
                <p className="da-fort">
                  {ev ? `${ev.technicien_nom} vient de finir chez ${x.client_nom}.` : `${x.technicien_nom} a demandé un devis pour ${x.client_nom}.`}
                </p>
                {ev && (
                  <small className="da-discret">
                    {ev.metier ? `${capitale(ev.metier)} · ` : ""}
                    {ev.ou} · {ilYa(ev.horodatage)}
                  </small>
                )}
              </div>
            </div>
            {ev?.dit && <blockquote className="da-dit">« {ev.dit} »</blockquote>}
            {ev && ev.gestes.length > 0 && (
              <div className="da-gestes">
                {ev.gestes.map((g) => (
                  <Badge key={g} size="sm">
                    {g}
                  </Badge>
                ))}
              </div>
            )}
            <Frise etapes={d.etapes} />
            {d.devis_action_id ? (
              devisPret ? (
                <CarteDevis
                  d={devis.action.data}
                  chargement={devis.action.isPending}
                  redaction={devis.redaction}
                  envoyeLe={envoyeLe}
                  ouvrir={ouvrirLeDevis}
                  cible={cibleOuvrirDevis}
                />
              ) : devis.action.isError ? (
                <p className="da-erreur">
                  Le devis n'a pas pu être relu.{" "}
                  <Button variant="soft" size="sm" onClick={() => void devis.action.refetch()}>
                    Réessayer
                  </Button>
                </p>
              ) : (
                <p className="da-origine">
                  <Ripple size={20} state="thinking" label="Dara rédige" /> Dara rédige le devis à partir des prix acceptés…
                </p>
              )
            ) : (
              <p className="da-origine">
                <Badge busy size="sm">
                  En attente
                </Badge>{" "}
                J'attends la demande de devis de {prenom}.
              </p>
            )}
          </MessageDara>
        );
      }
      case "envoye":
        return (
          <MessageDara key={k}>
            <p>
              C'est parti{envoyeLe ? ` à ${heure(envoyeLe)}` : ""}. Marion le verra dans son onglet Devis.
            </p>
          </MessageDara>
        );
      default: {
        const e = echanges[Number(k.slice(1))];
        if (!e) return null;
        return (
          <div key={k} className="da-echange">
            <BulleUtilisatrice>{e.question}</BulleUtilisatrice>
            {e.reponse ? (
              <MessageDara>
                <small className="da-discret">
                  {e.reponse.ia ? "Dara" : "Données internes, sans IA"} · {e.reponse.site === "lyon" ? "Lyon" : e.reponse.site === "paris" ? "Paris" : "Paris et Lyon"}
                </small>
                {e.reponse.brouillon ? <Brouillon reponse={e.reponse} equipe={equipe.data?.equipe ?? []} /> : <p className="da-texte">{e.reponse.texte}</p>}
                {e.reponse.dossiers.length > 0 && (
                  <div className="da-liens">
                    {e.reponse.dossiers.map((x, i) => (
                      <Link key={x.id} to={`/actions/${encodeURIComponent(x.id)}#document`}>
                        <sup>{i + 1}</sup> {x.client_nom}
                      </Link>
                    ))}
                  </div>
                )}
              </MessageDara>
            ) : e.erreur ? (
              <MessageDara etat="error">
                <p role="alert">{e.erreur}</p>
                <Button variant="soft" size="sm" onClick={() => saisir(e.question)}>
                  Reprendre la question
                </Button>
              </MessageDara>
            ) : (
              <MessageDara etat="thinking" libelle="Dara consulte les dossiers">
                <p className="da-discret">Dara consulte les dossiers…</p>
              </MessageDara>
            )}
          </div>
        );
      }
    }
  }

  return (
    <div className="da" data-theme="dark" lang="fr" data-demo={demo.actif ? "" : undefined}>
      <header className="da-entete">
        <a href="/" className="da-marque" aria-label="Dara, accueil">
          <span className="da-marque__point" aria-hidden="true" />
          Dara
        </a>
        <span className="da-entete__droite">
          {d && (
            <button type="button" className="da-puce-terrain" onClick={() => ouvrirTelephone(true)} {...cibleTerrain} data-tip={`Voir l'application de ${prenom}`}>
              <Avatar name={d.dossier.technicien_nom} size="sm" decorative />
              <span>
                <strong>{prenom}</strong>
                <small>{ev ? "a terminé" : "en intervention"}</small>
              </span>
              <i className="da-puce-terrain__point" data-fini={ev ? "" : undefined} aria-hidden />
            </button>
          )}
          <Profils />
        </span>
      </header>

      <TooltipProvider className="da-colonne">
        <main className="da-fil" aria-live="polite" aria-label="Conversation avec Dara">
          {affiches.map(rendu)}
          <div ref={fin} className="da-fin" />
        </main>

        <form className="da-composer" onSubmit={soumettre}>
          <Textarea
            rows={1}
            autoGrow
            resizable={false}
            aria-label="Écrire à Dara"
            placeholder="Demandez quelque chose à Dara…"
            value={question}
            maxLength={600}
            onChange={(e) => saisir(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void poser(question);
              }
            }}
          />
          <Button type="submit" className="da-composer__envoyer" disabled={!question.trim() || enCours} aria-label="Envoyer" data-tip="Envoyer">
            <Icone nom="fleche" taille={18} />
          </Button>
        </form>
      </TooltipProvider>

      <FeuilleDevis
        d={devis.action.data}
        ouvert={feuille}
        changer={ouvrirFeuille}
        envoi={devis.envoi}
        valider={() => void validerLeDevis()}
        envoyeLe={envoyeLe}
        cible={cibleValider}
      />
      {d && <TiroirTelephone ouvert={telephone} changer={ouvrirTelephone} lien={lien} prenom={prenom} />}
      <div className="da-calque da-calque--toasts">
        <Toaster max={2} duration={5000} />
      </div>
    </div>
  );
}
