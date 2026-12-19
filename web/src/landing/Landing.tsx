import { useRef, useState, type ReactNode } from "react";
import { MotionConfig, motion, useScroll, useTransform } from "motion/react";
import { Accordion, AccordionItem } from "@/components/fabricui/accordion";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { BarChart } from "@/components/fabricui/chart";
import { CommandMenu, type CommandGroup } from "@/components/fabricui/command";
import { Drape } from "@/components/fabricui/drape";
import { Gradient, GRADIENT_COLORS } from "@/components/fabricui/gradient";
import { Ripple } from "@/components/fabricui/ripple";
import { Skeleton } from "@/components/fabricui/skeleton";
import { Tabs } from "@/components/fabricui/tabs";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import type { ModuleEtat } from "../api/modeles";
import { demarrerDemo, quitterDemo } from "../demo/etat";
import type { Echelle } from "../demo/api";
import {
  ATTENTE,
  OFFRE,
  dara,
  dateLongue,
  decimal,
  euros,
  eurosCourts,
  indicateur,
  nombre,
  pourcent,
  useDevis,
  useEchelles,
  useMarches,
  useMeta,
  useModules,
  useR404A,
  useResume,
} from "./donnees";
import { Apparait, Compteur, FondNav, Lecture, TitreMots } from "./mouvement";

/* ---------- la démo ---------- */

/** Le bouton « Démo » : un seul état pour tous les boutons de la page. */
function useDemarrage() {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const lancer = async () => {
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      await demarrerDemo(); // mène à /radar en cas de succès
    } catch (e) {
      const brut = e instanceof Error ? e.message : "";
      const lisible =
        e instanceof TypeError || !brut
          ? "The demo server can't be reached. Check your connection and try again."
          : /not found|method not allowed/i.test(brut)
            ? "The demo isn't available on the server yet. Try again in a moment."
            : brut;
      setErreur(lisible);
      setEnCours(false);
    }
  };
  return { enCours, erreur, lancer };
}
type Demarrage = ReturnType<typeof useDemarrage>;

function BoutonDemo({ demo, taille = "lg" }: { demo: Demarrage; taille?: "md" | "lg" }) {
  return (
    <Button variant="primary" size={taille} className="l-bouton" onClick={demo.lancer} disabled={demo.enCours} aria-busy={demo.enCours}>
      {demo.enCours ? (
        <>
          <Ripple state="thinking" size={16} label="" /> Preparing the demo…
        </>
      ) : (
        "Demo"
      )}
    </Button>
  );
}

function BoutonTester({ taille = "lg" }: { taille?: "md" | "lg" }) {
  return (
    <Button variant="soft" size={taille} className="l-bouton" onClick={() => quitterDemo("/radar")}>
      Try the product
    </Button>
  );
}

function Appels({ demo }: { demo: Demarrage }) {
  return (
    <div className="l-appels">
      <div className="l-rang">
        <BoutonDemo demo={demo} />
        <BoutonTester />
      </div>
      <p className="l-erreur" role="alert" aria-live="assertive">
        {demo.erreur}
      </p>
    </div>
  );
}

/* ---------- petites briques ---------- */

function Logo() {
  return (
    <a href="#haut" className="l-logo" aria-label="Dara, back to top">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="0.5" y="0.5" width="15" height="15" rx="4.5" fill="#fafafa" />
        <circle cx="8" cy="8" r="3.4" fill="#0a0a0a" />
        <circle cx="9.3" cy="6.7" r="1" fill="#fafafa" />
      </svg>
      Dara
    </a>
  );
}

