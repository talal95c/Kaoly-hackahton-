import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/fabricui/button";
import { Gradient, GRADIENT_COLORS } from "@/components/fabricui/gradient";
import { Skeleton } from "@/components/fabricui/skeleton";

type Indicateur = { cle: string; libelle: string; valeur: number; unite: "eur" | "nombre" | "pourcent" | "jours" };
type Module = {
  manifeste: { nom: string; promesse: string };
  indicateurs: Indicateur[];
  montant_detecte: number;
};

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const pct = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

function formater(i: Indicateur): string {
  switch (i.unite) {
    case "eur": return eur.format(i.valeur);
    case "pourcent": return pct.format(i.valeur > 1 ? i.valeur / 100 : i.valeur);
    case "jours": return `${nombre.format(i.valeur)} ${Math.abs(i.valeur) > 1 ? "jours" : "jour"}`;
    default: return nombre.format(i.valeur);
  }
}

const ETAPES = [
  ["Radar lit vos exports tels quels", "Factures, devis, contrats, plannings : aucun nettoyage, aucune saisie préalable."],
  ["Le code calcule chaque euro avec sa preuve", "Chaque montant renvoie aux lignes d'origine qui le justifient."],
  ["L'IA rédige, un contrôleur vérifie", "Relances, devis et courriers sont préparés, puis relus par un second contrôle."],
  ["Vous validez en un clic", "Rien ne part sans vous."],
];

function Carte({ m }: { m?: Module }) {
  return (
    <article className="l-carte">
      {m ? <h3>{m.manifeste.nom}</h3> : <Skeleton width="50%" />}
      {m ? <p className="l-promesse">{m.manifeste.promesse}</p> : <><Skeleton width="100%" /><Skeleton width="80%" /></>}
      <p className="l-montant">{m ? eur.format(m.montant_detecte) : <Skeleton width={120} height={28} shape="block" />}</p>
      <span className="l-etiquette">détectés</span>
      <dl className="l-indic">
        {(m ? m.indicateurs.slice(0, 2) : [undefined, undefined]).map((i, k) => (
          <div key={i?.cle ?? k}>
            <dt>{i ? i.libelle : <Skeleton width="70%" />}</dt>
            <dd>{i ? formater(i) : <Skeleton width={60} />}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

const aller = (url: string) => () => window.location.assign(url);

export default function Landing() {
  const modules = useQuery({
    queryKey: ["landing", "modules"],
    queryFn: async () => {
      const r = await fetch("/api/modules");
      if (!r.ok) throw new Error("indisponible");
      return (await r.json()) as Module[];
    },
  });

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
        </main>
      </Gradient>

      <section className="l-section">
        <h2>Ce que Radar trouve</h2>
        <div className="l-grille">
          {modules.data ? modules.data.map((m) => <Carte key={m.manifeste.nom} m={m} />) : [0, 1, 2].map((k) => <Carte key={k} />)}
        </div>
        {modules.isError && <p className="l-erreur">Les modules ne répondent pas pour le moment.</p>}
      </section>

      <section className="l-section">
        <h2>Comment ça marche</h2>
        <ol className="l-etapes">
          {ETAPES.map(([t, d]) => (
            <li key={t}><h3>{t}</h3><p>{d}</p></li>
          ))}
        </ol>
      </section>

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
        <span>Radar · Brévane Froid & Cuisine</span>
        <nav>
          <a href="/architecture">Architecture</a>
          <a href="https://github.com/talal95c/Kaoly-hackahton-" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </footer>
    </>
  );
}
