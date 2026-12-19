import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig, useInView, useScroll, useTransform } from "motion/react";
import { Accordion, AccordionItem } from "@/components/fabricui/accordion";
import { Avatar } from "@/components/fabricui/avatar";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { CardStack, type CardStackHandle } from "@/components/fabricui/card-stack";
import { BarChart } from "@/components/fabricui/chart";
import { CommandMenu, type CommandGroup } from "@/components/fabricui/command";
import { Drape } from "@/components/fabricui/drape";
import { Folder, type FolderHandle } from "@/components/fabricui/folder";
import { Gradient, GRADIENT_COLORS } from "@/components/fabricui/gradient";
import { Marble } from "@/components/fabricui/marble";
import { Progress } from "@/components/fabricui/progress";
import { Ripple } from "@/components/fabricui/ripple";
import { Segmented, Tabs } from "@/components/fabricui/tabs";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import type { ActionResume } from "../api/modeles";
import {
  ATTENTE,
  dateLongue,
  euros,
  eurosCourts,
  nombre,
  useActions,
  useExecutions,
  useMeta,
  useModules,
  type Total,
} from "./donnees";
import { Aimant, Apparait, Compteur, Defile, FondNav, Incline, Lecture, TitreMots } from "./mouvement";
import { Arbre, Balayage, ChampDePoints, Fenetre, Orbite, Pile } from "./visuels";

/** The woven ID card brings three.js with it: loaded only when the end of the page comes near. */
const IdCard = lazy(() => import("@/components/fabricui/id-card").then((m) => ({ default: m.IdCard })));

/** The app itself. The landing's main button always leads there. */
const APP = "/";

/** English names for the seven Radar modules (docs/RADAR.md). Only the modules the API returns are shown as live. */
const MODULES_EN: Record<string, { nom: string; phrase: string }> = {
  m1: { nom: "Quotes", phrase: "Every quote leaves the same day, and none goes unanswered." },
  m2: { nom: "R404A", phrase: "Machines the law will condemn, ranked by urgency." },
  m3: { nom: "Bill everything", phrase: "Nothing that is done gets lost: every billable job is invoiced." },
  m4: { nom: "Leak checks", phrase: "Mandatory leak checks, due and proposed." },
  m5: { nom: "Contracts", phrase: "Renewals sent, lost customers won back." },
  m6: { nom: "Warranties", phrase: "Parts still under warranty, with the claim ready." },
  m7: { nom: "Collections", phrase: "Overdue invoices chased in order of value." },
};
const CODES = ["m1", "m2", "m3", "m4", "m5", "m6", "m7"];

const STATUTS: { cle: string; libelle: string }[] = [
  { cle: "a_valider", libelle: "To approve" },
  { cle: "validee", libelle: "Approved" },
  { cle: "deposee", libelle: "Sent" },
  { cle: "encaissee", libelle: "Collected" },
];

const SOURCES: { objet: string; nom: string }[] = [
  { objet: "interventions", nom: "Jobs" },
  { objet: "factures", nom: "Invoices" },
  { objet: "devis", nom: "Quotes" },
  { objet: "appels", nom: "Calls" },
  { objet: "courriels", nom: "Emails" },
];

const COMMANDES: CommandGroup[] = [
  {
    name: "Radar",
    items: [
      { id: "file", label: "Open the action queue", icon: "fleche", href: APP, words: "app actions approve" },
      { id: "envois", label: "Outbox", icon: "fleche", href: "/boite-envoi", words: "sent documents" },
      { id: "terrain", label: "Technician view", icon: "fleche", href: "/terrain", words: "field mobile" },
    ],
  },
  {
    name: "On this page",
    items: [
      { id: "modules", label: "What Radar catches", icon: "diese", href: "#modules", words: "modules agents" },
      { id: "methode", label: "A 3-step process", icon: "diese", href: "#methode", words: "how it works" },
      { id: "resultats", label: "Results", icon: "diese", href: "#resultats", words: "money chart" },
      { id: "actions", label: "Today's top actions", icon: "diese", href: "#actions", words: "cards" },
      { id: "faq", label: "Questions", icon: "diese", href: "#faq", words: "faq help" },
    ],
  },
];
const ICONES = {
  fleche: '<path d="M7 17L17 7"/><path d="M8 7H17V16"/>',
  diese: '<path d="M5 9H20"/><path d="M4 15H19"/><path d="M10 4L8 20"/><path d="M16 4L14 20"/>',
};

