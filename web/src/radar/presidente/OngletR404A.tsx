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
  new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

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
  const texte = [ans ? `${nombre(ans)} year${ans > 1 ? "s" : ""}` : "", reste ? `${nombre(reste)} month${reste > 1 ? "s" : ""}` : ""].filter(Boolean).join(" and ") || `${nombre(jours)} days`;
  return { jours, texte };
}

const libelleMois = (m: string, court = false) =>
  /^\d{4}-\d{2}/.test(m)
    ? new Date(`${m.slice(0, 7)}-15T12:00:00`).toLocaleDateString("en-GB", court ? { month: "short", year: "2-digit" } : { month: "long", year: "numeric" })
    : m;

function Echeance({ d }: { d: R404A }) {
  const reste = useTempsRestant(d.fin_entretien);
  return (
    <section className="pres-r404a__tete">
      <div>
        <Badge variant="outline" size="sm">
          Rule
        </Badge>
        <p className="pres-regle">{d.regle ?? "The server did not return the rule."}</p>
      </div>
      <div className="pres-echeance">
        <span>Servicing ends</span>
        <strong>{dateAvecAnnee(d.fin_entretien)}</strong>
        <span>
          in {reste.texte} · {nombre(reste.jours)} days
        </span>
      </div>
    </section>
  );
}

function Chiffres({ d }: { d: R404A }) {
  const items = [
    { valeur: d.machines_r404a, libelle: "R404A machines" },
    { valeur: d.clients_r404a, libelle: "clients affected" },
    { valeur: d.machines_pannes, libelle: "machines that broke down at least three times in two years" },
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

  if (!zones.length) return <p className="pres-vide">Installed base by postcode is not available.</p>;
  return (
    <section className="pres-bloc">
      <header className="pres-bloc__tete">
        <h3>Where the machines are</h3>
        <p>
          {avecTournees
            ? `Top ${nombre(zones.length)} postcodes by machine count. Outlined: machines at clients already on this week's rounds (${nombre(surTournees)}).`
            : "Top cities by machine count."}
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
                  title={`${z.ville} (${z.code_postal}) : ${nombre(z.machines)} machines${z.sur_tournees ? `, ${nombre(z.sur_tournees)} on this week's rounds` : ""}`}
                >
                  <span className="pres-tuile__cp">{z.code_postal}</span>
                  <strong>{nombre(z.machines)}</strong>
                  <span className="pres-tuile__ville">{z.ville}</span>
                  {z.sur_tournees > 0 && <span className="pres-tuile__tournee">{nombre(z.sur_tournees)} on rounds</span>}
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
        <h3>Already on this week's rounds</h3>
        <p>
          {nombre(t.total)} visits land on an R404A machine: the technician is already on site, so the conversation costs no extra trip.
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
            <h3>Replacement plan</h3>
            <p>
              The month-by-month plan hasn't been computed yet.
              {d.mois_creux?.length ? ` Historically quiet months: ${d.mois_creux.map((m) => m.mois).join(", ")}.` : ""}
            </p>
          </header>
        </>
      ) : (
        <ChartCard className="pres-graphe">
          <ChartHeader>
            <div>
              <ChartTitle>Forecast replacement plan</ChartTitle>
              <ChartFigure>
                {nombre(dernier?.cumul)} <small>machines replaced by {libelleMois(dernier?.mois ?? "")}</small>
              </ChartFigure>
            </div>
          </ChartHeader>
          <BarChart
            labels={libelles}
            values={valeurs}
            color="#8fb8ff"
            name="Machines"
            title="Machines to replace per month"
            format={(v) => `${nombre(v)} machines`}
            axis={(v) => nombre(v)}
          />
          <div className="pres-plan__pied">
            {creux.length > 0 && (
              <p>
                <Badge size="sm" dot className="pres-creux">
                  Quiet months boosted
                </Badge>{" "}
                {creux.map((c) => libelleMois(c.mois)).join(", ")}
              </p>
            )}
            {d.capacite_mensuelle != null && <p>Team capacity: {nombre(d.capacite_mensuelle)} replacements per month.</p>}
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
      if (r.status === 503) throw new Error("Voice playback is unavailable right now. The script is still readable above.");
      if (!r.ok) throw new Error(`Couldn't prepare the voice (error ${r.status}). The script is still readable above.`);
      setSrc(URL.createObjectURL(await r.blob()));
      setEtat("");
    } catch (e) {
      setMessage(e instanceof Error && e.message ? e.message : "The voice didn't respond. The script is still readable above.");
      setEtat("erreur");
    }
  };
  return (
    <div className="pres-voix">
      <Button variant="soft" size="sm" onClick={ecouter} disabled={etat === "chargement"} aria-busy={etat === "chargement" || undefined}>
        {etat === "chargement" ? "Preparing voice…" : src ? "Replay script" : "Listen to script"}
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
          <span className="pres-petit">Replacement proposal</span>
          <h3>{p.client_nom}</h3>
          <p>
            {minusculeInitiale(p.machine)} · {nombre(p.pannes_24_mois)} breakdowns in 24 months
          </p>
        </div>
        <Badge variant="outline" size="sm" dot>
          Preview, not sent
        </Badge>
      </header>
      <dl className="pres-proposition__faits">
        <div>
          <dt>Replacement</dt>
          <dd>{euros(p.montant_ht)} excl. VAT</dd>
        </div>
        {p.visite && (
          <div>
            <dt>Next visit</dt>
            <dd>{p.visite}</dd>
          </div>
        )}
        <div>
          <dt>Two slots in {p.mois_creux}</dt>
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
        <span className="pres-petit">Call script</span>
        <p>{p.script}</p>
        <Voix />
      </div>
      {p.preuves.length > 0 && (
        <Accordion defaultValue={-1} className="pres-provenance">
          <AccordionItem title="Where this comes from">
            <ol className="pres-preuves">
              {p.preuves.map((x, i) => (
                <li key={i}>
                  {x.libelle}
                  <span className="pres-source">
                    {x.fichier.split("/").pop()}
                    {x.ligne ? `, line ${nombre(x.ligne)}` : ""}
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
        <p>Couldn't load the R404A plan: {q.error.message}</p>
        <Button variant="ghost" onClick={() => void q.refetch()}>
          Try again
        </Button>
      </div>
    );
  const d = q.data;
  return (
    <div className="pres-pile">
      <header className="pres-entete">
        <div>
          <h2>R404A plan</h2>
          <p>A market that comes to us: machines to replace before the deadline, scheduled around team capacity.</p>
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
      {d.proposition ? <Proposition p={d.proposition} /> : <p className="pres-vide">No proposal prepared yet.</p>}
    </div>
  );
}
