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
          ? "Le serveur de démonstration est injoignable. Vérifiez la connexion et réessayez."
          : /not found|method not allowed/i.test(brut)
            ? "Le serveur ne propose pas encore la démo. Réessayez dans un instant."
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
          <Ripple state="thinking" size={16} label="" /> Préparation de la démo…
        </>
      ) : (
        "Démo"
      )}
    </Button>
  );
}

function BoutonTester({ taille = "lg" }: { taille?: "md" | "lg" }) {
  return (
    <Button variant="soft" size={taille} className="l-bouton" onClick={() => quitterDemo("/radar")}>
      Tester le produit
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
    <a href="#haut" className="l-logo" aria-label="Dara, retour en haut">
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
  return <p className="l-erreur l-erreur--bloc">{quoi} n'ont pas pu être chargés. Rechargez la page.</p>;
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
      { v: (m) => nombre(indicateur(m, "m3", "encore_facturables")), l: "interventions faites et encore à facturer" },
      { v: (m) => euros(indicateur(m, "m3", "montant_encore_facturable")), l: "à facturer avant six semaines" },
      { v: (m) => euros(indicateur(m, "m3", "montant_perdu_lyon")), l: "déjà perdus à Lyon, délai dépassé" },
    ],
  },
  {
    module: "m7",
    lignes: [
      { v: (m) => `${decimal(indicateur(m, "m7", "dso"))} j`, l: "de délai réel d'encaissement" },
      { v: (m) => nombre(indicateur(m, "m7", "jamais_relancees")), l: "factures en retard jamais relancées" },
      { v: (m) => euros(indicateur(m, "m7", "montant_jamais_relancees")), l: "qui dorment dans ces factures" },
    ],
  },
  {
    module: "m1",
    lignes: [
      { v: (m) => pourcent(indicateur(m, "m1", "part_devis_rapides")), l: "des devis partent dans les deux jours" },
      { v: (m) => `${decimal(indicateur(m, "m1", "delai_median_envoi"))} j`, l: "de délai médian d'envoi" },
    ],
  },
  {
    module: "m2",
    lignes: [
      { v: (m) => nombre(indicateur(m, "m2", "machines_r404a")), l: "machines au R404A" },
      { v: (m) => nombre(indicateur(m, "m2", "clients_r404a")), l: "clients concernés" },
    ],
  },
];