/** Word for word from the 15 interviews (data/context-en/entretiens). */
const CITATIONS = [
  "I'm sure we bill everything we do. The technicians have work orders, the work orders go to billing.",
  "The work orders, sometimes I forget them in the truck. I bring them back the following Friday.",
  "I follow up on the large amounts first. The small invoices, I never get to them.",
  "Our quotes go out in 48 hours. Well, that used to be the case.",
  "I don't know which customers have three breakdowns a year without a contract. Those are my best prospects and I don't see them.",
  "The warranty? If I remember to check the box. On paper there wasn't even a box.",
];

/* ---------- small building blocks ---------- */

function Bouton({ href, children, variante = "clair", fleche }: { href: string; children: string; variante?: "clair" | "sombre"; fleche?: boolean }) {
  return (
    <Aimant className={fleche ? "l-aimant--large" : ""}>
      <a href={href} className={`fui-btn fui-btn--lg l-bouton ${variante === "clair" ? "fui-btn--primary" : "fui-btn--soft"}`}>
        <span className="l-roule" data-texte={children}>
          <span>{children}</span>
        </span>
        {fleche && <span className="l-bouton__fleche">→</span>}
      </a>
    </Aimant>
  );
}

function Bande() {
  return (
    <div className="l-bande" aria-hidden="true">
      <i className="l-croix l-croix--hg" />
      <i className="l-croix l-croix--hd" />
      <i className="l-croix l-croix--bg" />
      <i className="l-croix l-croix--bd" />
    </div>
  );
}

function Section({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`l-section ${className}`}>
      {children}
    </section>
  );
}

function TitreSection({ children }: { children: string }) {
  return (
    <div className="l-titre-section">
      <TitreMots lignes={[children]} />
    </div>
  );
}

function Legende({ fort, children }: { fort: string; children: ReactNode }) {
  return (
    <p className="l-legende">
      <strong>{fort}</strong> <span>{children}</span>
    </p>
  );
}

function Logo() {
  return (
    <a href="#haut" className="l-logo" aria-label="Radar, back to top">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="0.5" y="0.5" width="15" height="15" rx="3.5" fill="#fafafa" />
        <circle cx="8" cy="8" r="4.2" fill="none" stroke="#0a0a0a" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="1.4" fill="#0a0a0a" />
      </svg>
      Radar
    </a>
  );
}

