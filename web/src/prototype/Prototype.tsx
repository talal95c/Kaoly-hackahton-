/**
 * PROTOTYPE CLIQUABLE DU PARCOURS DE DÉMO · DONNÉES EN DUR.
 * Isolé de l'application (web/src/ecrans/) et de la landing : ne pas fusionner dans main tel quel.
 * Le parcours suit docs/RADAR.md, section 10, sans compteur face au 1 M€ ni carte 3D.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Avatar } from "@/components/fabricui/avatar";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { Gradient, GRADIENT_COLORS } from "@/components/fabricui/gradient";
import { Progress } from "@/components/fabricui/progress";
import { Segmented } from "@/components/fabricui/tabs";
import { toast, Toaster } from "@/components/fabricui/toast";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import {
  ACTIONS,
  BASILIC,
  DATE_DONNEES,
  DEVIS,
  LITIGE,
  MACHINE,
  MODULES,
  OPALE,
  RELANCE,
  RESUME,
  ROLES,
  type Action,
  type Ecran,
  type Module,
  type Role,
} from "./donnees";
import { Carte } from "./Carte";

const SORTIE = [0.23, 1, 0.32, 1] as const;

const PARCOURS: { ecran: Ecran; titre: string }[] = [
  { ecran: "role", titre: "Choisir son rôle" },
  { ecran: "carte", titre: "La carte des clients" },
  { ecran: "file", titre: "La file de lundi" },
  { ecran: "basilic", titre: "Le bon du Bistrot Basilic" },
  { ecran: "client", titre: "L'Hôtel Le Opale" },
  { ecran: "machine", titre: "La chambre froide" },
  { ecran: "devis", titre: "Le devis R404A" },
  { ecran: "relance", titre: "Le recouvrement" },
  { ecran: "envois", titre: "La boîte d'envoi" },
  { ecran: "terrain", titre: "Côté terrain" },
];

type Envoi = { id: string; type: string; a: string; objet: string; montant: string; heure: string; corps: string };

const ENVOIS: Record<string, Omit<Envoi, "heure">> = {
  "LY26-5799": {
    id: "LY26-5799",
    type: "Facture",
    a: "Le Bistrot Basilic Bis 74",
    objet: "Facture du bon LY26-5799 · compresseur du groupe froid cuisine",
    montant: BASILIC.total,
    corps: BASILIC.lignes.map((l) => `${l.libelle} : ${l.montant}`).join("\n") + `\n\nTotal : ${BASILIC.total}`,
  },
  "EQ-207240": {
    id: "EQ-207240",
    type: "Devis",
    a: `${OPALE.contact} · ${OPALE.nom}`,
    objet: `Devis ${DEVIS.numero} · ${DEVIS.objet}`,
    montant: DEVIS.total,
    corps: "Pourquoi maintenant\n\n" + DEVIS.pourquoi.map((p) => `· ${p}`).join("\n") + `\n\nTotal : ${DEVIS.total}`,
  },
  "RESTO-CAMPUS": {
    id: "RESTO-CAMPUS",
    type: "Relance",
    a: "Resto'Campus · 16 restaurants",
    objet: "Relevé des 19 factures restant dues",
    montant: RELANCE.total,
    corps: RELANCE.courriel,
  },
  "FA2026-012299": {
    id: "FA2026-012299",
    type: "Avoir",
    a: LITIGE.client,
    objet: `Avoir sur la facture ${LITIGE.facture}`,
    montant: LITIGE.montant,
    corps: `Bonjour,\n\nVous avez raison : votre contrat Premium couvre cette intervention. La facture ${LITIGE.facture} du ${LITIGE.date} est annulée par l'avoir ci-joint de ${LITIGE.montant}.\n\nToutes nos excuses,\nAnthony Traoré`,
  },
};

/* ---------- petits blocs ---------- */

function Logo({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="l-logo" onClick={onClick} aria-label="Radar, retour au choix du rôle">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="0.5" y="0.5" width="15" height="15" rx="3.5" fill="#fafafa" />
        <circle cx="8" cy="8" r="4.2" fill="none" stroke="#0a0a0a" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="1.4" fill="#0a0a0a" />
      </svg>
      Radar
    </button>
  );
}

/** The landing's pill button, with its rolling label. */
function Pilule({ children, onClick, href, variante = "clair", fleche }: { children: string; onClick?: () => void; href?: string; variante?: "clair" | "sombre"; fleche?: boolean }) {
  const cls = `fui-btn fui-btn--lg l-bouton ${variante === "clair" ? "fui-btn--primary" : "fui-btn--soft"}`;
  const corps = (
    <>
      <span className="l-roule" data-texte={children}>
        <span>{children}</span>
      </span>
      {fleche && <span className="p-fleche">→</span>}
    </>
  );
  return href ? (
    <a href={href} className={cls}>
      {corps}
    </a>
  ) : (
    <button type="button" className={cls} onClick={onClick}>
      {corps}
    </button>
  );
}

