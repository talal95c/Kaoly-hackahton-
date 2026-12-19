/**
 * Vue de l'assistante (Karine Laine, ADV) : la conversation avec Dara, rien d'autre.
 * Chaque message de Dara n'apparaît que lorsque son étape est atteinte (mode démo) ou après le même clic (parcours libre).
 * Tous les chiffres viennent de /api/demo/* et /api/actions/* ; aucune attente simulée.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { requete } from "../../api/client";
import { useCibleDemo, useDemo } from "../../demo/FournisseurDemo";
import { heure, ilYa, minusculeInitiale, nombre, useDossierDevis, useFluxDemo, useIntegration, type DossierDevis, type Integration } from "../../demo/api";
import { Brouillon, type Espace, type Reponse } from "../EspaceRadar";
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
import { BulleUtilisatrice, MessageDara, Provenance } from "./messages";
import { CarteTelephone, TiroirTelephone } from "./telephone";
import { CarteDevis, FeuilleDevis, estEnvoye, useDevis } from "./devis";
import "./assistante.css";

type Echange = { question: string; reponse?: Reponse; erreur?: string };
type Cle = "integration" | "q-devis" | "devis" | "terrain" | "envoye" | `c${number}`;
const SCENARIO: Cle[] = ["integration", "q-devis", "devis", "terrain", "envoye"];
const QUESTION_DEVIS = "Et les devis ?";

const capitale = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/* ---------- Message 1 : ce que Dara a lu ---------- */

function MessageIntegration({ q }: { q: ReturnType<typeof useIntegration> }) {
  if (q.isPending)
    return (
      <div className="da-lecture" role="status">
        <Ripple size={64} state="searching" label="Dara lit les exports" />
        <span>Dara lit les exports…</span>
      </div>
    );
  if (q.isError || !q.data)
    return (
      <MessageDara etat="error">
        <p>Je n'arrive pas à relire les exports : {q.error instanceof Error ? q.error.message : "le serveur ne répond pas"}.</p>
        <Button variant="ghost" onClick={() => void q.refetch()}>
          Réessayer
        </Button>
      </MessageDara>
    );
  return <Lecture d={q.data} />;
}

