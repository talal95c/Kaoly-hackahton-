import { useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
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
import { Arbre, Balayage, ChampDePoints, Fenetre, Orbite, Pile } from "./visuels";
import { BarreDefilement, Compteur, Magnetique, MotsQuiMontent, Projecteur, Revele, useParallaxe } from "./mouvement";
import { Accordion, AccordionItem } from "./fabric/components/accordion";
import { Badge } from "./fabric/components/badge";
import { BarChart } from "./fabric/components/chart";
import { CardStack } from "./fabric/components/card-stack";
import { CommandMenu, type CommandGroup } from "./fabric/components/command";
import { Gradient } from "./fabric/components/gradient";
import { Ripple } from "./fabric/components/ripple";
import { Segmented, Tabs } from "./fabric/components/tabs";
import { TooltipProvider } from "./fabric/components/tooltip";
import "./fabric/theme.css";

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

const ICONES: Record<string, string> = {
  action: '<path d="M4 12h12M12 6l6 6-6 6"/>',
  section: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  app: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/>',
};

/* ---------- small building blocks ---------- */

function Bouton({ href, children, variante = "clair", fleche }: { href: string; children: string; variante?: "clair" | "sombre"; fleche?: boolean }) {
  return (
    <Magnetique>
      <motion.a href={href} className={`l-bouton l-bouton--${variante}`} whileTap={{ scale: 0.96 }}>
        <span className="l-roule" data-texte={children}>
          <span>{children}</span>
        </span>
        {fleche && <span className="l-bouton__fleche">→</span>}
      </motion.a>
    </Magnetique>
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

function TitreSection({ children }: { children: ReactNode }) {
  return (
    <div className="l-titre-section">
      <Revele>
        <h2>{children}</h2>
      </Revele>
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
      <motion.svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" whileHover={{ rotate: 90 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}>
        <rect x="0.5" y="0.5" width="15" height="15" rx="3.5" fill="#fafafa" />
        <circle cx="8" cy="8" r="4.2" fill="none" stroke="#0a0a0a" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="1.4" fill="#0a0a0a" />
      </motion.svg>
      Radar
    </a>
  );
}

const siteNom = (s: string) => (s === "paris" ? "Paris" : "Lyon");

/* ---------- page ---------- */

export default function Landing() {
  const meta = useMeta();
  const modules = useModules();
  const executions = useExecutions();
  const top = useActions("?tri=montant&taille=8");
  const [site, setSite] = useState<"paris" | "lyon">("paris");
  const parSite = useActions(`?site=${site}&taille=1`);
  const [carte, setCarte] = useState(0);
  const [recherche, setRecherche] = useState(false);
  const [defile, setDefile] = useState(false);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (v) => setDefile(v > 24));
  const heroRef = useRef<HTMLElement>(null);
  const parallaxe = useParallaxe(heroRef, 140);

  const mods = modules.data ?? [];
  const modsTries = useMemo(() => [...mods].sort((a, b) => a.manifeste.ordre - b.manifeste.ordre), [mods]);
  const actifs = new Set(mods.map((m) => m.manifeste.id));
  const detecte = mods.reduce((s, m) => s + m.montant_detecte, 0);
  const aValider = mods.reduce((s, m) => s + m.a_valider, 0);
  const encaisse = mods.reduce((s, m) => s + m.montant_encaisse, 0);
  const premier = modsTries[0];

  const derniere = executions.data?.[0];
  const lignesLues = (derniere as { lignes_lues?: number } | undefined)?.lignes_lues;
  const sources = SOURCES.map((s) => {
    const etape = derniere?.etapes?.find((e) => e.etape === "normalisation" && e.objet === s.objet);
    return { nom: s.nom, lignes: etape?.lignes != null ? `${nombre(etape.lignes)} rows` : ATTENTE };
  });

  const parStatut: Total[] = (top.data?.totaux?.par_statut ?? []) as Total[];
  const montantsStatut = useMemo(() => STATUTS.map((s) => parStatut.find((t) => t.cle === s.cle)?.montant ?? 0), [parStatut]);
  const libellesStatut = useMemo(() => STATUTS.map((s) => s.libelle), []);
  const actions = top.data?.elements ?? [];
  const totalSite = parSite.data;

  // Command menu: real actions from the API, plus the page's sections and the app's screens.
  const groupes: CommandGroup[] = useMemo(
    () => [
      {
        name: "Top actions",
        items: actions.slice(0, 6).map((a) => ({
          id: a.id,
          label: `${a.client_nom} · ${euros(a.montant)}`,
          icon: "action",
          words: `${a.code_module} ${a.site} ${a.titre}`,
          href: `/actions/${encodeURIComponent(a.id)}`,
        })),
      },
      {
        name: "Radar",
        items: [
          { id: "app", label: "Open the action queue", icon: "app", href: APP, keys: ["↵"] },
          { id: "boite", label: "Outbox", icon: "app", href: "/boite-envoi" },
          { id: "terrain", label: "Technician view", icon: "app", href: "/terrain" },
        ],
      },
      {
        name: "On this page",
        items: [
          { id: "s-modules", label: "What Radar catches", icon: "section", href: "#modules" },
          { id: "s-methode", label: "Process", icon: "section", href: "#methode" },
          { id: "s-roles", label: "Roles", icon: "section", href: "#roles" },
          { id: "s-faq", label: "FAQ", icon: "section", href: "#faq" },
        ],
      },
    ],
    [actions],
  );

  const aller = (href?: string) => {
    if (!href) return;
    if (href.startsWith("#")) document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
    else window.location.href = href;
  };

  const actionCourante = actions[carte % Math.max(1, actions.length)];

  return (
    <TooltipProvider className="l-page" id="haut" delay={250}>
      <BarreDefilement />

      {/* Command menu, over the whole window */}
      <div className={`l-cmd-couche ${recherche ? "est-ouvert" : ""}`}>
        <CommandMenu
          groups={groupes}
          icons={ICONES}
          open={recherche}
          onOpenChange={setRecherche}
          onRun={(it) => aller(it.href)}
          placeholder="Search actions, customers, screens…"
        />
      </div>

      {/* Announcement bar */}
      <div className="l-annonce">
        <span className="l-annonce__motif" aria-hidden="true" />
        <span>{meta.data ? `Data as of ${dateLongue(meta.data.date_reference)}` : "Radar for Brévane Froid & Cuisine"}</span>
        <span className="l-annonce__motif" aria-hidden="true" />
      </div>

      {/* Navigation */}
      <motion.header className={`l-nav ${defile ? "est-defile" : ""}`} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <div className="l-cadre l-nav__interieur">
          <Logo />
          <nav className="l-nav__liens" aria-label="Sections">
            {[
              ["#modules", "Modules"],
              ["#methode", "Process"],
              ["#garde-fous", "Safety"],
              ["#roles", "Roles"],
            ].map(([h, t]) => (
              <a key={h} href={h} className="l-nav__lien">
                {t}
              </a>
            ))}
            <a href="#actions" className="l-nav__lien">
              Actions <span className="l-pastille">{meta.data ? nombre(meta.data.actions) : ATTENTE}</span>
            </a>
            <a href="#faq" className="l-nav__lien">
              FAQ
            </a>
          </nav>
          <div className="l-nav__droite">
            <button className="l-recherche" onClick={() => setRecherche(true)} data-tip="Search actions" data-keys="⌘ K" data-side="bottom" aria-label="Search actions">
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path d="M17 17L21 21M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <kbd>⌘K</kbd>
            </button>
            <Bouton href={APP}>Open Radar</Bouton>
          </div>
        </div>
      </motion.header>

      <main>
        {/* Hero */}
        <section className="l-section l-hero" ref={heroRef}>
          <ChampDePoints />
          <motion.div className="l-hero__contenu" style={{ y: parallaxe.y, opacity: parallaxe.opacite, scale: parallaxe.echelle }}>
            <motion.a
              className="l-badge"
              href="#resultats"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 160, damping: 18, delay: 0.1 }}
              whileHover={{ scale: 1.03 }}
            >
              <Badge busy={!premier} dot>
                New
              </Badge>
              <span>
                {premier
                  ? `${premier.manifeste.code} found ${nombre(premier.actions)} actions worth ${eurosCourts(premier.montant_detecte)}`
                  : "Reading Paris and Lyon data"}
              </span>
              <span className="l-badge__chevron" aria-hidden="true">
                ›
              </span>
            </motion.a>
            <h1>
              <MotsQuiMontent texte={"We find the money\nyou already earned."} delai={0.2} />
            </h1>
            <motion.p className="l-hero__sous" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
              <span>Radar reads every job, invoice and quote,</span>
              <span>then prepares the action that recovers it.</span>
            </motion.p>
            <motion.div className="l-rang" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
              <Bouton href={APP}>Open the queue</Bouton>
              <Bouton href="#methode" variante="sombre">
                How it works
              </Bouton>
            </motion.div>
          </motion.div>
        </section>

        {/* Live figures strip */}
        <div className="l-cadre l-chiffres">
          {[
            { v: meta.data?.clients, f: nombre, l: "customers", tip: "Paris and Lyon accounts, duplicates matched" },
            { v: meta.data?.machines, f: nombre, l: "machines", tip: "Installed equipment across both sites" },
            { v: modules.data ? aValider : meta.data?.actions, f: nombre, l: "actions to approve", tip: "Waiting for a person to approve" },
            { v: modules.data ? detecte : undefined, f: eurosCourts, l: "detected", tip: "Sum of every open action" },
          ].map((c, i) => (
            <Revele key={c.l} delai={i * 0.06} className="l-chiffres__case">
              <strong data-tip={c.tip}>
                <Compteur valeur={c.v} format={c.f} />
              </strong>
              <span>{c.l}</span>
            </Revele>
          ))}
        </div>

        <Bande />

        {/* What Radar catches */}
        <section id="modules" className="l-section">
          <TitreSection>What Radar catches</TitreSection>
          <div className="l-cadre l-grille2">
            <Projecteur className="l-carte">
              <div className="l-illus">
                <div className="l-onglets-pile">
                  <motion.span whileHover={{ y: -6 }}>Paris</motion.span>
                  <motion.span className="est-devant" whileHover={{ y: -10, rotate: -4 }}>
                    Lyon
                  </motion.span>
                  <motion.span whileHover={{ y: -6 }}>Contracts</motion.span>
                </div>
                <div className="l-analyse">
                  <Ripple state="searching" size={20} /> Analyzing…
                  <small className="l-mono">{lignesLues != null ? `${nombre(lignesLues)} rows` : ATTENTE}</small>
                </div>
              </div>
              <Legende fort="Billing audits.">Every job is checked against the price grid and the contract in force that day.</Legende>
            </Projecteur>

            <Projecteur className="l-carte">
              <div className="l-illus">
                <Fenetre
                  titre="Assign action to…"
                  droite={
                    <button className="l-kbd-bouton" onClick={() => setRecherche(true)} aria-label="Open the search">
                      ⌘ + K
                    </button>
                  }
                >
                  <ul className="l-menu">
                    {(actions.length ? actions.slice(0, 3) : [null, null, null]).map((a, i) => (
                      <motion.li
                        key={a?.id ?? i}
                        initial={{ opacity: 0, x: -12 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.15 + i * 0.08, type: "spring", stiffness: 180, damping: 20 }}
                        whileHover={{ x: 4 }}
                      >
                        <a href={a ? `/actions/${encodeURIComponent(a.id)}` : APP}>
                          <span className="l-menu__icone">{i === 0 ? "↗" : "✓"}</span>
                          <span className="l-menu__nom">{a ? a.client_nom : ATTENTE}</span>
                          <span className="l-menu__tag">{a ? euros(a.montant) : ATTENTE}</span>
                        </a>
                      </motion.li>
                    ))}
                  </ul>
                </Fenetre>
              </div>
              <Legende fort="Action queue.">Each line is an action with an amount, a deadline and an owner, sorted by value.</Legende>
            </Projecteur>

            <Projecteur className="l-carte">
              <div className="l-illus">
                <div className="l-appel">
                  <div className="l-appel__tete">
                    <span>What they said</span>
                    <span className="l-mono l-gris">CEO interview</span>
                  </div>
                  <p className="l-appel__citation">"I'm sure we bill everything we do."</p>
                  <div className="l-appel__ia">
                    <span className="l-appel__radar">
                      <Ripple state={premier ? "speaking" : "thinking"} size={20} /> Radar
                    </span>
                    <p>
                      {premier ? `${nombre(premier.actions)} jobs done and never invoiced, ${euros(premier.montant_detecte)} in total.` : ATTENTE}
                    </p>
                  </div>
                </div>
              </div>
              <Legende fort="Proof attached.">Every action carries the data rows that justify it, down to the line of the export.</Legende>
            </Projecteur>

            <Projecteur className="l-carte">
              <div className="l-illus">
                <Orbite noeuds={CODES.map((c) => ({ code: c.toUpperCase(), actif: actifs.has(c), tip: MODULES_EN[c].nom }))} />
                <div className="l-orbite__coeur">
                  <Ripple state="thinking" size={64} label="Radar engine running" />
                </div>
              </div>
              <Legende fort="Seven agents.">Quotes, R404A, billing, leak checks, contracts, warranties and collections, each with its own rules.</Legende>
            </Projecteur>
          </div>
        </section>

        <Bande />

        {/* Process */}
        <section id="methode" className="l-section">
          <TitreSection>A 3-step process</TitreSection>
          <div className="l-cadre l-grille3">
            <Revele as="article" className="l-etape">
              <div className="l-illus l-illus--bas">
                <Balayage blips={actions.length || 0} />
              </div>
              <Legende fort="Detect.">Radar joins Paris and Lyon, then scans every customer and machine for money left behind.</Legende>
            </Revele>
            <Revele as="article" className="l-etape" delai={0.08}>
              <div className="l-illus l-illus--bas">
                <Fenetre titre={<span className="l-mono">{actions[0] ? `${actions[0].id.split(":")[1] ?? actions[0].id}.pdf` : "document.pdf"}</span>}>
                  <div className="l-grille-dessin">
                    <motion.span className="l-construit l-mono" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}>
                      <i aria-hidden="true">⠿</i> Drafting
                    </motion.span>
                    <motion.span className="l-curseur" aria-hidden="true" animate={{ x: [0, 90, 40, 120, 0], y: [0, 30, 60, 20, 0] }} transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }} />
                  </div>
                </Fenetre>
              </div>
              <Legende fort="Prepare.">The invoice, quote, reminder or warranty claim is drafted from real figures, ready to send.</Legende>
            </Revele>
            <Revele as="article" className="l-etape" delai={0.16}>
              <div className="l-illus l-illus--bas l-illus--graphe">
                <div className="l-tendance">
                  <span className="l-tendance__pastille">{eurosCourts(top.data ? encaisse : undefined)}</span>
                  <span>collected so far</span>
                </div>
                {top.data ? (
                  <BarChart className="l-graphe" labels={libellesStatut} values={montantsStatut} color="#e8e8e8" name="Amount" format={(v) => euros(v)} axis={(v) => eurosCourts(v)} title="Amounts by status" />
                ) : (
                  <div className="l-graphe l-graphe--vide">{ATTENTE}</div>
                )}
              </div>
              <Legende fort="Recover.">Your team approves in one click. Radar follows each action until it is paid or signed.</Legende>
            </Revele>
          </div>
        </section>

        <Bande />

        {/* Results */}
        <section id="resultats" className="l-section">
          <TitreSection>Results</TitreSection>
          <div className="l-cadre l-resultats">
            {modsTries.length ? (
              <Tabs
                className="l-onglets"
                label="Modules"
                items={modsTries.map((m) => ({
                  value: m.manifeste.id,
                  label: `${m.manifeste.code} ${MODULES_EN[m.manifeste.id]?.nom ?? m.manifeste.nom}`,
                  content: (
                    <p className="l-phrase">
                      <span className="l-marque">{m.manifeste.code}</span> found <b>{nombre(m.actions)} actions</b> worth <b>{euros(m.montant_detecte)}</b>.{" "}
                      {nombre(m.a_valider)} wait for approval, <b>{euros(m.montant_valide)}</b> approved, <b>{euros(m.montant_encaisse)}</b> collected.
                    </p>
                  ),
                }))}
              />
            ) : (
              <p className="l-phrase">Radar results appear here as soon as the engine answers.</p>
            )}
            <Bouton href={APP} variante="sombre">
              Open the queue
            </Bouton>
          </div>
        </section>

        <Bande />

        {/* Safety */}
        <section id="garde-fous" className="l-section">
          <div className="l-cadre l-securite">
            <div className="l-securite__gauche">
              <Revele>
                <h2>
                  Safe
                  <br />
                  by design.
                </h2>
              </Revele>
              <ul className="l-securite__liste">
                {[
                  { f: "Nothing leaves without you.", t: "Invoices, quotes and reminders wait for a person to approve." },
                  { f: "Business rules in code.", t: "Price grid, contract terms and refrigerant law are applied by verifiable code." },
                  { f: "Every step on the record.", t: `Each run is logged. AI is capped at ${meta.data ? nombre(meta.data.plafond_ia_quotidien) : ATTENTE} calls a day.` },
                ].map((r, i) => (
                  <Revele as="li" key={r.f} delai={i * 0.1}>
                    <Pile />
                    <Legende fort={r.f}>{r.t}</Legende>
                  </Revele>
                ))}
              </ul>
            </div>
            <div className="l-securite__droite" aria-hidden="true">
              <motion.div animate={{ y: [0, -14, 0], rotate: [0, 1.5, 0] }} transition={{ repeat: Infinity, duration: 7, ease: "easeInOut" }}>
                <Pile />
              </motion.div>
            </div>
          </div>
        </section>

        <Bande />

        {/* Roles */}
        <section id="roles" className="l-section">
          <TitreSection>One queue per role</TitreSection>
          <div className="l-bascule-zone">
            <Segmented
              aria-label="Site"
              options={[
                { value: "paris", label: "Paris" },
                { value: "lyon", label: "Lyon" },
              ]}
              value={site}
              onValueChange={(v) => setSite(v as "paris" | "lyon")}
            />
          </div>
          <div className="l-cadre l-grille3 l-tarifs">
            {[
              {
                role: "CEO",
                valeur: totalSite?.montant_total,
                format: euros,
                unite: `/ ${siteNom(site)}`,
                points: ["Money detected, signed and collected", "Progress against the court plan", "Where the company loses money", "What to do on Monday", "One number per module"],
                clair: true,
              },
              {
                role: "Finance",
                valeur: totalSite?.total,
                format: nombre,
                unite: "actions",
                points: ["Forgotten invoices before six weeks", "Errors caught before sending", "Reminders sorted by value", "Every amount with its proof", "Collected status tracked"],
              },
              {
                role: "Sales admin",
                texte: "1 click",
                unite: "to approve",
                points: ["Quotes pre-filled from signed prices", "Sent the same day", "Automatic follow-up", "Warranty claims ready", "Contract renewals queued"],
              },
            ].map((c, i) => (
              <Projecteur key={c.role} className="l-tarif" inclinaison={3}>
                <div className="l-tarif__tete">
                  <h3>{c.role}</h3>
                  <Pile />
                </div>
                <p className="l-tarif__prix">
                  <motion.span key={`${site}-${i}`} initial={{ opacity: 0, y: 10, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ type: "spring", stiffness: 200, damping: 20 }}>
                    {c.texte ?? (c.format ? c.format(c.valeur) : ATTENTE)}
                  </motion.span>{" "}
                  <span className="l-tarif__unite">{c.unite}</span>
                </p>
                <ul>
                  {c.points.map((p, j) => (
                    <motion.li key={p} initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.05 * j }}>
                      <span aria-hidden="true">◦</span>
                      {p}
                    </motion.li>
                  ))}
                </ul>
                <Bouton href={APP} variante={c.clair ? "clair" : "sombre"} fleche>
                  Open my queue
                </Bouton>
              </Projecteur>
            ))}
          </div>
          <div className="l-cadre l-ligne-cta">
            <p>Field technician? The mobile version prepares your next visit.</p>
            <Bouton href="/terrain" variante="sombre">
              Technician view
            </Bouton>
          </div>
        </section>

        <Bande />

        {/* Rooted in your data */}
        <section id="donnees" className="l-section">
          <div className="l-cadre l-racines">
            <div className="l-racines__gauche">
              <Revele>
                <h2>
                  Rooted in
                  <br />
                  your data
                </h2>
              </Revele>
              <Accordion className="l-accordeon" defaultValue={0}>
                <AccordionItem title="Sources">
                  <p>Paris and Lyon exports joined into one view: Sellsy, Sage 100, EBP, Aircall and Teams. No migration.</p>
                </AccordionItem>
                <AccordionItem title="Rules">
                  <p>The 2026 price grid, contract terms, manufacturer warranties and refrigerant law, applied line by line.</p>
                </AccordionItem>
                <AccordionItem title="Agents">
                  <p>Seven modules scan the base and turn each finding into an action with an amount and a document.</p>
                </AccordionItem>
              </Accordion>
            </div>
            <div className="l-racines__droite">
              <Arbre sources={sources} />
            </div>
          </div>

          <div className="l-cadre l-avis">
            <Revele>
              <h2>
                What they
                <br />
                told us
              </h2>
            </Revele>
            <Revele delai={0.1}>
              <figure>
                <blockquote>
                  <MotsDefilants texte="“I want someone to tell me where we lose money, with a number, and what I should do on Monday.”" />
                </blockquote>
                <figcaption>
                  <span className="l-avatar" aria-hidden="true">
                    M
                  </span>
                  <span>
                    <b>Marion</b>
                    <small>CEO, Brévane Froid & Cuisine</small>
                  </span>
                </figcaption>
              </figure>
            </Revele>
          </div>
          <div className="l-cadre l-sources l-defilant">
            <div className="l-defilant__piste">
              {[0, 1].map((k) => (
                <div key={k} className="l-defilant__groupe" aria-hidden={k === 1}>
                  {["Sellsy", "Sage 100", "EBP", "Aircall", "Teams", "Excel", "Paper job sheets"].map((s) => (
                    <span key={s}>{s}</span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <Bande />

        {/* Top actions as a deck of cards */}
        <section id="actions" className="l-section">
          <TitreSection>Today's top actions</TitreSection>
          <div className="l-cadre l-pile-actions">
            <div className="l-pile-actions__texte">
              <Revele>
                <p className="l-surtitre l-mono">
                  {actions.length ? `${(carte % actions.length) + 1} / ${actions.length}` : ATTENTE}
                </p>
                <h3>{actionCourante ? `${MODULES_EN[actionCourante.module]?.nom ?? actionCourante.code_module} · ${actionCourante.client_nom}` : "Loading the queue"}</h3>
                <p className="l-gris-clair">
                  {actionCourante
                    ? `${euros(actionCourante.montant)} ${actionCourante.unite_montant ?? ""} in ${siteNom(actionCourante.site)}${actionCourante.echeance ? `, to act on before ${dateLongue(actionCourante.echeance)}` : ""}. The document is drafted and waits for your approval.`
                    : ""}
                </p>
                <div className="l-rang l-rang--gauche">
                  <Bouton href={actionCourante ? `/actions/${encodeURIComponent(actionCourante.id)}` : APP}>Open this action</Bouton>
                  <Bouton href={APP} variante="sombre">
                    Read all actions
                  </Bouton>
                </div>
                <p className="l-astuce">Drag or flick the top card. Arrow keys work too.</p>
              </Revele>
            </div>
            <div className="l-pile-actions__deck">
              {actions.length ? (
                <CardStack label="Top actions" onIndexChange={setCarte} className="l-deck">
                  {actions.map((a) => (
                    <div key={a.id} className="l-deck__carte">
                      <div className="l-deck__haut">
                        <Badge size="sm">{a.code_module}</Badge>
                        <span className="l-mono l-gris">{siteNom(a.site)}</span>
                      </div>
                      <p className="l-deck__montant">{euros(a.montant)}</p>
                      <p className="l-deck__client">{a.client_nom}</p>
                      <p className="l-deck__echeance l-mono">{a.echeance ? `Due ${dateLongue(a.echeance)}` : ""}</p>
                    </div>
                  ))}
                </CardStack>
              ) : (
                <div className="l-deck l-deck--vide">{ATTENTE}</div>
              )}
            </div>
          </div>
        </section>

        <Bande />

        {/* FAQ */}
        <section id="faq" className="l-section">
          <div className="l-cadre l-faq">
            <Revele>
              <h2>
                Questions?
                <br />
                Answered.
              </h2>
            </Revele>
            <Accordion className="l-faq__liste" defaultValue={-1}>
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
        </section>

        <Bande />

        {/* Final call to action */}
        <section className="l-section l-final">
          <div className="l-cadre l-final__interieur">
            <div>
              <Revele>
                <h2>
                  Open today's
                  <br />
                  queue.
                </h2>
              </Revele>
              <div className="l-rang">
                <Bouton href={APP}>Open Radar</Bouton>
                <Bouton href="/terrain" variante="sombre">
                  Technician view
                </Bouton>
              </div>
            </div>
            <Gradient className="l-final__visuel" variant="beam" colors={["#0a0a0a", "#8a8a8a", "#fafafa"]} dither={0.45} speed={0.8}>
              <span className="l-final__etiquette l-mono">{meta.data ? `${nombre(meta.data.actions)} actions ready` : ATTENTE}</span>
            </Gradient>
          </div>
        </section>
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
  );
}

/** Quote whose words brighten one by one as it scrolls through the viewport. */
function MotsDefilants({ texte }: { texte: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const mots = texte.split(" ");
  return (
    <span ref={ref} aria-label={texte}>
      {mots.map((m, i) => (
        <MotDefilant key={i} progression={scrollYProgress} debut={i / mots.length} fin={(i + 1) / mots.length}>
          {m}
        </MotDefilant>
      ))}
    </span>
  );
}

function MotDefilant({ children, progression, debut, fin }: { children: string; progression: ReturnType<typeof useScroll>["scrollYProgress"]; debut: number; fin: number }) {
  const [o, setO] = useState(0.18);
  useMotionValueEvent(progression, "change", (v) => setO(0.18 + 0.82 * Math.min(1, Math.max(0, (v - debut) / (fin - debut)))));
  return (
    <span aria-hidden="true" style={{ opacity: o, transition: "opacity .15s linear" }}>
      {children}{" "}
    </span>
  );
}