function Monte({ children, delai = 0, className = "" }: { children: ReactNode; delai?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.7, delay: delai, ease: SORTIE }}
    >
      {children}
    </motion.div>
  );
}

function Entete({ sur, titre, sous, droite }: { sur: string; titre: string; sous?: ReactNode; droite?: ReactNode }) {
  return (
    <header className="p-entete">
      <div>
        <p className="p-sur l-mono">{sur}</p>
        <h1 className="p-titre">{titre}</h1>
        {sous && <p className="p-sous">{sous}</p>}
      </div>
      {droite && <div className="p-entete__droite">{droite}</div>}
    </header>
  );
}

function Tag({ module }: { module: Module }) {
  return (
    <span className={`p-tag p-tag--${module}`}>
      {MODULES[module].code} · {MODULES[module].nom}
    </span>
  );
}

function Bande() {
  return (
    <div className="l-bande p-bande" aria-hidden="true">
      <i className="l-croix l-croix--hg" />
      <i className="l-croix l-croix--hd" />
      <i className="l-croix l-croix--bg" />
      <i className="l-croix l-croix--bd" />
    </div>
  );
}

function Gestes({ onValider, onModifier, onIgnorer, fait, libelle = "Valider et envoyer" }: { onValider: () => void; onModifier: () => void; onIgnorer: () => void; fait: boolean; libelle?: string }) {
  return (
    <div className="p-gestes">
      {fait ? (
        <Badge variant="success" dot>
          Validée, dans la boîte d'envoi
        </Badge>
      ) : (
        <Pilule onClick={onValider}>{libelle}</Pilule>
      )}
      <Button variant="soft" size="lg" onClick={onModifier}>
        Modifier
      </Button>
      <Button variant="ghost" size="lg" onClick={onIgnorer}>
        Ignorer
      </Button>
    </div>
  );
}

/* ---------- écrans ---------- */

function EcranRole({ onChoisir }: { onChoisir: (r: Role) => void }) {
  return (
    <Gradient variant="silk" colors={GRADIENT_COLORS.blue} dither={0} speed={0.8} className="p-hero">
      <div className="p-hero__contenu">
        <Monte>
          <span className="l-badge">
            <Badge variant="solid">Lundi</Badge>
            <span>Données au {DATE_DONNEES}, Paris et Lyon réunis</span>
          </span>
        </Monte>
        <Monte delai={0.1}>
          <h1 className="p-hero__titre">Qui ouvre Radar ce matin ?</h1>
        </Monte>
        <Monte delai={0.2}>
          <p className="p-hero__sous">Chaque rôle voit la file d'actions qui le concerne, déjà chiffrée et prête à valider.</p>
        </Monte>
        <div className="p-roles">
          {ROLES.map((r, i) => (
            <Monte key={r.id} delai={0.3 + i * 0.07}>
              <button type="button" className="p-role" onClick={() => onChoisir(r)}>
                <span className="p-role__tete">
                  <Avatar name={r.nom} size="md" />
                  <span>
                    <b>{r.nom}</b>
                    <small>{r.poste}</small>
                  </span>
                </span>
                <span className="p-role__phrase">{r.phrase}</span>
                <span className="p-role__aller l-mono">Ouvrir ma file →</span>
              </button>
            </Monte>
          ))}
        </div>
      </div>
    </Gradient>
  );
}