function Section({ id, sur, titre, intro, children }: { id: string; sur: string; titre: string[]; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="l-section">
      <div className="l-cadre l-entete">
        <p className="l-sur">{sur}</p>
        <TitreMots lignes={titre} />
        {intro && <p className="l-intro">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function Erreur({ quoi }: { quoi: string }) {
  return <p className="l-erreur l-erreur--bloc">{quoi} couldn't be loaded. Reload the page.</p>;
}

function Chiffre({ valeur, libelle, tip }: { valeur: ReactNode; libelle: ReactNode; tip?: string }) {
  return (
    <div className="l-stat" data-tip={tip}>
      <strong>{valeur}</strong>
      <span>{libelle}</span>
    </div>
  );
}

/* ---------- le problème : croyances contre données ---------- */

type Ligne = { v: (m: ModuleEtat[]) => string; l: string };
/** Pour chaque module : quels indicateurs de l'API répondent à la phrase de l'entretien. */
const ECARTS: { module: string; lignes: Ligne[] }[] = [
  {
    module: "m3",
    lignes: [
      { v: (m) => nombre(indicateur(m, "m3", "encore_facturables")), l: "jobs completed and still to invoice" },
      { v: (m) => euros(indicateur(m, "m3", "montant_encore_facturable")), l: "to invoice within six weeks" },
      { v: (m) => euros(indicateur(m, "m3", "montant_perdu_lyon")), l: "already lost in Lyon, deadline missed" },
    ],
  },
  {
    module: "m7",
    lignes: [
      { v: (m) => `${decimal(indicateur(m, "m7", "dso"))} days`, l: "actual time to get paid" },
      { v: (m) => nombre(indicateur(m, "m7", "jamais_relancees")), l: "overdue invoices never chased" },
      { v: (m) => euros(indicateur(m, "m7", "montant_jamais_relancees")), l: "sitting in those invoices" },
    ],
  },
  {
    module: "m1",
    lignes: [
      { v: (m) => pourcent(indicateur(m, "m1", "part_devis_rapides")), l: "of quotes go out within two days" },
      { v: (m) => `${decimal(indicateur(m, "m1", "delai_median_envoi"))} days`, l: "median time to send" },
    ],
  },
  {
    module: "m2",
    lignes: [
      { v: (m) => nombre(indicateur(m, "m2", "machines_r404a")), l: "R404A machines" },
      { v: (m) => nombre(indicateur(m, "m2", "clients_r404a")), l: "customers affected" },
    ],
  },
];

function Probleme({ modules, erreur }: { modules?: ModuleEtat[]; erreur: boolean }) {
  if (erreur) return <Erreur quoi="Module figures" />;
  return (
    <div className="l-cadre l-ecarts">
      {ECARTS.map((e, i) => {
        const m = modules?.find((x) => x.manifeste.id === e.module);
        const entretien = m?.manifeste.entretien;
        if (modules && !m) return null;
        return (
          <Apparait key={e.module} delai={i * 0.05} className="l-ecart">
            <div className="l-ecart__croit">
              <p className="l-etiquette">What we were told</p>
              {entretien ? (
                <>
                  <blockquote>“{entretien.citation}”</blockquote>
                  <p className="l-qui">{entretien.qui}</p>
                </>
              ) : (
                <>
                  <Skeleton width="90%" />
                  <Skeleton width="60%" />
                </>
              )}
            </div>
            <div className="l-ecart__dit">
              <p className="l-etiquette">What the data says</p>
              <ul>
                {e.lignes.map((l) => (
                  <li key={l.l}>
                    <b>{modules ? l.v(modules) : <Skeleton width={90} />}</b>
                    <span>{l.l}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Apparait>
        );
      })}
    </div>
  );
}

/* ---------- les trois vues ---------- */

function Vues({ devis, marches }: { devis: ReturnType<typeof useDevis>; marches: ReturnType<typeof useMarches> }) {
  const d = devis.data?.dossier;
  const items = [
    {
      value: "technicien",
      label: "Technician",
      content: (
        <div className="l-vue">
          <div className="l-vue__texte">
            <Badge size="sm">Phone</Badge>
            <h3>His day, one card per job.</h3>
            <p>
              He dictates his report, snaps the machine's nameplate and taps “Done, send the quote”. Nothing to retype, no
              scraps of paper.
            </p>
          </div>
          <div className="l-telephone" aria-label="Technician view preview">
            <p className="l-telephone__heure">{d ? `${dateLongue(d.date)} · ${d.creneau.replace("-", " – ")}` : <Skeleton width={140} />}</p>
            <div className="l-telephone__carte">
              <b>{d?.client_nom ?? <Skeleton width={160} />}</b>
              <span>{d ? `${d.machine}${d.fluide ? ` · ${d.fluide}` : ""}` : <Skeleton width={120} />}</span>
            </div>
            <div className="l-telephone__micro">
              <Ripple state="listening" size={56} label="" />
              <span>Dictating the report</span>
            </div>
            <span className="l-telephone__geste">Done, send the quote</span>
          </div>
        </div>
      ),
    },
    {
      value: "assistante",
      label: "Office assistant",
      content: (
        <div className="l-vue">
          <div className="l-vue__texte">
            <Badge size="sm">Desktop</Badge>
            <h3>One conversation, with Dara.</h3>
            <p>
              Dara brings her what matters to her: the quote the technician just requested, ready, with its evidence. She reviews
              and approves it without leaving the conversation.
            </p>
          </div>
          <div className="l-conversation" aria-label="Assistant view preview">
            <div className="l-bulle">
              <span className="l-bulle__qui">
                <Drape state="speaking" size={22} label="" /> Dara
              </span>
              <p>
                {d ? (
                  <>
                    {d.technicien_nom} just finished at {d.client_nom}. The replacement quote for the {d.machine.toLowerCase()} is ready.
                  </>
                ) : (
                  <Skeleton width="80%" />
                )}
              </p>
              <span className="l-bulle__actions">
                <span>Where it comes from</span>
                <span className="est-fort">Approve and send</span>
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      value: "presidente",
      label: "CEO",
      content: (
        <div className="l-vue">
          <div className="l-vue__texte">
            <Badge size="sm">Desktop</Badge>
            <h3>Insights up top, one tab per topic.</h3>
            <p>
              Opening an insight adds a tab: the status of every quote, the R404A replacement plan month by month. The technician's
              action and the assistant's approval show up live.
            </p>
          </div>
          <div className="l-insights" aria-label="CEO view preview">
            {(marches.data?.marches ?? [null, null]).map((m, i) => (
              <div key={m?.module ?? i} className="l-insight">
                <span>{m ? m.libelle : <Skeleton width={150} />}</span>
                <b>{m ? eurosCourts(m.resultat_attendu) : <Skeleton width={70} />}</b>
                <small>{m ? `${nombre(m.actions)} actions ready` : ATTENTE}</small>
              </div>
            ))}
          </div>
        </div>
      ),
    },
  ];
  return (
    <div className="l-cadre l-vues">
      <Tabs label="The three views" items={items} />
      <p className="l-note">All three views read the same log: one person's action becomes another's information, with no reload.</p>
    </div>
  );
}

/* ---------- les deux marchés ---------- */

function Marches({
  devis,
  r404a,
  marches,
  echelles,
}: {
  devis: ReturnType<typeof useDevis>;
  r404a: ReturnType<typeof useR404A>;
  marches: ReturnType<typeof useMarches>;
  echelles: ReturnType<typeof useEchelles>;
}) {
  const mes = devis.data?.mesures;
  const r = r404a.data;
  const m1 = marches.data?.marches.find((m) => m.module === "m1");
  const m2 = marches.data?.marches.find((m) => m.module === "m2");
  const reglement = echelles.data?.reglement;
  return (
    <div className="l-cadre l-marches">
      <Apparait className="l-marche">
        <p className="l-etiquette">Market 1</p>
        <h3>Quotes that go out too late</h3>
        {devis.data?.citation && <blockquote>“{devis.data.citation.citation}”</blockquote>}
        {devis.erreur ? (
          <Erreur quoi="Quote metrics" />
        ) : (
          <>
            <div className="l-graphe">
              {mes?.signature_rapide_pct != null && mes.signature_lente_pct != null ? (
                <BarChart
                  labels={["Sent within 2 days", "Sent later"]}
                  values={[mes.signature_rapide_pct, mes.signature_lente_pct]}
                  name="Signed quotes"
                  format={(v) => pourcent(v)}
                  axis={(v) => `${nombre(v)}%`}
                  color="#4a9bff"
                  title="Share of quotes signed, by time to send"
                />
              ) : (
                <Skeleton shape="block" height={220} />
              )}
            </div>
            <div className="l-stats">
              <Chiffre valeur={pourcent(mes?.part_devis_rapides_pct)} libelle="go out within two days" />
              <Chiffre valeur={`${decimal(mes?.delai_median_envoi_jours)} days`} libelle="median time to send" />
              <Chiffre
                valeur={eurosCourts(m1?.resultat_attendu)}
                libelle={`expected margin on ${nombre(m1?.actions)} quotes`}
                tip={dara(marches.data?.definition)}
              />
            </div>
            <p className="l-note">Dara turns the end of a job into a quote ready to approve the same day.</p>
          </>
        )}
      </Apparait>

      <Apparait className="l-marche" delai={0.08}>
        <p className="l-etiquette">Market 2</p>
        <h3>R404A: a market that comes to you</h3>
        <blockquote>“We don't have to chase this market. A law is bringing it to us.”</blockquote>
        {r404a.erreur ? (
          <Erreur quoi="R404A figures" />
        ) : (
          <>
            <div className="l-echeance">
              <span>No more refills after</span>
              <b>{r ? dateLongue(r.fin_entretien) : <Skeleton width={160} />}</b>
              {reglement && (
                <a href={reglement.url} target="_blank" rel="noreferrer">
                  {reglement.libelle} ↗
                </a>
              )}
            </div>
            <div className="l-stats l-stats--quatre">
              <Chiffre valeur={nombre(r?.machines_r404a)} libelle="R404A machines" />
              <Chiffre valeur={nombre(r?.clients_r404a)} libelle="customers affected" />
              <Chiffre valeur={nombre(r?.machines_pannes)} libelle="already 3+ breakdowns in 24 months" />
              <Chiffre valeur={nombre(r?.tournees.total)} libelle="on this week's routes" />
            </div>
            <div className="l-stats">
              <Chiffre valeur={eurosCourts(m2?.resultat_attendu)} libelle={`expected margin on ${nombre(m2?.actions)} replacements`} tip={dara(marches.data?.definition)} />
            </div>
            <p className="l-note">Dara maps the installed base, spots machines already on technicians' routes and prepares, for each customer, the proposal, two time slots and the call script.</p>
          </>
        )}
      </Apparait>
    </div>
  );
}

/* ---------- l'offre ---------- */

function Offre({ marches, modules, demo }: { marches: ReturnType<typeof useMarches>; modules?: ModuleEtat[]; demo: Demarrage }) {
  const annuel = OFFRE.prixMensuel * 12;
  // Le multiple se calcule sur les seuls devis (M1) : le R404A s'étale jusqu'à l'échéance, il n'est pas annuel.
  const devis = marches.data?.marches.find((m) => m.module === "m1")?.resultat_attendu;
  const oubliees = indicateur(modules, "m3", "montant_encore_facturable");
  const multiple = devis != null ? devis / annuel : undefined;
  const moisCouverts = oubliees != null ? oubliees / OFFRE.prixMensuel : undefined;
  const foisGarantie = oubliees != null ? oubliees / OFFRE.garantieMontant : undefined;
  return (
    <div className="l-cadre l-offre">
      <Apparait className="l-offre__prix">
        <p className="l-etiquette">Subscription</p>
        <p className="l-prix">
          {euros(OFFRE.prixMensuel)} <span>per month</span>
        </p>
        <ul className="l-coches">
          <li>No commitment, cancel any month</li>
          <li>{euros(annuel)} a year: within the CEO's own signing authority</li>
          <li>Both branches, all three views, every module</li>
        </ul>
        <div className="l-garantie">
          <Badge variant="success" dot>
            Guarantee
          </Badge>
          <p>
            If Dara hasn't surfaced at least {euros(OFFRE.garantieMontant)} of forgotten invoices within the first {OFFRE.garantieJours} days,
            the month is free.
          </p>
        </div>
        <Appels demo={demo} />
      </Apparait>
      <Apparait className="l-offre__retour" delai={0.08}>
        <p className="l-etiquette">Return, computed on Brévane's data</p>
        <div className="l-retour">
          <strong>{multiple != null ? `× ${decimal(multiple)}` : ATTENTE}</strong>
          <span>
            the annual price, from on-time quotes alone: {eurosCourts(devis)} expected margin for a {euros(annuel)} subscription. R404A comes on
            top.
          </span>
        </div>
        <div className="l-retour">
          <strong>{moisCouverts != null ? `${nombre(Math.floor(moisCouverts))} months` : ATTENTE}</strong>
          <span>of subscription covered by the forgotten invoices already found ({euros(oubliees)}).</span>
        </div>
        <div className="l-retour">
          <strong>{foisGarantie != null ? `× ${decimal(foisGarantie)}` : ATTENTE}</strong>
          <span>the guarantee threshold: these forgotten invoices are already in the exports.</span>
        </div>
      </Apparait>
    </div>
  );
}

/* ---------- au-delà de Brévane ---------- */

function Echelon({ e, compte }: { e?: Echelle; compte: string }) {
  return (
    <Apparait className="l-echelon">
      <p className="l-etiquette">{e?.libelle ?? <Skeleton width={120} />}</p>
      <strong>{e ? eurosCourts(e.valeur) : <Skeleton width={110} height={36} />}</strong>
      <span>{e ? `between ${eurosCourts(e.bas)} and ${eurosCourts(e.haut)}` : ATTENTE}</span>
      <span>{compte}</span>
      {e?.source.url ? (
        <a href={e.source.url} target="_blank" rel="noreferrer">
          {e.source.source ?? e.source.libelle}
          {e.source.annee_donnee ? ` (${e.source.annee_donnee})` : ""} ↗
        </a>
      ) : (
        <small>{e?.source.libelle}</small>
      )}
    </Apparait>
  );
}

function AuDela({ echelles }: { echelles: ReturnType<typeof useEchelles> }) {
  if (echelles.erreur) return <Erreur quoi="Estimates" />;
  const d = echelles.data;
  return (
    <div className="l-cadre">
      <div className="l-echelons">
        <Echelon e={d?.breve} compte={d ? `${nombre(d.breve.machines)} machines across ${nombre(d.breve.clients)} customers` : ATTENTE} />
        <Echelon e={d?.france} compte={d ? `${nombre(d.france.etablissements)} comparable sites` : ATTENTE} />
        <Echelon e={d?.europe} compte={d ? `${nombre(d.europe.etablissements)} food-service businesses` : ATTENTE} />
      </div>
      <div className="l-methode">
        <Accordion defaultValue={-1}>
          <AccordionItem title="Where do these estimates come from?">
            <p>{d ? `${d.nature.charAt(0).toUpperCase()}${d.nature.slice(1)}. ${d.methode}` : ATTENTE}</p>
          </AccordionItem>
          <AccordionItem title="And beyond refrigeration?">
            <p>
              A module is a folder: moving to another maintenance trade means writing new rules, not a new product. Companies under court
              protection must prove a turnaround without hiring, like Brévane: the court-appointed administrator becomes the referral
              channel.
            </p>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

const ICONES = {
  fleche: '<path d="M7 17L17 7"/><path d="M8 7H17V16"/>',
  diese: '<path d="M5 9H20"/><path d="M4 15H19"/><path d="M10 4L8 20"/><path d="M16 4L14 20"/>',
};
const COMMANDES: CommandGroup[] = [
  {
    name: "Dara",
    items: [
      { id: "demo", label: "Start the demo", icon: "fleche", words: "demo scenario walkthrough" },
      { id: "tester", label: "Try the product", icon: "fleche", words: "app explore free" },
      { id: "architecture", label: "Architecture", icon: "fleche", href: "/architecture", words: "diagram technical stack" },
    ],
  },
  {
    name: "On this page",
    items: [
      { id: "probleme", label: "The problem", icon: "diese", href: "#probleme", words: "gap beliefs data" },
      { id: "vues", label: "The three views", icon: "diese", href: "#vues", words: "technician assistant ceo" },
      { id: "marches", label: "The two markets", icon: "diese", href: "#marches", words: "quotes r404a" },
      { id: "offre", label: "Pricing", icon: "diese", href: "#offre", words: "price guarantee offer" },
      { id: "au-dela", label: "Beyond Brévane", icon: "diese", href: "#au-dela", words: "france europe scale" },
    ],
  },
];

export default function Landing() {
  const meta = useMeta();
  const modules = useModules();
  const marches = useMarches();
  const resume = useResume();
  const devis = useDevis();
  const r404a = useR404A();
  const echelles = useEchelles();
  const demo = useDemarrage();

  const hero = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const heroOpacite = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const citation = resume.data?.m3.citation ?? modules.data?.find((m) => m.manifeste.id === "m3")?.manifeste.entretien ?? null;
  const actionsMarches = marches.data?.marches.reduce((s, m) => s + m.actions, 0);

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider className="l-page" id="haut" delay={150}>
        <div className="l-annonce">
          <span className="l-annonce__motif" aria-hidden="true" />
          <span>{meta.data ? `Brévane data as of ${dateLongue(meta.data.date_reference)}` : "Dara for Brévane Froid & Cuisine"}</span>
          <span className="l-annonce__motif" aria-hidden="true" />
        </div>

        <header className="l-nav">
          <FondNav />
          <div className="l-cadre l-nav__interieur">
            <Logo />
            <nav className="l-nav__liens" aria-label="Sections">
              <a href="#probleme">The problem</a>
              <a href="#vues">Three views</a>
              <a href="#marches">Two markets</a>
              <a href="#offre">Pricing</a>
              <a href="#au-dela">Beyond</a>
            </nav>
            <div className="l-nav__droite">
              <CommandMenu
                groups={COMMANDES}
                icons={ICONES}
                triggerLabel="Search"
                placeholder="Go to…"
                onRun={(c) => {
                  if (c.id === "demo") void demo.lancer();
                  else if (c.id === "tester") quitterDemo("/radar");
                  else if (c.href) window.location.href = c.href;
                }}
              />
              <BoutonDemo demo={demo} taille="md" />
            </div>
          </div>
          <Lecture />
        </header>

        <main>
          <div ref={hero}>
            <Gradient variant="silk" colors={GRADIENT_COLORS.blue} dither={0} speed={0.7} className="l-hero">
              <motion.div className="l-hero__contenu" style={{ y: heroY, opacity: heroOpacite }}>
                <Apparait>
                  <span className="l-badge">
                    <Ripple state="searching" size={18} label="" />
                    <span>Brévane Froid & Cuisine · Paris and Lyon</span>
                  </span>
                </Apparait>
                <Apparait delai={0.05} className="l-hero__citation">
                  {citation ? (
                    <blockquote>
                      “{citation.citation}”<cite>{citation.qui}</cite>
                    </blockquote>
                  ) : resume.erreur ? null : (
                    <div className="l-hero__attente">
                      <Skeleton width="80%" />
                      <Skeleton width="50%" />
                    </div>
                  )}
                </Apparait>
                <TitreMots niveau="h1" lignes={["Its data says", "otherwise."]} delai={0.15} />
                <Apparait delai={0.5}>
                  <p className="l-hero__sous">Dara has read the whole company: it prepares everyone's day and spots what nobody had noticed.</p>
                </Apparait>
                <Apparait delai={0.6} className="l-hero__chiffre">
                  <strong data-tip={dara(marches.data?.definition) || undefined}>
                    {marches.erreur ? ATTENTE : <Compteur valeur={marches.data?.total} format={euros} />}
                  </strong>
                  <span>
                    expected margin on the {nombre(actionsMarches)} quotes Dara has already prepared: late quotes and R404A replacements.
                  </span>
                </Apparait>
                <Apparait delai={0.7}>
                  <Appels demo={demo} />
                </Apparait>
              </motion.div>
            </Gradient>
          </div>

          <Section
            id="probleme"
            sur="The problem"
            titre={["What the team believes,", "what the data says."]}
            intro="Brévane isn't short of customers. It loses money because nobody has time to follow up. In interviews, everyone feels it; in the exports, you can measure it."
          >
            <Probleme modules={modules.data} erreur={modules.erreur} />
          </Section>

          <Section
            id="vues"
            sur="The product"
            titre={["Three views,", "one colleague who has read everything."]}
            intro="Not another dashboard: a conversational assistant. The modules work in the background; everyone sees what matters to them."
          >
            <Vues devis={devis} marches={marches} />
          </Section>

          <Section id="marches" sur="Two markets" titre={["What nobody", "had put a number on."]}>
            <Marches devis={devis} r404a={r404a} marches={marches} echelles={echelles} />
          </Section>

          <Section id="offre" sur="Pricing" titre={["Paid for by the invoices", "you forgot to send."]}>
            <Offre marches={marches} modules={modules.data} demo={demo} />
          </Section>

          <Section
            id="au-dela"
            sur="Beyond Brévane"
            titre={["The same deadline,", "all across Europe."]}
            intro="The replacement value of the R404A installed base, from Brévane to the whole EU. An estimate, with its sources."
          >
            <AuDela echelles={echelles} />
          </Section>

          <Section id="questions" sur="Questions" titre={["Code calculates,", "AI writes."]}>
            <div className="l-cadre l-faq">
              <Accordion defaultValue={-1}>
                {[
                  {
                    q: "Where do the numbers come from?",
                    r: "From the raw exports of both branches, read by Dara on every run. Every euro links back to its data: source file, rows and rule applied, all visible under “Where it comes from”.",
                  },
                  {
                    q: "What exactly does the AI do?",
                    r: "It drafts documents from facts computed by code, and a checker verifies every number before it is shown. Prices and rules are applied by code, never by the model.",
                  },
                  {
                    q: "Does anything get sent automatically?",
                    r: "No. Every quote, invoice or reminder waits for a person to approve it. In the demo, nothing is sent to anyone in the data.",
                  },
                  {
                    q: "Do we need to change tools?",
                    r: "No. Dara reads the exports as they are, from Paris and Lyon alike, and replaces nothing.",
                  },
                ].map((f) => (
                  <AccordionItem key={f.q} title={f.q}>
                    <p>{f.r}</p>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </Section>

          <section className="l-section l-final">
            <div className="l-cadre l-final__interieur">
              <Drape state="idle" size={72} label="" />
              <p className="l-final__phrase">
                We didn't build another dashboard. We gave everyone at Brévane a colleague who has already read everything.
              </p>
              <Appels demo={demo} />
            </div>
          </section>
        </main>

        <footer className="l-pied">
          <div className="l-cadre l-pied__haut">
            <Logo />
            <nav className="l-pied__liens" aria-label="Footer">
              <a href="#probleme">The problem</a>
              <a href="#vues">Three views</a>
              <a href="#marches">Two markets</a>
              <a href="#offre">Pricing</a>
              <a href="/architecture">Architecture</a>
            </nav>
          </div>
          <div className="l-cadre l-pied__bas">
            <span>Team DARA · Kaoly Hackathon 2026</span>
            <span>Brévane Froid & Cuisine is a fictional company; its data comes from the hackathon.</span>
          </div>
        </footer>
      </TooltipProvider>
    </MotionConfig>
  );
}