function Lecture({ d }: { d: Integration }) {
  const agences = ["Paris", "Lyon"].map((a) => ({ nom: a, sources: d.sources.filter((s) => s.agence === a) })).filter((a) => a.sources.length);
  const communes = d.sources.filter((s) => s.agence !== "Paris" && s.agence !== "Lyon");
  const numero = new Map(d.sources.map((s, i) => [s.fichier, i + 1]));
  return (
    <MessageDara>
      <p>Bonjour Karine. J'ai lu les exports de vos deux agences, tels qu'ils sortent de vos outils.</p>
      <div className="da-agences">
        {agences.map((a) => (
          <section key={a.nom} className="da-agence">
            <header>
              <strong>{a.nom}</strong>
              <span className="da-agence__outils">
                {[...new Set(a.sources.map((s) => s.outil))].map((o) => (
                  <Badge key={o} size="sm" variant="outline">
                    {capitale(o)}
                  </Badge>
                ))}
              </span>
            </header>
            <ul>
              {a.sources.map((s) => (
                <li key={s.fichier}>
                  <span>
                    {s.contenu} <em>· {s.outil}</em>
                  </span>
                  <span className="da-num">
                    {nombre(s.lignes)} lignes<sup>{numero.get(s.fichier)}</sup>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {communes.length > 0 && (
        <p className="da-discret">
          Et pour les deux : {communes.map((s) => minusculeInitiale(s.contenu)).join(", ")}.
        </p>
      )}
      <p>
        En tout, {nombre(d.lignes_lues)} lignes{d.duree_ms ? `, lues en ${nombre(d.duree_ms / 1000, 1)} secondes` : ""} : {nombre(d.clients)} clients,{" "}
        {nombre(d.machines)} machines, {nombre(d.interventions)} interventions. Et vos échanges : {nombre(d.echanges.appels)} appels,{" "}
        {nombre(d.echanges.courriels)} courriels, {nombre(d.echanges.teams)} messages Teams.
      </p>
      <p className="da-fort">Je n'ai rien remplacé : vos outils restent les vôtres.</p>
      <Provenance>
        <ol className="da-sources">
          {d.sources.map((s, i) => (
            <li key={s.fichier}>
              <span className="da-sources__n">{i + 1}</span>
              <div>
                <span>
                  {s.contenu} · {s.outil}, {s.agence}
                </span>
                <code>{s.fichier}</code>
              </div>
              <span className="da-num">{nombre(s.lignes)}</span>
            </li>
          ))}
          <li>
            <span className="da-sources__n">{d.sources.length + 1}</span>
            <div>
              <span>Messagerie et téléphonie · appels, courriels, Teams</span>
              <code>données au {d.date_reference}</code>
            </div>
            <span className="da-num">{nombre(d.echanges.appels + d.echanges.courriels + d.echanges.teams)}</span>
          </li>
        </ol>
      </Provenance>
    </MessageDara>
  );
}

/* ---------- Message 2 : le chiffre des devis ---------- */

function MessageChiffre({ d, lien, attente, ouvrirTelephone }: { d: DossierDevis; lien: string; attente: boolean; ouvrirTelephone: () => void }) {
  const m = d.mesures;
  const x = d.dossier;
  const cible = useCibleDemo("ouvrir-terrain");
  const ecart = m.signature_rapide_pct != null && m.signature_lente_pct != null ? m.signature_rapide_pct - m.signature_lente_pct : null;
  const details = [minusculeInitiale(x.machine), x.fluide, x.age_ans != null ? `${nombre(x.age_ans)} ans` : null].filter(Boolean).join(", ");
  return (
    <MessageDara>
      {d.citation && (
        <figure className="da-citation">
          <blockquote>« {d.citation.citation} »</blockquote>
          <figcaption>{d.citation.qui}</figcaption>
        </figure>
      )}
      <p>Les devis disent autre chose.</p>
      <div className="da-mesures">
        <div>
          <strong>{nombre(m.delai_median_envoi_jours)} jours</strong>
          <span>délai médian d'envoi</span>
        </div>
        <div>
          <strong>{nombre(m.part_devis_rapides_pct, 1)} %</strong>
          <span>partis en deux jours ou moins</span>
        </div>
        <div>
          <strong>
            {nombre(m.signature_rapide_pct, 1)} % <em>/</em> {nombre(m.signature_lente_pct, 1)} %
          </strong>
          <span>signés s'ils partent vite / s'ils attendent</span>
        </div>
      </div>
      <p>
        L'écart se paie en signatures{ecart != null ? ` : ${nombre(ecart, 1)} points de moins` : ""} dès qu'un devis attend. Le problème n'est pas le
        prix, c'est le délai.
      </p>
      <p>
        En ce moment, {x.technicien_nom} est chez {x.client_nom}
        {details ? ` : ${details}` : ""}. Quand il demandera le devis depuis son téléphone, je vous le pose ici.
      </p>
      <CarteTelephone prenom={x.technicien_nom.split(" ")[0]} lien={lien} attente={attente} ouvrir={ouvrirTelephone} cible={cible} />
      <Provenance>
        <ol className="da-sources">
          {d.citation && (
            <li>
              <span className="da-sources__n">1</span>
              <div>
                <span>Entretien · {d.citation.qui}</span>
                <code>{d.citation.fichier}</code>
              </div>
            </li>
          )}
          <li>
            <span className="da-sources__n">{d.citation ? 2 : 1}</span>
            <div>
              <span>Délais et signatures des devis</span>
              <code>{m.source}</code>
            </div>
          </li>
        </ol>
      </Provenance>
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
  const integration = useIntegration();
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
  const signature = `${affiches.join()}|${echanges.map((e) => (e.reponse ? 1 : e.erreur ? 2 : 0)).join()}|${devisRedige}|${!!devis.action.data}|${envoye}|${integration.isSuccess}|${dossier.isSuccess}`;
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fin.current?.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "end" });
  }, [signature]);

  const equipe = useQuery({
    queryKey: ["espace", profil.id],
    queryFn: () => requete<Espace>("/espace?profil=" + profil.id),
    enabled: echanges.some((e) => e.reponse?.brouillon),
  });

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
            <MessageIntegration q={integration} />
            {integration.isSuccess && !montrerDevis && (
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
        return <MessageChiffre key={k} d={d} lien={lien} attente={!terrainArrive} ouvrirTelephone={() => ouvrirTelephone(true)} />;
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
        <Profils />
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