function EcranCarte({ aller }: { aller: (e: Ecran) => void }) {
  return (
    <div className="p-page">
      <Entete
        sur="Le parc, enfin réuni"
        titre="5 259 clients, 28 580 machines."
        sous="Sellsy à Paris, EBP à Lyon, les doublons rapprochés. Chaque point est un client, et les points en couleur ont de l'argent en jeu."
        droite={<Pilule onClick={() => aller("file")} fleche>Voir la file d'actions</Pilule>}
      />
      <Carte aller={aller} />
    </div>
  );
}

function EcranFile({ role, aller, faits, ignores, valider, ignorer }: { role: Role; aller: (e: Ecran) => void; faits: Set<string>; ignores: Set<string>; valider: (id: string) => void; ignorer: (id: string) => void }) {
  const depart = role.modules === "tous" ? "tous" : role.modules[0];
  const [filtre, setFiltre] = useState<string>(depart);
  const visibles = ACTIONS.filter((a) => !ignores.has(a.id) && (filtre === "tous" || a.module === filtre));
  return (
    <div className="p-page">
      <Entete
        sur={`File de ${role.nom.split(" ")[0]} · ${role.poste}`}
        titre="Ce qui rapporte, dans l'ordre."
        sous="Triées par valeur, probabilité et urgence. Chaque action dit quoi faire, pourquoi, combien, et le document est déjà prêt."
      />
      <div className="p-resume">
        {RESUME.map((r) => (
          <div key={r.code} className="p-resume__case">
            <span className="l-mono p-gris">{r.code}</span>
            <strong>{r.valeur}</strong>
            <span>{r.libelle}</span>
            {r.montant && <em>{r.montant}</em>}
          </div>
        ))}
      </div>
      <div className="p-barre">
        <Segmented
          value={filtre}
          onValueChange={setFiltre}
          options={[
            { value: "tous", label: "Tout" },
            { value: "m3", label: "Facturer" },
            { value: "m2", label: "R404A" },
            { value: "m7", label: "Recouvrement" },
          ]}
        />
        <span className="p-gris">{visibles.length} actions prêtes à valider ce matin</span>
      </div>
      <ol className="p-file">
        <AnimatePresence initial={false}>
          {visibles.map((a, i) => (
            <LigneAction key={a.id} a={a} rang={i} fait={faits.has(a.id)} ouvrir={() => aller(a.ecran)} valider={() => valider(a.id)} ignorer={() => ignorer(a.id)} />
          ))}
        </AnimatePresence>
        {visibles.length === 0 && <li className="p-vide">Plus rien dans ce filtre. Les actions ignorées reviennent avec Annuler.</li>}
      </ol>
      <p className="p-note">Et derrière, 289 autres interventions à facturer, 974 relances, 16 renouvellements de décembre.</p>
    </div>
  );
}

function LigneAction({ a, rang, fait, ouvrir, valider, ignorer }: { a: Action; rang: number; fait: boolean; ouvrir: () => void; valider: () => void; ignorer: () => void }) {
  return (
    <motion.li
      layout
      className={`p-ligne ${fait ? "est-faite" : ""}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0, transition: { delay: rang * 0.06, duration: 0.5, ease: SORTIE } }}
      exit={{ opacity: 0, x: -40, transition: { duration: 0.25 } }}
    >
      <button type="button" className="p-ligne__corps" onClick={ouvrir}>
        <span className="p-ligne__haut">
          <Tag module={a.module} />
          <span className="p-gris">{a.site}</span>
        </span>
        <b className="p-ligne__quoi">{a.quoi}</b>
        <span className="p-ligne__client">{a.client}</span>
        <span className="p-gris">{a.pourquoi}</span>
      </button>
      <div className="p-ligne__droite">
        <span className="p-ligne__montant">{a.montant}</span>
        <Badge size="sm" variant={a.urgent ? "danger" : "outline"} dot={a.urgent}>
          {a.echeance}
        </Badge>
        <div className="p-ligne__gestes">
          {fait ? (
            <Badge variant="success" dot>
              Validée
            </Badge>
          ) : (
            <Button size="sm" onClick={valider}>
              Valider
            </Button>
          )}
          <Button size="sm" variant="soft" onClick={ouvrir}>
            Modifier
          </Button>
          <Button size="sm" variant="ghost" onClick={ignorer}>
            Ignorer
          </Button>
        </div>
      </div>
    </motion.li>
  );
}

/** Highlights the words Radar read in the technician's free text. */
function Surligne({ texte, mots }: { texte: string; mots: string[] }) {
  const parts = texte.split(new RegExp(`(${mots.join("|")})`));
  return (
    <>
      {parts.map((p, i) =>
        mots.includes(p) ? (
          <mark key={i} className="p-mark">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function EcranBasilic({ fait, valider, ignorer, aller }: { fait: boolean; valider: () => void; ignorer: () => void; aller: (e: Ecran) => void }) {
  const [edition, setEdition] = useState(false);
  const [note, setNote] = useState("Intervention du 26 novembre sur le groupe froid cuisine.");
  const b = BASILIC;
  return (
    <div className="p-page">
      <Entete
        sur="M3 · Tout facturer"
        titre="1 105 € faits, jamais facturés."
        sous={`${b.client}, ${b.adresse}. Le bon ${b.bon} du ${b.date} n'a aucune facture.`}
        droite={<Compte jours={b.joursRestants} ecoules={b.joursEcoules} limite={b.limite} />}
      />
      <div className="p-deux">
        <Monte className="p-carte">
          <p className="p-carte__titre">Le bon, tel qu'il est arrivé d'EBP</p>
          <dl className="p-champs">
            <div><dt>N° bon</dt><dd className="l-mono">{b.bon}</dd></div>
            <div><dt>Type</dt><dd>{b.type}</dd></div>
            <div><dt>Matériel</dt><dd>« {b.materiel} »</dd></div>
            <div><dt>Tech</dt><dd className="l-mono"><mark className="p-mark">{b.signe}</mark></dd></div>
          </dl>
          <p className="p-observation l-mono">
            <Surligne texte={b.observation} mots={[b.piece]} />
          </p>
          <p className="p-carte__titre p-espace">Qui est « LMA » ? Quatre salariés portent ces initiales.</p>
          <ul className="p-candidats">
            {b.candidats.map((c, i) => (
              <motion.li
                key={c.nom}
                className={c.retenu ? "est-retenu" : ""}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: c.retenu ? 1 : 0.45, x: 0 }}
                transition={{ delay: 0.5 + i * 0.12 }}
              >
                <Avatar name={c.nom} size="sm" />
                <span>
                  <b>{c.nom}</b>
                  <small>{c.poste}</small>
                </span>
                <em>{c.raison}</em>
              </motion.li>
            ))}
          </ul>
        </Monte>
        <Monte delai={0.15} className="p-carte p-carte--doc">
          <p className="p-carte__titre">La facture, calculée ligne par ligne</p>
          <ul className="p-lignes">
            {b.lignes.map((l) => (
              <li key={l.libelle}>
                <span>
                  {l.libelle}
                  <small>{l.detail}</small>
                </span>
                <b>{l.montant}</b>
              </li>
            ))}
          </ul>
          <p className="p-total">
            <span>Total</span>
            <b>{b.total}</b>
          </p>
          {edition ? (
            <label className="p-edition">
              <span className="p-gris">Note sur la facture</span>
              <textarea className="p-textarea" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
              <Button size="sm" variant="soft" onClick={() => setEdition(false)}>
                Enregistrer
              </Button>
            </label>
          ) : (
            <p className="p-gris p-note-doc">{note}</p>
          )}
          <p className="p-regle">Grille 2026 : retour sans déplacement, main-d'œuvre à la demi-heure entamée, une heure minimum, pièces au prix catalogue.</p>
          <Gestes
            fait={fait}
            onValider={() => {
              valider();
              aller("client");
            }}
            onModifier={() => setEdition(true)}
            onIgnorer={ignorer}
          />
        </Monte>
      </div>
    </div>
  );
}

