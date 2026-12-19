import { useMemo, useState, type ReactNode } from "react";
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
import { Arbre, Balayage, ChampDePoints, Escalier, Fenetre, Orbite, Pile } from "./visuels";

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

/* ---------- small building blocks ---------- */

function Bouton({ href, children, variante = "clair", fleche }: { href: string; children: string; variante?: "clair" | "sombre"; fleche?: boolean }) {
  return (
    <a href={href} className={`l-bouton l-bouton--${variante}`}>
      <span className="l-roule" data-texte={children}>
        <span>{children}</span>
      </span>
      {fleche && <span className="l-bouton__fleche">→</span>}
    </a>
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

function TitreSection({ children }: { children: ReactNode }) {
  return (
    <div className="l-titre-section">
      <h2>{children}</h2>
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

/* ---------- page ---------- */

export default function Landing() {
  const meta = useMeta();
  const modules = useModules();
  const executions = useExecutions();
  const top = useActions("?tri=montant&taille=6");
  const [site, setSite] = useState<"paris" | "lyon">("paris");
  const parSite = useActions(`?site=${site}&taille=1`);
  const [onglet, setOnglet] = useState(0);
  const [faq, setFaq] = useState<number | null>(null);
  const [racine, setRacine] = useState(0);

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
  const montantsStatut = STATUTS.map((s) => parStatut.find((t) => t.cle === s.cle)?.montant ?? 0);
  const actions = top.data?.elements ?? [];
  const moduleOnglet = modsTries[onglet] ?? modsTries[0];

  const totalSite = parSite.data;

  return (
    <div className="l-page" id="haut">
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
          <Bouton href={APP}>Open Radar</Bouton>
        </div>
      </header>

      <main>
        {/* Hero */}
        <Section className="l-hero">
          <ChampDePoints />
          <div className="l-hero__contenu">
            <a className="l-badge" href="#resultats">
              <span className="l-badge__tag">New</span>
              <span>
                {premier
                  ? `${premier.manifeste.code} found ${nombre(premier.actions)} actions worth ${eurosCourts(premier.montant_detecte)}`
                  : "Reading Paris and Lyon data"}
              </span>
              <span className="l-badge__chevron" aria-hidden="true">›</span>
            </a>
            <h1>
              We find the money
              <br />
              you already earned.
            </h1>
            <p className="l-hero__sous">
              <span>Radar reads every job, invoice and quote,</span>
              <span>then prepares the action that recovers it.</span>
            </p>
            <div className="l-rang">
              <Bouton href={APP}>Open the queue</Bouton>
              <Bouton href="#methode" variante="sombre">
                How it works
              </Bouton>
            </div>
          </div>
        </Section>

        {/* Live figures strip (in place of a logo wall) */}
        <div className="l-cadre l-chiffres">
          {[
            { v: nombre(meta.data?.clients), l: "customers" },
            { v: nombre(meta.data?.machines), l: "machines" },
            { v: nombre(aValider || meta.data?.actions), l: "actions to approve" },
            { v: eurosCourts(modules.data ? detecte : undefined), l: "detected" },
          ].map((c) => (
            <div key={c.l} className="l-chiffres__case">
              <strong>{c.v}</strong>
              <span>{c.l}</span>
            </div>
          ))}
        </div>

        <Bande />

        {/* What Radar catches */}
        <Section id="modules">
          <TitreSection>What Radar catches</TitreSection>
          <div className="l-cadre l-grille2">
            <article className="l-carte">
              <div className="l-illus">
                <div className="l-onglets-pile">
                  <span>Paris</span>
                  <span className="est-devant">Lyon</span>
                  <span>Contracts</span>
                </div>
                <div className="l-analyse">
                  <span className="l-tourne" aria-hidden="true" /> Analyzing…
                  <small className="l-mono">{lignesLues != null ? `${nombre(lignesLues)} rows` : ATTENTE}</small>
                </div>
              </div>
              <Legende fort="Billing audits.">Every job is checked against the price grid and the contract in force that day.</Legende>
            </article>

            <article className="l-carte">
              <div className="l-illus">
                <Fenetre titre="Assign action to…" droite={<kbd>⌘ + A</kbd>}>
                  <ul className="l-menu">
                    {(actions.length ? actions.slice(0, 3) : [null, null, null]).map((a, i) => (
                      <li key={a?.id ?? i} className={i === 0 ? "est-choisi" : ""}>
                        <span className="l-menu__icone">{i === 0 ? "↗" : "✓"}</span>
                        <span className="l-menu__nom">{a ? a.client_nom : ATTENTE}</span>
                        <span className="l-menu__tag">{a ? euros(a.montant) : ATTENTE}</span>
                      </li>
                    ))}
                  </ul>
                </Fenetre>
              </div>
              <Legende fort="Action queue.">Each line is an action with an amount, a deadline and an owner, sorted by value.</Legende>
            </article>

            <article className="l-carte">
              <div className="l-illus">
                <div className="l-appel">
                  <div className="l-appel__tete">
                    <span>What they said</span>
                    <span className="l-mono l-gris">CEO interview</span>
                  </div>
                  <p className="l-appel__citation">"I'm sure we bill everything we do."</p>
                  <div className="l-appel__ia">
                    <span>✦ Radar</span>
                    <p>
                      {premier
                        ? `${nombre(premier.actions)} jobs done and never invoiced, ${euros(premier.montant_detecte)} in total.`
                        : ATTENTE}
                    </p>
                  </div>
                </div>
              </div>
              <Legende fort="Proof attached.">Every action carries the data rows that justify it, down to the line of the export.</Legende>
            </article>

            <article className="l-carte">
              <div className="l-illus">
                <Orbite noeuds={CODES.map((c) => ({ code: c.toUpperCase(), actif: actifs.has(c) }))} />
              </div>
              <Legende fort="Seven agents.">Quotes, R404A, billing, leak checks, contracts, warranties and collections, each with its own rules.</Legende>
            </article>
          </div>
        </Section>

        <Bande />

        {/* Process */}
        <Section id="methode">
          <TitreSection>A 3-step process</TitreSection>
          <div className="l-cadre l-grille3">
            <article className="l-etape">
              <div className="l-illus l-illus--bas">
                <Balayage blips={actions.length || 0} />
              </div>
              <Legende fort="Detect.">Radar joins Paris and Lyon, then scans every customer and machine for money left behind.</Legende>
            </article>
            <article className="l-etape">
              <div className="l-illus l-illus--bas">
                <Fenetre titre={<span className="l-mono">{actions[0] ? `${actions[0].id.split(":")[1] ?? actions[0].id}.pdf` : "document.pdf"}</span>}>
                  <div className="l-grille-dessin">
                    <span className="l-construit l-mono">
                      <i aria-hidden="true">⠿</i> Drafting
                    </span>
                  </div>
                </Fenetre>
              </div>
              <Legende fort="Prepare.">The invoice, quote, reminder or warranty claim is drafted from real figures, ready to send.</Legende>
            </article>
            <article className="l-etape">
              <div className="l-illus l-illus--bas">
                <div className="l-tendance">
                  <span className="l-tendance__pastille">{eurosCourts(top.data ? encaisse : undefined)}</span>
                  <span>collected so far</span>
                </div>
                <Escalier valeurs={montantsStatut} libelles={STATUTS.map((s) => s.libelle)} />
              </div>
              <Legende fort="Recover.">Your team approves in one click. Radar follows each action until it is paid or signed.</Legende>
            </article>
          </div>
        </Section>

        <Bande />

        {/* Results */}
        <Section id="resultats">
          <TitreSection>Results</TitreSection>
          <div className="l-cadre l-resultats">
            <div className="l-segment" role="tablist" aria-label="Modules">
              {(modsTries.length ? modsTries : [null]).map((m, i) => (
                <button
                  key={m?.manifeste.id ?? i}
                  role="tab"
                  aria-selected={onglet === i}
                  className={onglet === i ? "est-actif" : ""}
                  onClick={() => setOnglet(i)}
                  disabled={!m}
                >
                  {m ? `${m.manifeste.code} ${MODULES_EN[m.manifeste.id]?.nom ?? m.manifeste.nom}` : "Loading"}
                </button>
              ))}
            </div>
            <p className="l-phrase">
              {moduleOnglet ? (
                <>
                  <span className="l-marque">{moduleOnglet.manifeste.code}</span> found{" "}
                  <b>{nombre(moduleOnglet.actions)} actions</b> worth <b>{euros(moduleOnglet.montant_detecte)}</b>.{" "}
                  {nombre(moduleOnglet.a_valider)} wait for approval, <b>{euros(moduleOnglet.montant_valide)}</b> approved,{" "}
                  <b>{euros(moduleOnglet.montant_encaisse)}</b> collected.
                </>
              ) : (
                <>Radar results appear here as soon as the engine answers.</>
              )}
            </p>
            <Bouton href={APP} variante="sombre">
              Open the queue
            </Bouton>
          </div>
        </Section>

        <Bande />

        {/* Safety */}
        <Section id="garde-fous">
          <div className="l-cadre l-securite">
            <div className="l-securite__gauche">
              <h2>
                Safe
                <br />
                by design.
              </h2>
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
            <div className="l-securite__droite" aria-hidden="true">
              <Pile />
            </div>
          </div>
        </Section>

        <Bande />

        {/* Roles (pricing-style cards) */}
        <Section id="roles">
          <TitreSection>One queue per role</TitreSection>
          <div className="l-bascule-zone">
            <div className="l-segment l-segment--petit" role="tablist" aria-label="Site">
              {(["paris", "lyon"] as const).map((s) => (
                <button key={s} role="tab" aria-selected={site === s} className={site === s ? "est-actif" : ""} onClick={() => setSite(s)}>
                  {s === "paris" ? "Paris" : "Lyon"}
                </button>
              ))}
            </div>
          </div>
          <div className="l-cadre l-grille3 l-tarifs">
            {[
              {
                role: "CEO",
                chiffre: euros(totalSite?.montant_total),
                unite: `/ ${site === "paris" ? "Paris" : "Lyon"}`,
                points: ["Money detected, signed and collected", "Progress against the court plan", "Where the company loses money", "What to do on Monday", "One number per module"],
                clair: true,
              },
              {
                role: "Finance",
                chiffre: nombre(totalSite?.total),
                unite: "actions",
                points: ["Forgotten invoices before six weeks", "Errors caught before sending", "Reminders sorted by value", "Every amount with its proof", "Collected status tracked"],
              },
              {
                role: "Sales admin",
                chiffre: "1 click",
                unite: "to approve",
                points: ["Quotes pre-filled from signed prices", "Sent the same day", "Automatic follow-up", "Warranty claims ready", "Contract renewals queued"],
              },
            ].map((c) => (
              <article key={c.role} className="l-tarif">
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
              </article>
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
              <h2>
                Rooted in
                <br />
                your data
              </h2>
              <ul className="l-accordeon">
                {[
                  { t: "Sources", d: "Paris and Lyon exports joined into one view: Sellsy, Sage 100, EBP, Aircall and Teams. No migration." },
                  { t: "Rules", d: "The 2026 price grid, contract terms, manufacturer warranties and refrigerant law, applied line by line." },
                  { t: "Agents", d: "Seven modules scan the base and turn each finding into an action with an amount and a document." },
                ].map((r, i) => (
                  <li key={r.t} className={racine === i ? "est-ouvert" : ""}>
                    <button onClick={() => setRacine(i)} aria-expanded={racine === i}>
                      {r.t}
                    </button>
                    {racine === i && <p>{r.d}</p>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="l-racines__droite">
              <Arbre sources={sources} />
            </div>
          </div>

          {/* Quote */}
          <div className="l-cadre l-avis">
            <h2>
              What they
              <br />
              told us
            </h2>
            <figure>
              <blockquote>
                “I want someone to tell me where we lose money, with a number, and what I should do on Monday.”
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
          </div>
          <div className="l-cadre l-sources">
            {["Sellsy", "Sage 100", "EBP", "Aircall", "Teams"].map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </Section>

        <Bande />

        {/* Top actions (cases) */}
        <Section id="actions">
          <TitreSection>Today's top actions</TitreSection>
          <div className="l-cadre l-grille3 l-cas">
            {(actions.length ? actions.slice(0, 3) : [null, null, null]).map((a, i) => (
              <a key={a?.id ?? i} className="l-cas__carte" href={a ? `/actions/${encodeURIComponent(a.id)}` : APP}>
                <span className="l-cas__montant">{a ? euros(a.montant) : ATTENTE}</span>
                <span className="l-cas__nom">{a ? a.client_nom : ATTENTE}</span>
                <span className="l-mono l-gris">{a ? `${a.code_module} · ${a.site === "paris" ? "Paris" : "Lyon"}` : ""}</span>
              </a>
            ))}
          </div>
          <div className="l-cadre l-ligne-cta">
            <a href={APP} className="l-lien">
              Read all actions →
            </a>
            <Bouton href={APP}>Read all actions</Bouton>
          </div>
        </Section>

        <Bande />

        {/* FAQ */}
        <Section id="faq">
          <div className="l-cadre l-faq">
            <h2>
              Questions?
              <br />
              Answered.
            </h2>
            <ul>
              {[
                { q: "Where do the numbers come from?", r: "From the raw Paris and Lyon exports, read by Radar on every run. Each amount links back to the rows that justify it." },
                { q: "Does anything get sent automatically?", r: "No. At first every document waits for a person to approve it. A module can switch to automatic later, one at a time." },
                { q: "Do we need to change our tools?", r: "No. Radar reads the exports of Sellsy, Sage 100, EBP, Aircall and Teams as they are, and adds no software for technicians." },
                { q: "What does the AI actually do?", r: "It reads free text, matches messy records and drafts in French. Prices and rules are applied by code, not by the model." },
                { q: "How fast does it pay off?", r: "Forgotten invoices are cash within weeks. Quotes sent the same day sign more often from the first month." },
              ].map((f, i) => (
                <li key={f.q} className={faq === i ? "est-ouvert" : ""}>
                  <button onClick={() => setFaq(faq === i ? null : i)} aria-expanded={faq === i}>
                    <span>{f.q}</span>
                    <span className="l-chevron" aria-hidden="true">⌄</span>
                  </button>
                  <div className="l-faq__reponse">
                    <p>{f.r}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Bande />

        {/* Final call to action */}
        <Section className="l-final">
          <div className="l-cadre l-final__interieur">
            <div>
              <h2>
                Open today's
                <br />
                queue.
              </h2>
              <div className="l-rang">
                <Bouton href={APP}>Open Radar</Bouton>
                <Bouton href="/terrain" variante="sombre">
                  Technician view
                </Bouton>
              </div>
            </div>
            <div className="l-final__visuel">
              <ChampDePoints masque="colonne" />
            </div>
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
    </div>
  );
}