function Probleme({ modules, erreur }: { modules?: ModuleEtat[]; erreur: boolean }) {
  if (erreur) return <Erreur quoi="Les chiffres des modules" />;
  return (
    <div className="l-cadre l-ecarts">
      {ECARTS.map((e, i) => {
        const m = modules?.find((x) => x.manifeste.id === e.module);
        const entretien = m?.manifeste.entretien;
        if (modules && !m) return null;
        return (
          <Apparait key={e.module} delai={i * 0.05} className="l-ecart">
            <div className="l-ecart__croit">
              <p className="l-etiquette">Ce qu'on nous a dit</p>
              {entretien ? (
                <>
                  <blockquote>« {entretien.citation} »</blockquote>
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
              <p className="l-etiquette">Ce que disent les données</p>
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
      label: "Le technicien",
      content: (
        <div className="l-vue">
          <div className="l-vue__texte">
            <Badge size="sm">Téléphone</Badge>
            <h3>Sa journée, une carte par intervention.</h3>
            <p>
              Il dicte son compte rendu, photographie la plaque de la machine et appuie sur « C'est fait, lance le devis ». Rien
              à ressaisir, aucun bout de papier.
            </p>
          </div>
          <div className="l-telephone" aria-label="Aperçu de la vue technicien">
            <p className="l-telephone__heure">{d ? `${dateLongue(d.date)} · ${d.creneau.replace("-", " – ")}` : <Skeleton width={140} />}</p>
            <div className="l-telephone__carte">
              <b>{d?.client_nom ?? <Skeleton width={160} />}</b>
              <span>{d ? `${d.machine}${d.fluide ? ` · ${d.fluide}` : ""}` : <Skeleton width={120} />}</span>
            </div>
            <div className="l-telephone__micro">
              <Ripple state="listening" size={56} label="" />
              <span>Dictée du compte rendu</span>
            </div>
            <span className="l-telephone__geste">C'est fait, lance le devis</span>
          </div>
        </div>
      ),
    },
    {
      value: "assistante",
      label: "L'assistante",
      content: (
        <div className="l-vue">
          <div className="l-vue__texte">
            <Badge size="sm">Ordinateur</Badge>
            <h3>Une seule conversation, avec Dara.</h3>
            <p>
              Dara y pose ce qui la concerne : le devis que le technicien vient de demander, prêt, avec sa preuve. Elle le relit et
              le valide sans quitter la conversation.
            </p>
          </div>
          <div className="l-conversation" aria-label="Aperçu de la vue assistante">
            <div className="l-bulle">
              <span className="l-bulle__qui">
                <Drape state="speaking" size={22} label="" /> Dara
              </span>
              <p>
                {d ? (
                  <>
                    {d.technicien_nom} vient de finir chez {d.client_nom}. Le devis de remplacement de la {d.machine.toLowerCase()} est prêt.
                  </>
                ) : (
                  <Skeleton width="80%" />
                )}
              </p>
              <span className="l-bulle__actions">
                <span>D'où ça vient</span>
                <span className="est-fort">Valider et envoyer</span>
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      value: "presidente",
      label: "La présidente",
      content: (
        <div className="l-vue">
          <div className="l-vue__texte">
            <Badge size="sm">Ordinateur</Badge>
            <h3>Les insights en haut, un onglet par sujet.</h3>
            <p>
              Ouvrir un insight ajoute un onglet : l'état de chaque devis, le plan de remplacement R404A mois par mois. Le geste du
              technicien et la validation de l'assistante s'y voient en direct.
            </p>
          </div>
          <div className="l-insights" aria-label="Aperçu de la vue présidente">
            {(marches.data?.marches ?? [null, null]).map((m, i) => (
              <div key={m?.module ?? i} className="l-insight">
                <span>{m ? m.libelle : <Skeleton width={150} />}</span>
                <b>{m ? eurosCourts(m.resultat_attendu) : <Skeleton width={70} />}</b>
                <small>{m ? `${nombre(m.actions)} actions prêtes` : ATTENTE}</small>
              </div>
            ))}
          </div>
        </div>
      ),
    },
  ];
  return (
    <div className="l-cadre l-vues">
      <Tabs label="Les trois vues" items={items} />
      <p className="l-note">Les trois vues lisent le même journal : le geste de l'un devient l'information de l'autre, sans rechargement.</p>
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
        <p className="l-etiquette">Marché 1</p>
        <h3>Les devis qui partent trop tard</h3>
        {devis.data?.citation && <blockquote>« {devis.data.citation.citation} »</blockquote>}
        {devis.erreur ? (
          <Erreur quoi="Les mesures des devis" />
        ) : (
          <>
            <div className="l-graphe">
              {mes?.signature_rapide_pct != null && mes.signature_lente_pct != null ? (
                <BarChart
                  labels={["Envoyé en 2 jours ou moins", "Envoyé plus tard"]}
                  values={[mes.signature_rapide_pct, mes.signature_lente_pct]}
                  name="Devis signés"
                  format={(v) => pourcent(v)}
                  axis={(v) => `${nombre(v)} %`}
                  color="#4a9bff"
                  title="Part des devis signés selon le délai d'envoi"
                />
              ) : (
                <Skeleton shape="block" height={220} />
              )}
            </div>
            <div className="l-stats">
              <Chiffre valeur={pourcent(mes?.part_devis_rapides_pct)} libelle="partent dans les deux jours" />
              <Chiffre valeur={`${decimal(mes?.delai_median_envoi_jours)} j`} libelle="de délai médian d'envoi" />
              <Chiffre
                valeur={eurosCourts(m1?.resultat_attendu)}
                libelle={`de marge attendue sur ${nombre(m1?.actions)} devis`}
                tip={dara(marches.data?.definition)}
              />
            </div>
            <p className="l-note">Dara transforme la fin d'intervention en devis prêt à valider le jour même.</p>
          </>
        )}
      </Apparait>

      <Apparait className="l-marche" delai={0.08}>
        <p className="l-etiquette">Marché 2</p>
        <h3>Le R404A, un marché qui vient tout seul</h3>
        <blockquote>« Ce marché, on ne va pas le chercher. C'est une loi qui l'apporte. »</blockquote>
        {r404a.erreur ? (
          <Erreur quoi="Les chiffres du R404A" />
        ) : (
          <>
            <div className="l-echeance">
              <span>Plus aucune recharge après le</span>
              <b>{r ? dateLongue(r.fin_entretien) : <Skeleton width={160} />}</b>
              {reglement && (
                <a href={reglement.url} target="_blank" rel="noreferrer">
                  {reglement.libelle} ↗
                </a>
              )}
            </div>
            <div className="l-stats l-stats--quatre">
              <Chiffre valeur={nombre(r?.machines_r404a)} libelle="machines au R404A" />
              <Chiffre valeur={nombre(r?.clients_r404a)} libelle="clients concernés" />
              <Chiffre valeur={nombre(r?.machines_pannes)} libelle="déjà 3 pannes ou plus en 24 mois" />
              <Chiffre valeur={nombre(r?.tournees.total)} libelle="sur les tournées de la semaine" />
            </div>
            <div className="l-stats">
              <Chiffre valeur={eurosCourts(m2?.resultat_attendu)} libelle={`de marge attendue sur ${nombre(m2?.actions)} remplacements`} tip={dara(marches.data?.definition)} />
            </div>
            <p className="l-note">Dara localise le parc, repère les machines déjà sur les tournées et prépare pour chaque client la proposition, deux créneaux et le script d'appel.</p>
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
        <p className="l-etiquette">Abonnement</p>
        <p className="l-prix">
          {euros(OFFRE.prixMensuel)} <span>par mois</span>
        </p>
        <ul className="l-coches">
          <li>Sans engagement, résiliable chaque mois</li>
          <li>Soit {euros(annuel)} par an : la présidente peut le signer seule</li>
          <li>Les deux agences, les trois vues, tous les modules</li>
        </ul>
        <div className="l-garantie">
          <Badge variant="success" dot>
            Garantie
          </Badge>
          <p>
            Si Dara n'a pas fait émettre au moins {euros(OFFRE.garantieMontant)} de factures oubliées dans les {OFFRE.garantieJours} premiers jours,
            le mois n'est pas facturé.
          </p>
        </div>
        <Appels demo={demo} />
      </Apparait>
      <Apparait className="l-offre__retour" delai={0.08}>
        <p className="l-etiquette">Le retour, calculé sur les données de Brévane</p>
        <div className="l-retour">
          <strong>{multiple != null ? `× ${decimal(multiple)}` : ATTENTE}</strong>
          <span>
            le prix annuel, rien qu'avec les devis qui partent à temps : {eurosCourts(devis)} de marge attendue pour {euros(annuel)} d'abonnement. Le
            R404A vient en plus.
          </span>
        </div>
        <div className="l-retour">
          <strong>{moisCouverts != null ? `${nombre(Math.floor(moisCouverts))} mois` : ATTENTE}</strong>
          <span>d'abonnement couverts par les seules factures oubliées déjà repérées ({euros(oubliees)}).</span>
        </div>
        <div className="l-retour">
          <strong>{foisGarantie != null ? `× ${decimal(foisGarantie)}` : ATTENTE}</strong>
          <span>le seuil de la garantie : ces factures oubliées existent déjà dans les exports.</span>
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
      <span>{e ? `entre ${eurosCourts(e.bas)} et ${eurosCourts(e.haut)}` : ATTENTE}</span>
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
  if (echelles.erreur) return <Erreur quoi="Les ordres de grandeur" />;
  const d = echelles.data;
  return (
    <div className="l-cadre">
      <div className="l-echelons">
        <Echelon e={d?.breve} compte={d ? `${nombre(d.breve.machines)} machines chez ${nombre(d.breve.clients)} clients` : ATTENTE} />
        <Echelon e={d?.france} compte={d ? `${nombre(d.france.etablissements)} établissements comparables` : ATTENTE} />
        <Echelon e={d?.europe} compte={d ? `${nombre(d.europe.etablissements)} entreprises de restauration` : ATTENTE} />
      </div>
      <div className="l-methode">
        <Accordion defaultValue={-1}>
          <AccordionItem title="D'où viennent ces ordres de grandeur ?">
            <p>{d ? `C'est une ${d.nature}. ${d.methode}` : ATTENTE}</p>
          </AccordionItem>
          <AccordionItem title="Et après le froid ?">
            <p>
              Un module est un dossier : passer à un autre métier de la maintenance, c'est écrire de nouvelles règles, pas un nouveau produit. Les
              entreprises en procédure de sauvegarde doivent prouver un redressement sans pouvoir embaucher, comme Brévane : le prescripteur devient
              l'administrateur judiciaire.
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
      { id: "demo", label: "Lancer la démo", icon: "fleche", words: "demo scenario" },
      { id: "tester", label: "Tester le produit", icon: "fleche", words: "application parcours libre" },
      { id: "architecture", label: "Architecture", icon: "fleche", href: "/architecture", words: "schema technique" },
    ],
  },
  {
    name: "Sur cette page",
    items: [
      { id: "probleme", label: "Le problème", icon: "diese", href: "#probleme", words: "ecart croyances donnees" },
      { id: "vues", label: "Les trois vues", icon: "diese", href: "#vues", words: "technicien assistante presidente" },
      { id: "marches", label: "Les deux marchés", icon: "diese", href: "#marches", words: "devis r404a" },
      { id: "offre", label: "L'offre", icon: "diese", href: "#offre", words: "prix garantie" },
      { id: "au-dela", label: "Au-delà de Brévane", icon: "diese", href: "#au-dela", words: "france europe" },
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
          <span>{meta.data ? `Données de Brévane arrêtées au ${dateLongue(meta.data.date_reference)}` : "Dara pour Brévane Froid & Cuisine"}</span>
          <span className="l-annonce__motif" aria-hidden="true" />
        </div>

        <header className="l-nav">
          <FondNav />
          <div className="l-cadre l-nav__interieur">
            <Logo />
            <nav className="l-nav__liens" aria-label="Sections">
              <a href="#probleme">Le problème</a>
              <a href="#vues">Trois vues</a>
              <a href="#marches">Deux marchés</a>
              <a href="#offre">L'offre</a>
              <a href="#au-dela">Au-delà</a>
            </nav>
            <div className="l-nav__droite">
              <CommandMenu
                groups={COMMANDES}
                icons={ICONES}
                triggerLabel="Rechercher"
                placeholder="Aller à…"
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
                    <span>Brévane Froid & Cuisine · Paris et Lyon</span>
                  </span>
                </Apparait>
                <Apparait delai={0.05} className="l-hero__citation">
                  {citation ? (
                    <blockquote>
                      « {citation.citation} »<cite>{citation.qui}</cite>
                    </blockquote>
                  ) : resume.erreur ? null : (
                    <div className="l-hero__attente">
                      <Skeleton width="80%" />
                      <Skeleton width="50%" />
                    </div>
                  )}
                </Apparait>
                <TitreMots niveau="h1" lignes={["Ses données disent", "le contraire."]} delai={0.15} />
                <Apparait delai={0.5}>
                  <p className="l-hero__sous">Dara a lu toute l'entreprise : il prépare la journée de chacun et il remarque ce que personne n'avait vu.</p>
                </Apparait>
                <Apparait delai={0.6} className="l-hero__chiffre">
                  <strong data-tip={dara(marches.data?.definition) || undefined}>
                    {marches.erreur ? ATTENTE : <Compteur valeur={marches.data?.total} format={euros} />}
                  </strong>
                  <span>
                    de marge attendue sur les {nombre(actionsMarches)} devis que Dara a déjà préparés : devis en retard et remplacements R404A.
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
            sur="Le problème"
            titre={["Ce que l'équipe croit,", "ce que les données disent."]}
            intro="Brévane ne manque pas de clients. Elle perd de l'argent parce que personne n'a le temps de faire le suivi. Dans les entretiens, chacun le sent ; dans les exports, on le mesure."
          >
            <Probleme modules={modules.data} erreur={modules.erreur} />
          </Section>

          <Section
            id="vues"
            sur="Le produit"
            titre={["Trois vues,", "un collègue qui a tout lu."]}
            intro="Pas de tableau de bord de plus : un assistant conversationnel. Les modules travaillent en arrière-plan, chacun voit ce qui le concerne."
          >
            <Vues devis={devis} marches={marches} />
          </Section>

          <Section id="marches" sur="Deux marchés" titre={["Ce que personne", "n'avait chiffré."]}>
            <Marches devis={devis} r404a={r404a} marches={marches} echelles={echelles} />
          </Section>

          <Section id="offre" sur="L'offre" titre={["Payé par les factures", "qu'on avait oubliées."]}>
            <Offre marches={marches} modules={modules.data} demo={demo} />
          </Section>

          <Section
            id="au-dela"
            sur="Au-delà de Brévane"
            titre={["La même échéance,", "partout en Europe."]}
            intro="La valeur de remplacement du parc R404A, de Brévane à l'Union européenne. Un ordre de grandeur, avec ses sources."
          >
            <AuDela echelles={echelles} />
          </Section>

          <Section id="questions" sur="Questions" titre={["Le code calcule,", "l'IA rédige."]}>
            <div className="l-cadre l-faq">
              <Accordion defaultValue={-1}>
                {[
                  {
                    q: "D'où viennent les chiffres ?",
                    r: "Des exports bruts des deux agences, lus par Dara à chaque exécution. Chaque euro renvoie à sa ligne de données : fichier source, lignes, règle appliquée, visibles sous « D'où ça vient ».",
                  },
                  {
                    q: "Que fait l'IA, exactement ?",
                    r: "Elle rédige les documents à partir des faits calculés par le code, et un contrôleur vérifie chaque nombre avant affichage. Les prix et les règles sont appliqués par le code, jamais par le modèle.",
                  },
                  {
                    q: "Est-ce que quelque chose part tout seul ?",
                    r: "Non. Chaque devis, facture ou relance attend la validation d'une personne. Dans la démo, rien n'est envoyé aux personnes présentes dans les données.",
                  },
                  {
                    q: "Faut-il changer d'outils ?",
                    r: "Non. Dara lit les exports tels qu'ils sont, ceux de Paris comme ceux de Lyon, et n'a rien remplacé.",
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
                On n'a pas construit un tableau de bord de plus. On a donné à chaque personne de Brévane un collègue qui a déjà tout lu.
              </p>
              <Appels demo={demo} />
            </div>
          </section>
        </main>

        <footer className="l-pied">
          <div className="l-cadre l-pied__haut">
            <Logo />
            <nav className="l-pied__liens" aria-label="Pied de page">
              <a href="#probleme">Le problème</a>
              <a href="#vues">Trois vues</a>
              <a href="#marches">Deux marchés</a>
              <a href="#offre">L'offre</a>
              <a href="/architecture">Architecture</a>
            </nav>
          </div>
          <div className="l-cadre l-pied__bas">
            <span>Équipe DARA · Kaoly Hackathon 2026</span>
            <span>Brévane Froid & Cuisine est une entreprise fictive ; ses données sont celles du hackathon.</span>
          </div>
        </footer>
      </TooltipProvider>
    </MotionConfig>
  );
}