function Compte({ jours, ecoules, limite }: { jours: number; ecoules: number; limite: string }) {
  return (
    <div className="p-compte">
      <span className="p-gris">Règle des 6 semaines</span>
      <strong>{jours} jours</strong>
      <Progress value={(ecoules / 42) * 100} size="sm" />
      <span className="p-gris">Facturable jusqu'au {limite}</span>
    </div>
  );
}

function EcranClient({ aller }: { aller: (e: Ecran) => void }) {
  const o = OPALE;
  return (
    <div className="p-page">
      <Entete
        sur={`Fiche client · ${o.code}`}
        titre={o.nom}
        sous={`${o.segment} · ${o.adresse} · client depuis ${o.depuis} · suivi par ${o.commercial}`}
        droite={
          <div className="p-contact">
            <Avatar name={o.contact} size="md" />
            <span>
              <b>{o.contact}</b>
              <small>{o.courriel}</small>
            </span>
          </div>
        }
      />
      <div className="p-resume p-resume--4">
        {o.chiffres.map((c) => (
          <div key={c.l} className="p-resume__case">
            <strong>{c.v}</strong>
            <span>{c.l}</span>
          </div>
        ))}
      </div>
      <Monte className="p-alerte">
        <Badge variant="danger" dot>
          Visite cette semaine
        </Badge>
        <span>
          {o.prochaineVisite.technicien} passe le {o.prochaineVisite.date}, {o.prochaineVisite.heure}. Le devis peut partir avant, et il le verra sur son téléphone.
        </span>
      </Monte>
      <p className="p-carte__titre p-espace">Les machines du client</p>
      <ul className="p-machines">
        {o.machines.map((m, i) => (
          <motion.li key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
            <button type="button" className={`p-machine ${m.alerte ? "est-alerte" : ""}`} onClick={() => (m.alerte ? aller("machine") : toast({ title: m.type, description: `${m.marque} · mise en service ${m.annee}. Rien à faire pour l'instant.`, kind: "info" }))}>
              <span className="l-mono p-gris">{m.id}</span>
              <b>{m.type}</b>
              <span className="p-gris">{m.marque}</span>
              <span>{m.annee}</span>
              <span className={m.fluide.startsWith("R404A") ? "p-rouge" : "p-gris"}>{m.fluide || "sans fluide"}</span>
              <span className="p-machine__aller">{m.alerte ? "Ouvrir →" : ""}</span>
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function EcranMachine({ aller }: { aller: (e: Ecran) => void }) {
  const m = MACHINE;
  return (
    <div className="p-page">
      <Entete
        sur={`Fiche machine · ${m.id} · ${OPALE.nom}`}
        titre={`${m.type}, ${m.age}.`}
        sous={`${m.marque} · série ${m.serie} · en service depuis ${m.miseEnService} · ${m.emplacement}`}
        droite={<Pilule onClick={() => aller("devis")} fleche>Préparer le devis</Pilule>}
      />
      <div className="p-deux">
        <Monte className="p-carte">
          <p className="p-carte__titre">Le fluide et la loi</p>
          <div className="p-fluide">
            <span className="p-fluide__nom">{m.fluide}</span>
            <dl className="p-champs p-champs--2">
              <div><dt>Charge</dt><dd>{m.charge}</dd></div>
              <div><dt>Équivalent CO2</dt><dd>{m.co2}</dd></div>
              <div><dt>Contrôle d'étanchéité</dt><dd>{m.controle}</dd></div>
              <div><dt>Contrat</dt><dd className="p-rouge">aucun</dd></div>
            </dl>
          </div>
          <div className="p-loi">
            <div className="p-loi__barre">
              <motion.i initial={{ width: 0 }} animate={{ width: "40%" }} transition={{ duration: 1.2, delay: 0.4, ease: SORTIE }} />
            </div>
            <div className="p-loi__dates l-mono">
              <span>1er janv. 2025<small>gaz recyclé seulement</small></span>
              <span className="p-ici">Aujourd'hui</span>
              <span>Fin 2029<small>plus aucun entretien</small></span>
            </div>
          </div>
        </Monte>
        <Monte delai={0.12} className="p-carte">
          <p className="p-carte__titre">6 interventions depuis juillet 2025</p>
          <ol className="p-histoire">
            {m.historique.map((h, i) => (
              <motion.li key={h.date} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.08 }}>
                <span className="l-mono p-gris">{h.date}</span>
                <b>{h.type}</b>
                <span>{h.texte}</span>
              </motion.li>
            ))}
            <li className="p-histoire__prevu">
              <span className="l-mono">3 déc. 2026</span>
              <b>Visite prévue</b>
              <span>{OPALE.prochaineVisite.technicien}, {OPALE.prochaineVisite.heure} ({OPALE.prochaineVisite.ref})</span>
            </li>
          </ol>
        </Monte>
      </div>
    </div>
  );
}

function EcranDevis({ fait, valider, ignorer, aller }: { fait: boolean; valider: () => void; ignorer: () => void; aller: (e: Ecran) => void }) {
  const [edition, setEdition] = useState(false);
  const [intro, setIntro] = useState(`Monsieur ${OPALE.contact.split(" ")[1]}, suite aux interventions de nos techniciens sur votre chambre froide négative, voici notre proposition de remplacement.`);
  return (
    <div className="p-page">
      <Entete sur="M2 · R404A · via M1 Devis" titre="Le devis argumenté, prêt à partir." sous={`Pour ${OPALE.contact}, ${OPALE.nom}. Calé sur les prix que les clients ont déjà signés.`} />
      <div className="p-deux p-deux--doc">
        <Monte className="p-papier">
          <div className="p-papier__tete">
            <span>
              <b>Brévane Froid & Cuisine</b>
              <small>Devis {DEVIS.numero}</small>
            </span>
            <span className="l-mono">1er déc. 2026</span>
          </div>
          <h2>{DEVIS.objet}</h2>
          {edition ? (
            <textarea className="p-textarea p-textarea--clair" value={intro} onChange={(e) => setIntro(e.target.value)} rows={3} />
          ) : (
            <p className="p-papier__intro">{intro}</p>
          )}
          <ul className="p-lignes p-lignes--clair">
            {DEVIS.lignes.map((l) => (
              <li key={l.libelle}>
                <span>{l.libelle}</span>
                <b>{l.montant}</b>
              </li>
            ))}
          </ul>
          <p className="p-total p-total--clair">
            <span>Total</span>
            <b>{DEVIS.total}</b>
          </p>
          <div className="p-pourquoi">
            <h3>Pourquoi maintenant</h3>
            <ul>
              {DEVIS.pourquoi.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </Monte>
        <Monte delai={0.15} className="p-cote">
          <div className="p-carte">
            <p className="p-carte__titre">Le prix</p>
            <p className="p-grand">7 666 €</p>
            <p className="p-gris">{DEVIS.repere}</p>
          </div>
          <div className="p-carte">
            <p className="p-carte__titre">La vitesse compte</p>
            <p className="p-gris">{DEVIS.signature}</p>
          </div>
          <Gestes
            fait={fait}
            onValider={() => {
              valider();
              aller("relance");
            }}
            onModifier={() => setEdition((v) => !v)}
            onIgnorer={ignorer}
          />
          <Button variant="ghost" onClick={() => aller("machine")}>
            ← Revoir la machine
          </Button>
        </Monte>
      </div>
    </div>
  );
}

function EcranRelance({ faits, valider, ignorer, aller }: { faits: Set<string>; valider: (id: string) => void; ignorer: (id: string) => void; aller: (e: Ecran) => void }) {
  const [edition, setEdition] = useState(false);
  const [corps, setCorps] = useState(RELANCE.courriel);
  const r = RELANCE;
  const l = LITIGE;
  return (
    <div className="p-page">
      <Entete
        sur="M7 · Recouvrement"
        titre="978 factures jamais relancées."
        sous="Une seule personne relance les deux sites, une facture à la fois. Radar regroupe par client, vérifie chaque facture, puis rédige."
        droite={<Pilule onClick={() => aller("envois")} fleche>Voir la boîte d'envoi</Pilule>}
      />
      <div className="p-deux">
        <Monte className="p-carte">
          <div className="p-carte__ligne">
            <p className="p-carte__titre">Une chaîne, un seul envoi</p>
            <span className="p-montant">{r.total}</span>
          </div>
          <p className="p-grand">{r.chaine}</p>
          <p className="p-gris">
            {r.factures} factures, {r.sites} restaurants. {r.delai}
          </p>
          <ul className="p-factures l-mono">
            {r.exemples.map((f) => (
              <li key={f.numero}>
                <span>{f.numero}</span>
                <span>{f.site}</span>
                <span className="p-gris">échue le {f.echeance}</span>
                <b>{f.montant}</b>
              </li>
            ))}
            <li className="p-gris">et 14 autres factures</li>
          </ul>
          {edition ? (
            <textarea className="p-textarea" value={corps} onChange={(e) => setCorps(e.target.value)} rows={9} />
          ) : (
            <pre className="p-courriel">{corps}</pre>
          )}
          <Gestes fait={faits.has("RESTO-CAMPUS")} onValider={() => valider("RESTO-CAMPUS")} onModifier={() => setEdition((v) => !v)} onIgnorer={() => ignorer("RESTO-CAMPUS")} libelle="Envoyer la relance" />
        </Monte>
        <Monte delai={0.15} className="p-carte">
          <div className="p-carte__ligne">
            <p className="p-carte__titre">Un litige, réglé avant de relancer</p>
            <span className="p-montant">{l.montant}</span>
          </div>
          <p className="p-grand">{l.client}</p>
          <blockquote className="p-citation">« Je suis sous contrat, pourquoi cette facture ? »</blockquote>
          <ol className="p-verif">
            <li>
              <span className="p-ok">✓</span>
              <span>
                Facture <b className="l-mono">{l.facture}</b> du {l.date}, jamais payée.
              </span>
            </li>
            <li>
              <span className="p-ok">✓</span>
              <span>Contrat {l.contrat}.</span>
            </li>
            <li>
              <span className="p-ok">✓</span>
              <span>{l.regle}</span>
            </li>
            <li className="p-verif__fin">
              <span className="p-ok">→</span>
              <b>{l.decision}</b>
            </li>
          </ol>
          <p className="p-regle">La règle vient des conditions des contrats 2026. Le code la vérifie, l'IA ne fait que rédiger la réponse.</p>
          <Gestes fait={faits.has("FA2026-012299")} onValider={() => valider("FA2026-012299")} onModifier={() => toast({ title: "Montant de l'avoir", description: "Un avoir partiel se règle ici, ligne par ligne.", kind: "info" })} onIgnorer={() => ignorer("FA2026-012299")} libelle="Émettre l'avoir" />
        </Monte>
      </div>
    </div>
  );
}

function EcranEnvois({ envois, aller }: { envois: Envoi[]; aller: (e: Ecran) => void }) {
  const [choisi, setChoisi] = useState(0);
  const e = envois[Math.min(choisi, envois.length - 1)];
  return (
    <div className="p-page">
      <Entete
        sur="Boîte d'envoi de démonstration"
        titre={envois.length ? `${envois.length} documents partis ce matin.` : "Rien n'est encore parti."}
        sous="Le règlement interdit de contacter les personnes des données : chaque envoi arrive ici, et nulle part ailleurs."
        droite={<Pilule onClick={() => aller("terrain")} fleche>Et sur le terrain ?</Pilule>}
      />
      {envois.length === 0 ? (
        <div className="p-carte p-vide-grand">
          <p>Validez une action dans la file : le document arrive ici, prêt à être lu.</p>
          <Pilule onClick={() => aller("file")}>Ouvrir la file</Pilule>
        </div>
      ) : (
        <div className="p-deux p-deux--envois">
          <ul className="p-envois">
            {envois.map((x, i) => (
              <li key={x.id}>
                <button type="button" className={i === choisi ? "est-choisi" : ""} onClick={() => setChoisi(i)}>
                  {i === choisi && <motion.i layoutId="p-envoi-fond" className="p-envois__fond" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                  <span className="p-envois__haut">
                    <Badge size="sm" variant="outline">
                      {x.type}
                    </Badge>
                    <span className="l-mono p-gris">{x.heure}</span>
                  </span>
                  <b>{x.a}</b>
                  <span className="p-gris">{x.montant}</span>
                </button>
              </li>
            ))}
          </ul>
          {e && (
            <AnimatePresence mode="wait">
              <motion.article key={e.id} className="p-carte p-lecture" initial={{ opacity: 0, y: 12, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <p className="p-gris">À : {e.a}</p>
                <h2>{e.objet}</h2>
                <pre className="p-courriel">{e.corps}</pre>
                <Badge variant="success" dot>
                  Déposé dans la boîte de démonstration à {e.heure}
                </Badge>
              </motion.article>
            </AnimatePresence>
          )}
        </div>
      )}
    </div>
  );
}

function EcranTerrain({ envois, recommencer }: { envois: Envoi[]; recommencer: () => void }) {
  return (
    <Gradient variant="silk" colors={GRADIENT_COLORS.blue} dither={0} speed={0.6} className="p-hero p-hero--fin">
      <div className="p-hero__contenu">
        <Monte>
          <span className="l-badge">
            <Badge variant="solid">Jeudi 8 h</Badge>
            <span>Pantin, Hôtel Le Opale Centre 62</span>
          </span>
        </Monte>
        <Monte delai={0.1}>
          <h1 className="p-hero__titre">Et sur le terrain, le technicien le sait déjà.</h1>
        </Monte>
        <Monte delai={0.2}>
          <p className="p-hero__sous">
            Maxime Bourgeois arrive devant la chambre froide. Sur son téléphone, elle est signalée R404A, et le devis est déjà parti. {envois.length > 0 && `Ce matin, ${envois.length} documents ont été validés sans ouvrir Sage ni EBP.`}
          </p>
        </Monte>
        <Monte delai={0.3} className="l-rang">
          <Pilule href="/terrain" fleche>
            Ouvrir la vue technicien
          </Pilule>
          <Pilule onClick={recommencer} variante="sombre">
            Recommencer la démo
          </Pilule>
        </Monte>
      </div>
    </Gradient>
  );
}

/* ---------- la page ---------- */

function lireHash(): Ecran {
  const h = window.location.hash.slice(1) as Ecran;
  return PARCOURS.some((p) => p.ecran === h) ? h : "role";
}

export default function Prototype() {
  const [ecran, setEcran] = useState<Ecran>(lireHash);
  const [role, setRole] = useState<Role>(ROLES[0]);
  const [envois, setEnvois] = useState<Envoi[]>([]);
  const [ignores, setIgnores] = useState<Set<string>>(new Set());
  const faits = useMemo(() => new Set(envois.map((e) => e.id)), [envois]);
  const rang = PARCOURS.findIndex((p) => p.ecran === ecran);

  const aller = useCallback((e: Ecran) => {
    setEcran(e);
    window.history.pushState(null, "", `#${e}`);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const surPop = () => setEcran(lireHash());
    window.addEventListener("popstate", surPop);
    return () => window.removeEventListener("popstate", surPop);
  }, []);

  useEffect(() => {
    const surTouche = (ev: KeyboardEvent) => {
      const cible = ev.target as HTMLElement;
      if (cible.closest("textarea, input")) return;
      if (ev.key === "ArrowRight" && rang < PARCOURS.length - 1) aller(PARCOURS[rang + 1].ecran);
      if (ev.key === "ArrowLeft" && rang > 0) aller(PARCOURS[rang - 1].ecran);
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [rang, aller]);

  const valider = useCallback((id: string) => {
    setEnvois((liste) => {
      if (liste.some((e) => e.id === id)) return liste;
      const heure = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      return [...liste, { ...ENVOIS[id], heure }];
    });
    toast({ title: `${ENVOIS[id].type} ${ENVOIS[id].type === "Devis" || ENVOIS[id].type === "Avoir" ? "validé" : "validée"}`, description: `${ENVOIS[id].a} · ${ENVOIS[id].montant}. Déposée dans la boîte d'envoi.`, kind: "success" });
  }, []);

  const ignorer = useCallback(
    (id: string) => {
      setIgnores((s) => new Set(s).add(id));
      toast({
        title: "Action ignorée",
        description: "Elle sort de la file. Radar ne la reproposera pas.",
        action: {
          label: "Annuler",
          onClick: () =>
            setIgnores((s) => {
              const n = new Set(s);
              n.delete(id);
              return n;
            }),
        },
      });
      if (ecran !== "file") aller("file");
    },
    [aller, ecran],
  );

  const recommencer = () => {
    setEnvois([]);
    setIgnores(new Set());
    aller("role");
  };

  const plein = ecran === "role" || ecran === "terrain";

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider className="l-page p-app">
        <div className="l-annonce">
          <span className="l-annonce__motif" aria-hidden="true" />
          <span>Prototype du parcours de démo · données figées au {DATE_DONNEES}</span>
          <span className="l-annonce__motif" aria-hidden="true" />
        </div>
        <header className="l-nav p-nav">
          <div className="l-nav__fond" />
          <div className="l-cadre l-nav__interieur">
            <Logo onClick={() => aller("role")} />
            <nav className="l-nav__liens" aria-label="Écrans">
              <button type="button" className={ecran === "carte" ? "est-ici" : ""} onClick={() => aller("carte")}>Carte</button>
              <button type="button" className={ecran === "file" ? "est-ici" : ""} onClick={() => aller("file")}>
                File d'actions <span className="l-pastille">{ACTIONS.length - faits.size - ignores.size}</span>
              </button>
              <button type="button" className={ecran === "envois" ? "est-ici" : ""} onClick={() => aller("envois")}>
                Boîte d'envoi <span className="l-pastille">{envois.length}</span>
              </button>
              <a href="/terrain">Terrain</a>
            </nav>
            <button type="button" className="p-qui" onClick={() => aller("role")} aria-label="Changer de rôle">
              <Avatar name={role.nom} size="xs" />
              <span>{role.nom}</span>
            </button>
          </div>
        </header>

        <main className={plein ? "p-main p-main--plein" : "p-main l-cadre"}>
          <AnimatePresence mode="wait">
            <motion.div key={ecran} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10, filter: "blur(6px)" }} transition={{ duration: 0.35, ease: SORTIE }}>
              {ecran === "role" && (
                <EcranRole
                  onChoisir={(r) => {
                    setRole(r);
                    aller("carte");
                  }}
                />
              )}
              {ecran === "carte" && <EcranCarte aller={aller} />}
              {ecran === "file" && <EcranFile role={role} aller={aller} faits={faits} ignores={ignores} valider={valider} ignorer={ignorer} />}
              {ecran === "basilic" && <EcranBasilic fait={faits.has("LY26-5799")} valider={() => valider("LY26-5799")} ignorer={() => ignorer("LY26-5799")} aller={aller} />}
              {ecran === "client" && <EcranClient aller={aller} />}
              {ecran === "machine" && <EcranMachine aller={aller} />}
              {ecran === "devis" && <EcranDevis fait={faits.has("EQ-207240")} valider={() => valider("EQ-207240")} ignorer={() => ignorer("EQ-207240")} aller={aller} />}
              {ecran === "relance" && <EcranRelance faits={faits} valider={valider} ignorer={ignorer} aller={aller} />}
              {ecran === "envois" && <EcranEnvois envois={envois} aller={aller} />}
              {ecran === "terrain" && <EcranTerrain envois={envois} recommencer={recommencer} />}
            </motion.div>
          </AnimatePresence>
        </main>
        {!plein && <Bande />}

        <nav className="p-rail" aria-label="Parcours de démo">
          <button type="button" className="p-rail__fleche" disabled={rang <= 0} onClick={() => aller(PARCOURS[rang - 1].ecran)} aria-label="Étape précédente">
            ←
          </button>
          <ol className="p-rail__points">
            {PARCOURS.map((p, i) => (
              <li key={p.ecran}>
                <button type="button" className={i === rang ? "est-ici" : i < rang ? "est-passe" : ""} onClick={() => aller(p.ecran)} aria-label={`${i + 1}. ${p.titre}`} title={p.titre} />
              </li>
            ))}
          </ol>
          <span className="p-rail__titre">
            <span className="l-mono p-gris">
              {rang + 1}/{PARCOURS.length}
            </span>{" "}
            {PARCOURS[rang]?.titre}
          </span>
          <button type="button" className="p-rail__fleche" disabled={rang >= PARCOURS.length - 1} onClick={() => aller(PARCOURS[rang + 1].ecran)} aria-label="Étape suivante">
            →
          </button>
        </nav>
        <div className="p-toasts">
          <Toaster />
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}
