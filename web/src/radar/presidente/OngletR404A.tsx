/** Onglet « Plan R404A » : la règle, l'échéance, le parc par code postal, le plan mois par mois et une proposition prête. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "../../components/fabricui/badge";
import { Button } from "../../components/fabricui/button";
import { Skeleton } from "../../components/fabricui/skeleton";
import { Accordion, AccordionItem } from "../../components/fabricui/accordion";
import { BarChart, ChartCard, ChartFigure, ChartHeader, ChartTitle } from "../../components/fabricui/chart";
import { dateLongue, euros, minusculeInitiale, nombre, useR404A, type R404A } from "../../demo/api";
import { Citation } from "./Citation";

const dateAvecAnnee = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** « 3 ans et 0 mois » : le temps qui reste jusqu'à la fin de l'échéance (horloge réelle). */
function useTempsRestant(fin: string) {
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setMaintenant(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const f = new Date(`${fin}T23:59:59`);
  const jours = Math.max(0, Math.ceil((f.getTime() - maintenant.getTime()) / 86_400_000));
  let mois = (f.getFullYear() - maintenant.getFullYear()) * 12 + f.getMonth() - maintenant.getMonth();
  if (f.getDate() < maintenant.getDate()) mois -= 1;
  mois = Math.max(0, mois);
  const ans = Math.floor(mois / 12);
  const reste = mois % 12;
  const texte = [ans ? `${nombre(ans)} an${ans > 1 ? "s" : ""}` : "", reste ? `${nombre(reste)} mois` : ""].filter(Boolean).join(" et ") || `${nombre(jours)} jours`;
  return { jours, texte };
}

const libelleMois = (m: string, court = false) =>
  /^\d{4}-\d{2}/.test(m)
    ? new Date(`${m.slice(0, 7)}-15T12:00:00`).toLocaleDateString("fr-FR", court ? { month: "short", year: "2-digit" } : { month: "long", year: "numeric" })
    : m;

function Echeance({ d }: { d: R404A }) {
  const reste = useTempsRestant(d.fin_entretien);
  return (
    <section className="pres-r404a__tete">
      <div>
        <Badge variant="outline" size="sm">
          Règle
        </Badge>
        <p className="pres-regle">{d.regle ?? "La règle n'a pas été renvoyée par le serveur."}</p>
      </div>
      <div className="pres-echeance">
        <span>Fin de l'entretien</span>
        <strong>{dateAvecAnnee(d.fin_entretien)}</strong>
        <span>
          dans {reste.texte} · {nombre(reste.jours)} jours
        </span>
      </div>
    </section>
  );
}

function Chiffres({ d }: { d: R404A }) {
  const items = [
    { valeur: d.machines_r404a, libelle: "machines au R404A" },
    { valeur: d.clients_r404a, libelle: "clients concernés" },
    { valeur: d.machines_pannes, libelle: "machines déjà tombées en panne au moins trois fois en deux ans" },
  ];
  return (
    <ul className="pres-chiffres">
      {items.map((i) => (
        <li key={i.libelle}>
          <strong>{nombre(i.valeur)}</strong>
          <span>{i.libelle}</span>
        </li>
      ))}
    </ul>
  );
}

/** Le parc par code postal, en tuiles proportionnelles regroupées par département. */
function Parc({ d }: { d: R404A }) {
  const avecTournees = Array.isArray(d.parc_par_cp) && d.parc_par_cp.length > 0;
  const zones = avecTournees
    ? d.parc_par_cp
    : (d.villes ?? []).map((v) => ({ code_postal: v.code_postal, ville: v.ville, machines: v.machines, sur_tournees: 0 }));
  const max = Math.max(1, ...zones.map((z) => z.machines));
  const departements = useMemo(() => {
    const g = new Map<string, typeof zones>();
    for (const z of zones) {
      const dep = z.code_postal.slice(0, 2);
      g.set(dep, [...(g.get(dep) ?? []), z]);
    }
    return [...g.entries()]
      .map(([dep, l]) => ({ dep, zones: l.sort((a, b) => b.machines - a.machines), total: l.reduce((s, z) => s + z.machines, 0) }))
      .sort((a, b) => b.total - a.total);
  }, [zones]);
  const surTournees = zones.reduce((s, z) => s + (z.sur_tournees ?? 0), 0);

  if (!zones.length) return <p className="pres-vide">La répartition du parc par code postal n'est pas disponible.</p>;
  return (
    <section className="pres-bloc">
      <header className="pres-bloc__tete">
        <h3>Où est le parc</h3>
        <p>
          {avecTournees
            ? `Les ${nombre(zones.length)} codes postaux les plus équipés. Encadrées : les machines chez des clients déjà sur les tournées de la semaine (${nombre(surTournees)}).`
            : "Les villes les plus équipées."}
        </p>
      </header>
      <div className="pres-parc">
        {departements.map((g) => (
          <div key={g.dep} className="pres-parc__dep">
            <span className="pres-parc__nom">
              {g.dep} <small>{nombre(g.total)} machines</small>
            </span>
            <div className="pres-parc__tuiles">
              {g.zones.map((z) => (
                <div
                  key={z.code_postal}
                  className="pres-tuile"
                  data-tournee={z.sur_tournees > 0 ? "" : undefined}
                  style={{ flexGrow: z.machines, ["--part" as string]: (z.machines / max).toFixed(3) }}
                  title={`${z.ville} (${z.code_postal}) : ${nombre(z.machines)} machines${z.sur_tournees ? `, dont ${nombre(z.sur_tournees)} sur les tournées de la semaine` : ""}`}
                >
                  <span className="pres-tuile__cp">{z.code_postal}</span>
                  <strong>{nombre(z.machines)}</strong>
                  <span className="pres-tuile__ville">{z.ville}</span>
                  {z.sur_tournees > 0 && <span className="pres-tuile__tournee">{nombre(z.sur_tournees)} sur tournée</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Tournees({ d }: { d: R404A }) {
  const t = d.tournees;
  if (!t) return null;
  return (
    <section className="pres-bloc">
      <header className="pres-bloc__tete">
        <h3>Déjà sur les tournées de la semaine</h3>
        <p>
          {nombre(t.total)} rendez-vous tombent sur une machine au R404A : le technicien est sur place, la conversation ne coûte aucun déplacement.
        </p>
      </header>
      {t.exemples.length > 0 && (
        <ul className="pres-liste">
          {t.exemples.slice(0, 4).map((e, i) => (
            <li key={i}>
              <span className="pres-liste__date">{dateLongue(e.date)}</span>
              <strong>{e.client_nom}</strong>
              <span>
                {minusculeInitiale(e.machine)}
                {e.technicien ? ` · ${e.technicien}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Plan({ d }: { d: R404A }) {
  const plan = Array.isArray(d.plan_mensuel) ? d.plan_mensuel : [];
  const libelles = useMemo(() => plan.map((p) => libelleMois(p.mois, true)), [plan]);
  const valeurs = useMemo(() => plan.map((p) => p.machines), [plan]);
  const creux = plan.filter((p) => p.creux);
  const dernier = plan.at(-1);
  return (
    <section className="pres-bloc">
      {plan.length === 0 ? (
        <>
          <header className="pres-bloc__tete">
            <h3>Plan de remplacement</h3>
            <p>
              Le plan mois par mois n'est pas encore calculé par le serveur.
              {d.mois_creux?.length ? ` Mois creux de l'historique : ${d.mois_creux.map((m) => m.mois).join(", ")}.` : ""}
            </p>
          </header>
        </>
      ) : (
        <ChartCard className="pres-graphe">
          <ChartHeader>
            <div>
              <ChartTitle>Plan de remplacement prévisionnel</ChartTitle>
              <ChartFigure>
                {nombre(dernier?.cumul)} <small>machines remplacées d'ici {libelleMois(dernier?.mois ?? "")}</small>
              </ChartFigure>
            </div>
          </ChartHeader>
          <BarChart
            labels={libelles}
            values={valeurs}
            color="#8fb8ff"
            name="Machines"
            title="Machines à remplacer par mois"
            format={(v) => `${nombre(v)} machines`}
            axis={(v) => nombre(v)}
          />
          <div className="pres-plan__pied">
            {creux.length > 0 && (
              <p>
                <Badge size="sm" dot className="pres-creux">
                  Mois creux renforcés
                </Badge>{" "}
                {creux.map((c) => libelleMois(c.mois)).join(", ")}
              </p>
            )}
            {d.capacite_mensuelle != null && <p>Capacité des équipes : {nombre(d.capacite_mensuelle)} remplacements par mois.</p>}
            {d.methode_plan && <p className="pres-petit">{d.methode_plan}</p>}
          </div>
        </ChartCard>
      )}
    </section>
  );
}

/** « Écouter le script » : l'audio vient de /api/demo/r404a/voix ; 503 = voix indisponible, message clair. */
function Voix() {
  const audio = useRef<HTMLAudioElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [etat, setEtat] = useState<"" | "chargement" | "erreur">("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (src) void audio.current?.play().catch(() => {});
    return () => {
      if (src) URL.revokeObjectURL(src);
    };
  }, [src]);
  const ecouter = async () => {
    if (src && audio.current) {
      audio.current.currentTime = 0;
      void audio.current.play().catch(() => {});
      return;
    }
    setEtat("chargement");
    try {
      const r = await fetch("/api/demo/r404a/voix");
      if (r.status === 503) throw new Error("La voix de synthèse est indisponible pour le moment. Le script reste lisible ci-dessus.");
      if (!r.ok) throw new Error(`La voix n'a pas pu être préparée (erreur ${r.status}). Le script reste lisible ci-dessus.`);
      setSrc(URL.createObjectURL(await r.blob()));
      setEtat("");
    } catch (e) {
      setMessage(e instanceof Error && e.message ? e.message : "La voix n'a pas répondu. Le script reste lisible ci-dessus.");
      setEtat("erreur");
    }
  };
  return (
    <div className="pres-voix">
      <Button variant="soft" size="sm" onClick={ecouter} disabled={etat === "chargement"} aria-busy={etat === "chargement" || undefined}>
        {etat === "chargement" ? "Préparation de la voix…" : src ? "Réécouter le script" : "Écouter le script"}
      </Button>
      <audio ref={audio} src={src ?? undefined} controls hidden={!src} className="pres-voix__audio" />
      {etat === "erreur" && (
        <p className="pres-erreur" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}

function Proposition({ p }: { p: NonNullable<R404A["proposition"]> }) {
  return (
    <section className="pres-bloc pres-proposition">
      <header className="pres-proposition__tete">
        <div>
          <span className="pres-petit">Proposition de remplacement</span>
          <h3>{p.client_nom}</h3>
          <p>
            {minusculeInitiale(p.machine)} · {nombre(p.pannes_24_mois)} pannes en 24 mois
          </p>
        </div>
        <Badge variant="outline" size="sm" dot>
          Aperçu, non envoyé
        </Badge>
      </header>
      <dl className="pres-proposition__faits">
        <div>
          <dt>Remplacement</dt>
          <dd>{euros(p.montant_ht)} HT</dd>
        </div>
        {p.visite && (
          <div>
            <dt>Prochaine visite</dt>
            <dd>{p.visite}</dd>
          </div>
        )}
        <div>
          <dt>Deux créneaux en {p.mois_creux}</dt>
          <dd>
            {p.creneaux.map((c) => (
              <span key={c.date} className="pres-creneau">
                {c.libelle}
              </span>
            ))}
          </dd>
        </div>
      </dl>
      <div className="pres-script">
        <span className="pres-petit">Script d'appel</span>
        <p>{p.script}</p>
        <Voix />
      </div>
      {p.preuves.length > 0 && (
        <Accordion defaultValue={-1} className="pres-provenance">
          <AccordionItem title="D'où ça vient">
            <ol className="pres-preuves">
              {p.preuves.map((x, i) => (
                <li key={i}>
                  {x.libelle}
                  <span className="pres-source">
                    {x.fichier.split("/").pop()}
                    {x.ligne ? `, ligne ${nombre(x.ligne)}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </AccordionItem>
        </Accordion>
      )}
    </section>
  );
}

export function OngletR404A() {
  const q = useR404A();
  if (q.isPending)
    return (
      <div className="pres-pile" aria-busy="true">
        <Skeleton shape="block" height={120} />
        <Skeleton shape="block" height={90} />
        <Skeleton shape="block" height={260} />
      </div>
    );
  if (q.isError)
    return (
      <div className="pres-vide" role="alert">
        <p>Le plan R404A n'a pas pu être chargé : {q.error.message}</p>
        <Button variant="ghost" onClick={() => void q.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  const d = q.data;
  return (
    <div className="pres-pile">
      <header className="pres-entete">
        <div>
          <h2>Plan R404A</h2>
          <p>Un marché qui vient tout seul : le parc à remplacer avant l'échéance, planifié selon la capacité des équipes.</p>
        </div>
      </header>
      <Echeance d={d} />
      <Chiffres d={d} />
      <Citation c={d.citation} />
      <div className="pres-r404a__grille">
        <Parc d={d} />
        <Tournees d={d} />
      </div>
      <Plan d={d} />
      {d.proposition ? <Proposition p={d.proposition} /> : <p className="pres-vide">Aucune proposition préparée pour l'instant.</p>}
    </div>
  );
}