/** Three real actions as a menu; the highlight glides to the one under the pointer. */
function MenuActions({ actions }: { actions: ActionResume[] }) {
  const [choisi, setChoisi] = useState(0);
  return (
    <ul className="l-menu">
      {(actions.length ? actions.slice(0, 3) : [null, null, null]).map((a, i) => (
        <li key={a?.id ?? i} className={i === choisi ? "est-choisi" : ""} onPointerEnter={() => setChoisi(i)}>
          {i === choisi && <motion.i layoutId="l-menu-fond" className="l-menu__fond" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
          <span className="l-menu__icone">{i === choisi ? "↗" : "✓"}</span>
          <span className="l-menu__nom">{a ? a.client_nom : ATTENTE}</span>
          <span className="l-menu__tag">{a ? euros(a.montant) : ATTENTE}</span>
        </li>
      ))}
    </ul>
  );
}

/** A fabric folder holding the top three actions; it opens by itself when it comes into view. */
function Dossier({ actions }: { actions: ActionResume[] }) {
  const zone = useRef<HTMLDivElement>(null);
  const dossier = useRef<FolderHandle>(null);
  const visible = useInView(zone, { amount: 0.8 });
  const papiers = actions.slice(0, 3);
  useEffect(() => {
    if (!visible || !papiers.length) return;
    const t = window.setTimeout(() => dossier.current?.open(), 500);
    return () => window.clearTimeout(t);
  }, [visible, papiers.length]);
  return (
    <div ref={zone} className="l-dossier">
      <Folder key={papiers.length} ref={dossier} label="Drafted documents">
        {papiers.map((a) => (
          <div key={a.id} className="l-papier">
            <b>{a.id.split(":")[1] ?? a.id}</b>
            <span>{a.client_nom}</span>
            <strong>{euros(a.montant)}</strong>
          </div>
        ))}
      </Folder>
    </div>
  );
}

/** The top actions as a deck of cloth cards to throw, with the one on top described beside it. */
function Paquet({ actions }: { actions: ActionResume[] }) {
  const paquet = useRef<CardStackHandle>(null);
  const [rang, setRang] = useState(0);
  const a = actions[rang];
  return (
    <div className="l-cadre l-paquet">
      <div className="l-paquet__texte">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={rang}
            initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
            transition={{ duration: 0.25 }}
          >
            <Badge dot variant="danger">
              Due {dateLongue(a?.echeance)}
            </Badge>
            <p className="l-paquet__montant">{euros(a?.montant)}</p>
            <p className="l-paquet__nom">{a?.client_nom ?? ATTENTE}</p>
          </motion.div>
        </AnimatePresence>
        <div className="l-paquet__gestes">
          <Button variant="soft" size="lg" aria-label="Previous action" onClick={() => paquet.current?.prev()}>
            ←
          </Button>
          <Button variant="soft" size="lg" aria-label="Next action" onClick={() => paquet.current?.next()}>
            →
          </Button>
          <Bouton href={a ? `/actions/${encodeURIComponent(a.id)}` : APP}>Open this action</Bouton>
        </div>
        <p className="l-gris">Grab the card and throw it.</p>
      </div>
      <div className="l-paquet__cartes">
        {actions.length > 0 && (
          <CardStack ref={paquet} label="Top actions" onIndexChange={setRang}>
            {actions.map((x, i) => (
              <div key={x.id} className="l-action">
                <div className="l-action__tete">
                  <span>{x.code_module}</span>
                  <span>
                    {i + 1} / {actions.length}
                  </span>
                </div>
                <div>
                  <p className="l-action__montant">{euros(x.montant)}</p>
                  <p>{x.client_nom}</p>
                </div>
                <div className="l-action__pied">
                  <span>{x.id.split(":")[1] ?? x.id}</span>
                  <span>{x.site === "paris" ? "Paris" : "Lyon"}</span>
                </div>
              </div>
            ))}
          </CardStack>
        )}
      </div>
    </div>
  );
}

/** Radar's own badge, hanging from its strap: take hold of it and swing it. */
function CartePendue({ actions }: { actions?: number }) {
  const zone = useRef<HTMLDivElement>(null);
  const proche = useInView(zone, { once: true, margin: "400px 0px" });
  return (
    <div ref={zone} className="l-final__visuel">
      <ChampDePoints />
      {proche && (
        <Suspense fallback={null}>
          <IdCard name="Radar" role="Finds money already earned" org="Brévane" year="2026" member={actions == null ? ATTENTE : `${nombre(actions)} actions`} access="Paris + Lyon" zoom={false} />
        </Suspense>
      )}
    </div>
  );
}

/* ---------- page ---------- */

export default function Landing() {
  const meta = useMeta();
  const modules = useModules();
  const executions = useExecutions();
  const top = useActions("?tri=montant&taille=6");
  const [site, setSite] = useState<"paris" | "lyon">("paris");
  const parSite = useActions(`?site=${site}&taille=1`);
  const hero = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const heroOpacite = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const mods = modules.data ?? [];
  const modsTries = useMemo(() => [...mods].sort((a, b) => a.manifeste.ordre - b.manifeste.ordre), [mods]);
  const actifs = new Set(mods.map((m) => m.manifeste.id));
  const detecte = mods.reduce((s, m) => s + m.montant_detecte, 0);
  const aValider = mods.reduce((s, m) => s + m.a_valider, 0);
  const premier = modsTries[0];
  const facturation = mods.find((m) => m.manifeste.id === "m3");

  const derniere = executions.data?.[0];
  const lignesLues = (derniere as { lignes_lues?: number } | undefined)?.lignes_lues;
  const sources = SOURCES.map((s) => {
    const etape = derniere?.etapes?.find((e) => e.etape === "normalisation" && e.objet === s.objet);
    return { nom: s.nom, lignes: etape?.lignes != null ? `${nombre(etape.lignes)} rows` : ATTENTE };
  });

  const parStatut: Total[] = (top.data?.totaux?.par_statut ?? []) as Total[];
  const totalStatuts = parStatut.reduce((s, t) => s + t.actions, 0);
  const actions = top.data?.elements ?? [];
  const barres = useMemo(
    () => ({ noms: modsTries.map((m) => m.manifeste.code), montants: modsTries.map((m) => m.montant_detecte) }),
    [modsTries],
  );

  const totalSite = parSite.data;
  const detecteSite = totalSite?.totaux?.par_statut?.reduce((s, t) => s + (t.contribution ?? t.montant), 0);

  return (
    <MotionConfig reducedMotion="user">
    <TooltipProvider className="l-page" id="haut" delay={150}>
      {/* Announcement bar */}
      <div className="l-annonce">
        <span className="l-annonce__motif" aria-hidden="true" />
        <span>
          {meta.data ? `Data as of ${dateLongue(meta.data.date_reference)}` : "Radar for Brévane Froid & Cuisine"}
        </span>
        <span className="l-annonce__motif" aria-hidden="true" />
      </div>

      {/* Navigation */}
      <header className="l-nav">
        <FondNav />
        <div className="l-cadre l-nav__interieur">
          <Logo />
          <nav className="l-nav__liens" aria-label="Sections">
            <a href="#modules">Modules</a>
            <a href="#methode">Process</a>
            <a href="#garde-fous">Safety</a>
            <a href="#roles">Roles</a>
            <a href="#actions">
              Actions <span className="l-pastille">{meta.data ? nombre(meta.data.actions) : ATTENTE}</span>
            </a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="l-nav__droite">
            <CommandMenu
              groups={COMMANDES}
              icons={ICONES}
              triggerLabel="Search"
              placeholder="Go to…"
              onRun={(c) => {
                if (c.href) window.location.href = c.href;
              }}
            />
            <Bouton href="/radar">Open Radar</Bouton>
          </div>
        </div>
        <Lecture />
      </header>

      <main>
        {/* Hero */}
        <div ref={hero}>
          <Gradient variant="silk" colors={GRADIENT_COLORS.blue} dither={0} speed={0.8} className="l-hero">
            <motion.div className="l-hero__contenu" style={{ y: heroY, opacity: heroOpacite }}>
              <Apparait>
                <a className="l-badge" href="#resultats">
                  <Badge variant="solid">New</Badge>
                  <span>
                    {premier
                      ? `${premier.manifeste.code} found ${nombre(premier.actions)} actions worth ${eurosCourts(premier.montant_detecte)}`
                      : "Reading Paris and Lyon data"}
                  </span>
                  <span className="l-badge__chevron" aria-hidden="true">›</span>
                </a>
              </Apparait>
              <TitreMots niveau="h1" lignes={["We find the money", "you already earned."]} delai={0.1} />
              <Apparait delai={0.55}>
                <p className="l-hero__sous">
                  <span>Radar reads every job, invoice and quote,</span>
                  <span>then prepares the action that recovers it.</span>
                </p>
              </Apparait>
              <Apparait delai={0.7} className="l-rang">
                <Bouton href={APP}>Open the queue</Bouton>
                <Bouton href="#methode" variante="sombre">
                  How it works
                </Bouton>
              </Apparait>
            </motion.div>
          </Gradient>
        </div>

        {/* Live figures strip (in place of a logo wall) */}
        <div className="l-cadre l-chiffres">
          {[
            { v: meta.data?.clients, l: "customers" },
            { v: meta.data?.machines, l: "machines" },
            { v: modules.data ? aValider : undefined, l: "actions to approve" },
            { v: modules.data ? detecte : undefined, l: "detected", f: eurosCourts },
          ].map((c) => (
            <div key={c.l} className="l-chiffres__case">
              <strong>
                <Compteur valeur={c.v} format={c.f ?? nombre} />
              </strong>
              <span>{c.l}</span>
            </div>
          ))}
        </div>

        <Bande />

        {/* What Radar catches */}
        <Section id="modules">
          <TitreSection>What Radar catches</TitreSection>
          <div className="l-cadre l-grille2">
            <Incline className="l-carte">
              <div className="l-illus">
                <div className="l-analyse">
                  <Ripple state="searching" size={64} label="Radar" />
                  <p>
                    <Compteur valeur={lignesLues} format={nombre} /> rows
                  </p>
                  <small>read on the last run</small>
                </div>
              </div>
              <Legende fort="Billing audits.">Every job is checked against the price grid and the contract in force that day.</Legende>
            </Incline>

            <Incline className="l-carte" delai={0.1}>
              <div className="l-illus">
                <Fenetre titre="Top actions" droite={<Badge size="sm">{meta.data ? nombre(meta.data.actions) : ATTENTE}</Badge>}>
                  <MenuActions actions={actions} />
                </Fenetre>
              </div>
              <Legende fort="Action queue.">Each line is an action with an amount, a deadline and an owner, sorted by value.</Legende>
            </Incline>

            <Incline className="l-carte">
              <div className="l-illus">
                <div className="l-appel">
                  <div className="l-appel__tete">
                    <span>What they said</span>
                    <span className="l-mono l-gris">CEO interview</span>
                  </div>
                  <p className="l-appel__citation">"I'm sure we bill everything we do."</p>
                  <div className="l-appel__ia">
                    <span className="l-appel__qui">
                      <Drape state="speaking" size={20} label="" /> Radar
                    </span>
                    <p>
                      {facturation
                        ? `${nombre(facturation.actions)} jobs done and never invoiced, ${euros(facturation.montant_detecte)} in total.`
                        : ATTENTE}
                    </p>
                  </div>
                </div>
              </div>
              <Legende fort="Proof attached.">Every action carries the data rows that justify it, down to the line of the export.</Legende>
            </Incline>

            <Incline className="l-carte" delai={0.1} angle={2}>
              <div className="l-illus">
                <Orbite noeuds={CODES.map((c) => ({ code: c.toUpperCase(), nom: MODULES_EN[c].nom, actif: actifs.has(c) }))} />
                <Badge className="l-orbite__etat" variant="success" busy>
                  {modules.data ? `${mods.length} of ${CODES.length} live` : ATTENTE}
                </Badge>
              </div>
              <Legende fort="Seven agents.">Quotes, R404A, billing, leak checks, contracts, warranties and collections, each with its own rules.</Legende>
            </Incline>
          </div>
        </Section>

        <Bande />

        {/* Process */}
        <Section id="methode">
          <TitreSection>A 3-step process</TitreSection>
          <div className="l-cadre l-grille3">
            <Incline className="l-etape">
              <div className="l-illus l-illus--bas">
                <Balayage blips={actions.length || 0} />
              </div>
              <Legende fort="Detect.">Radar joins Paris and Lyon, then scans every customer and machine for money left behind.</Legende>
            </Incline>
            <Incline className="l-etape" delai={0.1} angle={0}>
              <div className="l-illus l-illus--bas l-illus--libre">
                <Dossier actions={actions} />
              </div>
              <Legende fort="Prepare.">The invoice, quote, reminder or warranty claim is drafted from real figures, ready to send.</Legende>
            </Incline>
            <Incline className="l-etape" delai={0.2}>
              <div className="l-illus l-illus--bas">
                <ul className="l-suivi">
                  {STATUTS.map((s) => {
                    const n = parStatut.find((t) => t.cle === s.cle)?.actions ?? 0;
                    return (
                      <li key={s.cle}>
                        <span>{s.libelle}</span>
                        <b>{top.data ? nombre(n) : ATTENTE}</b>
                        <Progress aria-label={s.libelle} value={totalStatuts ? (n / totalStatuts) * 100 : 0} state={s.cle === "encaissee" ? "done" : undefined} />
                      </li>
                    );
                  })}
                </ul>
              </div>
              <Legende fort="Recover.">Your team approves in one click. Radar follows each action until it is paid or signed.</Legende>
            </Incline>
          </div>
        </Section>

        <Bande />

        {/* Results */}
        <Section id="resultats">
          <TitreSection>Results</TitreSection>
          <div className="l-cadre l-resultats">
            {modsTries.length > 0 ? (
              <>
                <Tabs
                  label="Modules"
                  items={modsTries.map((m) => ({
                    value: m.manifeste.id,
                    label: `${m.manifeste.code} ${MODULES_EN[m.manifeste.id]?.nom ?? m.manifeste.nom}`,
                    content: (
                      <div className="l-module">
                        <p className="l-module__montant">{euros(m.montant_detecte)}</p>
                        <p>{MODULES_EN[m.manifeste.id]?.phrase}</p>
                        <dl>
                          <div>
                            <dt>Actions found</dt>
                            <dd>{nombre(m.actions)}</dd>
                          </div>
                          <div>
                            <dt>Waiting for approval</dt>
                            <dd>{nombre(m.a_valider)}</dd>
                          </div>
                          <div>
                            <dt>Approved</dt>
                            <dd>{euros(m.montant_valide)}</dd>
                          </div>
                          <div>
                            <dt>Collected</dt>
                            <dd>{euros(m.montant_encaisse)}</dd>
                          </div>
                        </dl>
                      </div>
                    ),
                  }))}
                />
                <Apparait className="l-graphe">
                  <p className="l-gris">Money detected, by module</p>
                  <BarChart labels={barres.noms} values={barres.montants} name="Detected" format={euros} axis={eurosCourts} color="#4a9bff" title="Money detected, by module" />
                </Apparait>
              </>
            ) : (
              <p className="l-gris">Radar results appear here as soon as the engine answers.</p>
            )}
          </div>
        </Section>

        <Bande />

        {/* Safety */}
        <Section id="garde-fous">
          <div className="l-cadre l-securite">
            <div className="l-securite__gauche">
              <TitreMots lignes={["Safe", "by design."]} />
              <ul className="l-securite__liste">
                <li>
                  <Pile />
                  <Legende fort="Nothing leaves without you.">Invoices, quotes and reminders wait for a person to approve.</Legende>
                </li>
                <li>
                  <Pile />
                  <Legende fort="Business rules in code.">Price grid, contract terms and refrigerant law are applied by verifiable code.</Legende>
                </li>
                <li>
                  <Pile />
                  <Legende fort="Every step on the record.">
                    Each run is logged. AI is capped at {meta.data ? nombre(meta.data.plafond_ia_quotidien) : ATTENTE} calls a day.
                  </Legende>
                </li>
              </ul>
            </div>
            <div className="l-securite__droite">
              <Pile />
            </div>
          </div>
        </Section>

        <Bande />

        {/* Roles (pricing-style cards) */}
        <Section id="roles">
          <TitreSection>One queue per role</TitreSection>
          <div className="l-bascule-zone">
            <Segmented
              aria-label="Site"
              value={site}
              onValueChange={(v) => setSite(v as "paris" | "lyon")}
              options={[
                { value: "paris", label: "Paris" },
                { value: "lyon", label: "Lyon" },
              ]}
            />
          </div>
          <div className="l-cadre l-grille3 l-tarifs">
            {[
              {
                role: "CEO",
                chiffre: <Compteur valeur={detecteSite} format={euros} />,
                unite: `/ ${site === "paris" ? "Paris" : "Lyon"}`,
                points: ["Money detected, signed and collected", "Progress against the court plan", "Where the company loses money", "What to do on Monday", "One number per module"],
                clair: true,
              },
              {
                role: "Finance",
                chiffre: <Compteur valeur={totalSite?.total} format={nombre} />,
                unite: "actions",
                points: ["Forgotten invoices before six weeks", "Errors caught before sending", "Reminders sorted by value", "Every amount with its proof", "Collected status tracked"],
              },
              {
                role: "Sales admin",
                chiffre: "1 click",
                unite: "to approve",
                points: ["Quotes pre-filled from signed prices", "Sent the same day", "Automatic follow-up", "Warranty claims ready", "Contract renewals queued"],
              },
            ].map((c, i) => (
              <Incline key={c.role} className="l-tarif" delai={i * 0.1}>
                <div className="l-tarif__tete">
                  <h3>{c.role}</h3>
                  <Pile />
                </div>
                <p className="l-tarif__prix">
                  {c.chiffre} <span>{c.unite}</span>
                </p>
                <ul>
                  {c.points.map((p) => (
                    <li key={p}>
                      <span aria-hidden="true">◦</span>
                      {p}
                    </li>
                  ))}
                </ul>
                <Bouton href={APP} variante={c.clair ? "clair" : "sombre"} fleche>
                  Open my queue
                </Bouton>
              </Incline>
            ))}
          </div>
          <div className="l-cadre l-ligne-cta">
            <p>Field technician? The mobile version prepares your next visit.</p>
            <Bouton href="/terrain" variante="sombre">
              Technician view
            </Bouton>
          </div>
        </Section>

        <Bande />

        {/* Rooted in your data */}
        <Section id="donnees">
          <div className="l-cadre l-racines">
            <div className="l-racines__gauche">
              <TitreMots lignes={["Rooted in", "your data"]} />
              <Accordion className="l-accordeon">
                {[
                  { t: "Sources", d: "Paris and Lyon exports joined into one view: Sellsy, Sage 100, EBP, Aircall and Teams. No migration." },
                  { t: "Rules", d: "The 2026 price grid, contract terms, manufacturer warranties and refrigerant law, applied line by line." },
                  { t: "Agents", d: "Seven modules scan the base and turn each finding into an action with an amount and a document." },
                ].map((r) => (
                  <AccordionItem key={r.t} title={r.t}>
                    <p>{r.d}</p>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
            <div className="l-racines__droite">
              <Arbre sources={sources} />
            </div>
          </div>

          {/* Interviews, under a glass marble */}
          <div className="l-cadre l-avis">
            <div className="l-avis__gauche">
              <TitreMots lignes={["What they", "told us"]} />
              <figure>
                <blockquote>“What I want is to be told where we are losing money, with a number, and what I should do on Monday.”</blockquote>
                <figcaption>
                  <Avatar name="Marion" size="md" weave decorative />
                  <span>
                    <b>Marion</b>
                    <small>CEO, Brévane Froid & Cuisine</small>
                  </span>
                </figcaption>
              </figure>
            </div>
            <Marble size={170} sound={false}>
              {CITATIONS.map((c) => (
                <p key={c}>{c}</p>
              ))}
            </Marble>
          </div>
          <div className="l-cadre l-sources">
            <Defile noms={["Sellsy", "Sage 100", "EBP", "Aircall", "Teams"]} />
          </div>
        </Section>

        <Bande />

        {/* Top actions (cases) */}
        <Section id="actions">
          <TitreSection>Today's top actions</TitreSection>
          <Paquet actions={actions} />
          <div className="l-cadre l-ligne-cta">
            <p>{meta.data ? `${nombre(meta.data.actions)} actions are waiting in the queue.` : ATTENTE}</p>
            <Bouton href={APP}>Read all actions</Bouton>
          </div>
        </Section>

        <Bande />

        {/* FAQ */}
        <Section id="faq">
          <div className="l-cadre l-faq">
            <TitreMots lignes={["Questions?", "Answered."]} />
            <Accordion defaultValue={-1}>
              {[
                { q: "Where do the numbers come from?", r: "From the raw Paris and Lyon exports, read by Radar on every run. Each amount links back to the rows that justify it." },
                { q: "Does anything get sent automatically?", r: "No. At first every document waits for a person to approve it. A module can switch to automatic later, one at a time." },
                { q: "Do we need to change our tools?", r: "No. Radar reads the exports of Sellsy, Sage 100, EBP, Aircall and Teams as they are, and adds no software for technicians." },
                { q: "What does the AI actually do?", r: "It reads free text, matches messy records and drafts in French. Prices and rules are applied by code, not by the model." },
                { q: "How fast does it pay off?", r: "Forgotten invoices are cash within weeks. Quotes sent the same day sign more often from the first month." },
              ].map((f) => (
                <AccordionItem key={f.q} title={f.q}>
                  <p>{f.r}</p>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </Section>

        <Bande />

        {/* Final call to action */}
        <Section className="l-final">
          <div className="l-cadre l-final__interieur">
            <div>
              <TitreMots lignes={["Open today's", "queue."]} />
              <div className="l-rang">
                <Bouton href="/radar">Open Radar</Bouton>
                <Bouton href="/terrain" variante="sombre">
                  Technician view
                </Bouton>
              </div>
            </div>
            <CartePendue actions={meta.data?.actions} />
          </div>
        </Section>
      </main>

      <footer className="l-pied">
        <div className="l-cadre l-pied__haut">
          <Logo />
          <div className="l-pied__colonnes">
            <div>
              <h4>Navigate</h4>
              <a href="#modules">Modules</a>
              <a href="#methode">Process</a>
              <a href="#garde-fous">Safety</a>
              <a href="#roles">Roles</a>
              <a href="#donnees">Data</a>
            </div>
            <div>
              <h4>Radar</h4>
              <a href={APP}>Action queue</a>
              <a href="/boite-envoi">Outbox</a>
              <a href="/terrain">Technician view</a>
              <a href="#faq">FAQ</a>
            </div>
          </div>
        </div>
        <div className="l-cadre l-pied__bas">
          <span>© 2026 Brévane Froid & Cuisine</span>
          <span>Built for the Kaoly Hackathon 2026.</span>
        </div>
      </footer>
    </TooltipProvider>
    </MotionConfig>
  );
}
