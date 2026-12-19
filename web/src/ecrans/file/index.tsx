import { useDeferredValue, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { messageErreur } from "../../api/client";
import { useAction, useActions, useDecision, useMeta, useModifierDocument, useModules } from "../../api/hooks";
import type { ActionResume, FiltresActions, Statut, Tri, VerbeAction } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import {
  Bouton,
  Champ,
  ChampRecherche,
  CodeModule,
  EnTetePage,
  EtatErreur,
  EtatVide,
  Etiquette,
  EtiquetteStatut,
  Icone,
  Montant,
  Selecteur,
  Squelette,
  SqueletteLignes,
  ZoneTexte,
  classes,
  useToast,
} from "../../design";
import {
  formatDate,
  formatDelai,
  formatMontant,
  formatMontantCourt,
  formatNombre,
  formatPourcent,
  joursAvant,
  libelleNature,
  libelleOrigineCourte,
  libelleSite,
  libelleTypeDocument,
  pluriel,
} from "../../format";
import { lireRole, memoriserRole, modulesDuRole, trouverRole } from "../accueil/roles";
import "./styles.css";

export const ecran: DefinitionEcran = { chemin: "/file", titre: "Action queue", ordre: 10, navigation: "bureau", icone: "file" };

/** La fiche complète d'une action (écran 2). */
export const cheminFiche = (id: string) => `/actions/${encodeURIComponent(id)}`;

const TAILLE = 25;
const STATUTS: { id: string; libelle: string }[] = [
  { id: "a_valider", libelle: "To review" },
  { id: "deposee", libelle: "In outbox" },
  { id: "encaissee", libelle: "Paid" },
  { id: "ignoree", libelle: "Dismissed" },
  { id: "toutes", libelle: "All" },
];

const MESSAGES: Partial<Record<VerbeAction, string>> = {
  valider: "Approved: the document is in the demo outbox.",
  ignorer: "Action dismissed. You can restore it from the Dismissed tab.",
  retablir: "Action moved back to review.",
  encaisser: "Marked as paid.",
};

function lireFiltres(p: URLSearchParams) {
  const tri = p.get("tri");
  return {
    module: p.get("module") ?? "",
    site: p.get("site") ?? "",
    statut: p.get("statut") ?? "a_valider",
    q: p.get("q") ?? "",
    tri: (tri === "montant" || tri === "echeance" ? tri : "score") as Tri,
    page: Math.max(1, Number(p.get("page")) || 1),
    choisie: p.get("action") ?? "",
  };
}

/* ------------------------------------------------------------ décisions */

function useDecider(id: string) {
  const decision = useDecision(id);
  const toast = useToast();
  const [enCours, setEnCours] = useState<VerbeAction | null>(null);
  const decider = (verbe: VerbeAction) => {
    setEnCours(verbe);
    decision.mutate(verbe, {
      onSuccess: () => toast(MESSAGES[verbe] ?? "Done."),
      onError: (e) => toast(messageErreur(e), "erreur"),
      onSettled: () => setEnCours(null),
    });
  };
  return { decider, enCours };
}

function BoutonsDecision({ id, statut, compact, onModifier }: { id: string; statut: Statut; compact?: boolean; onModifier?: () => void }) {
  const { decider, enCours } = useDecider(id);
  const occupe = enCours !== null;
  if (statut === "a_valider") {
    return (
      <div className={classes("fb-decision", compact && "fb-decision--compact")}>
        <Bouton variante="principal" icone="coche" chargement={enCours === "valider"} disabled={occupe} onClick={() => decider("valider")}>
          Approve
        </Bouton>
        {onModifier ? (
          <Bouton icone="crayon" disabled={occupe} onClick={onModifier}>
            Edit
          </Bouton>
        ) : null}
        <Bouton variante="discret" icone="ignorer" chargement={enCours === "ignorer"} disabled={occupe} onClick={() => decider("ignorer")}>
          Dismiss
        </Bouton>
      </div>
    );
  }
  return (
    <div className={classes("fb-decision", compact && "fb-decision--compact")}>
      {statut === "deposee" || statut === "validee" ? (
        <Bouton variante="succes" icone="euro" chargement={enCours === "encaisser"} disabled={occupe} onClick={() => decider("encaisser")}>
          Mark as paid
        </Bouton>
      ) : null}
      <Bouton variante="discret" icone="relancer" chargement={enCours === "retablir"} disabled={occupe} onClick={() => decider("retablir")}>
        Restore
      </Bouton>
    </div>
  );
}

/* ---------------------------------------------------------------- lignes */

function Echeance({ a, reference }: { a: ActionResume; reference?: string }) {
  if (!a.echeance) return <span className="discret petit">No due date</span>;
  const jours = joursAvant(a.echeance, reference);
  const ton = jours !== null && jours < 0 ? "alerte" : jours !== null && jours <= 14 ? "attention" : "";
  return (
    <span className="fb-ligne__echeance" title={a.echeance_libelle ?? undefined}>
      <span className={classes("num", ton && `fb-ton-${ton}`)}>{formatDate(a.echeance)}</span>
      <span className="discret petit">{formatDelai(jours)}</span>
    </span>
  );
}

function Ligne({ a, active, href, reference }: { a: ActionResume; active: boolean; href: string; reference?: string }) {
  return (
    <li className={classes("fb-ligne", active && "fb-ligne--active")}>
      <Link to={href} className="fb-ligne__lien" aria-current={active ? "true" : undefined}>
        <span className="fb-ligne__module">
          <CodeModule code={a.code_module} />
        </span>
        <span className="fb-ligne__principal">
          <span className="fb-ligne__titre">{a.titre}</span>
          <span className="fb-ligne__client">
            {a.client_nom} · {libelleSite(a.site)}
            {a.origine_terrain ? (
              <Etiquette ton="info" titre="Action triggered by a field technician">
                Field
              </Etiquette>
            ) : null}
          </span>
        </span>
        <span className="fb-ligne__montant">
          <Montant valeur={a.montant} unite={a.unite_montant} />
          <span className="discret petit">{libelleNature(a.nature_montant)}</span>
        </span>
        <Echeance a={a} reference={reference} />
        <span className="fb-ligne__statut">
          <EtiquetteStatut statut={a.statut} />
        </span>
      </Link>
      <div className="fb-ligne__boutons">
        <BoutonsDecision id={a.id} statut={a.statut} compact />
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------- aperçu */

function Apercu({ id, fermer }: { id: string; fermer: string }) {
  const detail = useAction(id);
  const modifier = useModifierDocument(id);
  const toast = useToast();
  const [edition, setEdition] = useState<{ objet: string; corps: string } | null>(null);
  useEffect(() => setEdition(null), [id]);

  if (detail.isPending) {
    return (
      <aside className="carte fb-apercu" aria-busy="true">
        <Squelette largeur="60%" hauteur={22} />
        <Squelette largeur="90%" />
        <SqueletteLignes lignes={5} hauteur={36} />
      </aside>
    );
  }
  if (detail.isError) {
    return (
      <aside className="carte fb-apercu">
        <EtatErreur erreur={detail.error} onReessayer={() => void detail.refetch()} />
      </aside>
    );
  }

  const { action: a, statut, document: doc, preuves, module } = detail.data;
  const ouvrirEdition = () => doc && setEdition({ objet: doc.objet, corps: doc.corps });
  const enregistrer = () => {
    if (!edition) return;
    modifier.mutate(edition, {
      onSuccess: () => {
        setEdition(null);
        toast("Document saved and re-checked.");
      },
      onError: (e) => toast(messageErreur(e), "erreur"),
    });
  };

  return (
    <aside className="carte fb-apercu" aria-label={`Preview: ${a.titre}`}>
      <div className="fb-apercu__tete">
        <CodeModule code={module.code} titre={module.nom} />
        <EtiquetteStatut statut={statut} />
        <Link to={fermer} className="bouton bouton--discret pousse" aria-label="Close preview">
          <Icone nom="fermer" taille={16} />
        </Link>
      </div>
      <h2 className="fb-apercu__titre">{a.titre}</h2>
      <p className="fb-apercu__resume">{a.resume}</p>

      <dl className="fb-chiffres">
        <div>
          <dt>Amount</dt>
          <dd className="num">
            {formatMontant(a.montant)} {a.unite_montant}
          </dd>
        </div>
        <div>
          <dt>Likelihood</dt>
          <dd className="num">{formatPourcent(a.probabilite)}</dd>
        </div>
        <div>
          <dt>Due date</dt>
          <dd className="num">{a.echeance ? formatDate(a.echeance) : "None"}</dd>
        </div>
        <div>
          <dt>Client</dt>
          <dd>{a.client_nom}</dd>
        </div>
      </dl>
      {a.echeance_libelle ? <p className="petit discret">{a.echeance_libelle}</p> : null}

      <BoutonsDecision id={a.id} statut={statut} onModifier={doc ? ouvrirEdition : undefined} />

      {(a.calcul ?? []).length > 0 ? (
        <section className="fb-bloc">
          <h3>Calculation</h3>
          <table className="fb-calcul">
            <tbody>
              {(a.calcul ?? []).map((l, i) => (
                <tr key={i}>
                  <td>
                    {l.libelle}
                    {l.source ? <span className="discret petit"> · {l.source}</span> : null}
                  </td>
                  <td className="droite num">{formatMontant(l.montant)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total {a.unite_montant}</td>
                <td className="droite num">{formatMontant(a.montant)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
      ) : null}

      <section className="fb-bloc">
        <h3>
          {pluriel(preuves.length, "evidence row")} in the files
        </h3>
        <ul className="fb-preuves">
          {preuves.map((p, i) => (
            <li key={i}>
              <Icone nom={p.trouvee ? "coche" : "alerte"} taille={14} />
              <span>
                {p.libelle}
                <span className="discret petit mono">
                  {" "}
                  {p.fichier.split("/").at(-1)}
                  {p.ligne ? `, row ${formatNombre(p.ligne)}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="fb-bloc">
        <h3>{doc ? `${libelleTypeDocument(doc.type_document)} ready to send` : "Document"}</h3>
        {edition ? (
          <div className="pile">
            <Champ libelle="Subject" value={edition.objet} onChange={(e) => setEdition({ ...edition, objet: e.target.value })} />
            <ZoneTexte libelle="Text" rows={10} value={edition.corps} onChange={(e) => setEdition({ ...edition, corps: e.target.value })} />
            <div className="rang">
              <Bouton variante="principal" icone="coche" chargement={modifier.isPending} disabled={!edition.objet.trim() || !edition.corps.trim()} onClick={enregistrer}>
                Save
              </Bouton>
              <Bouton variante="discret" disabled={modifier.isPending} onClick={() => setEdition(null)}>
                Cancel
              </Bouton>
            </div>
          </div>
        ) : doc ? (
          <div className="fb-document">
            <div className="fb-document__meta">
              <Etiquette contour>{libelleOrigineCourte(doc.origine)}</Etiquette>
              {doc.destinataire ? <span className="petit discret">To: {doc.destinataire}</span> : null}
            </div>
            <p className="fb-document__objet">{doc.objet}</p>
            <div className="fb-document__corps">{doc.corps}</div>
          </div>
        ) : (
          <EtatVide titre="No document yet" texte="Open the full details to start drafting." />
        )}
      </section>

      <Link to={cheminFiche(a.id)} className="bouton bouton--plein">
        Open full details <Icone nom="fleche" taille={16} />
      </Link>
    </aside>
  );
}

/* ------------------------------------------------------------------ écran */

export default function File() {
  const [params, setParams] = useSearchParams();
  const f = lireFiltres(params);
  const [texte, setTexte] = useState(f.q);
  useEffect(() => setTexte(f.q), [f.q]);
  const qDiffere = useDeferredValue(f.q);

  const filtres: FiltresActions = {
    module: f.module || undefined,
    site: f.site || undefined,
    statut: f.statut === "toutes" ? undefined : f.statut,
    q: qDiffere || undefined,
    tri: f.tri,
    page: f.page,
    taille: TAILLE,
  };
  const modules = useModules();
  const meta = useMeta();
  const role = params.has("role") ? trouverRole(params.get("role")) : lireRole();
  useEffect(() => {
    if (params.has("role")) memoriserRole(role?.id ?? null);
  }, [params, role]);
  const disponibles = modules.data?.map((m) => m.manifeste.id) ?? [];
  const modulesRole = role?.modules ? modulesDuRole(role, disponibles) : null;
  // Sans module choisi, un rôle ne voit que ses modules (plusieurs : liste séparée par des virgules, issue 12).
  if (!filtres.module && modulesRole) filtres.module = modulesRole.length ? modulesRole.join(",") : "aucun";
  const actions = useActions(filtres);
  const attente = Boolean(role?.modules) && modules.isPending;

  const avec = (cle: string, valeur: string, garderPage = false) => {
    const suite = new URLSearchParams(params);
    if (valeur) suite.set(cle, valeur);
    else suite.delete(cle);
    if (!garderPage && cle !== "action") suite.delete("page");
    return suite;
  };
  const changer = (cle: string, valeur: string, garderPage = false) => setParams(avec(cle, valeur, garderPage), { replace: cle === "q" });
  const lien = (cle: string, valeur: string) => `/file?${avec(cle, valeur, true).toString()}`;

  const donnees = actions.data;
  const elements = donnees?.elements ?? [];
  const choisie = f.choisie || "";
  const pages = donnees ? Math.max(1, Math.ceil(donnees.total / donnees.taille)) : 1;
  const filtresActifs = Boolean(f.module || f.site || f.q || f.statut !== "a_valider");

  return (
    <div className="page fb-page">
      <EnTetePage
        titre="Action queue"
        sousTitre="Every row is money already earned or ready to collect. Highest value and most urgent first: approve, edit or dismiss."
        actions={
          donnees ? (
            <div className="fb-total num">
              <strong>{formatNombre(donnees.total)}</strong> {donnees.total > 1 ? "actions" : "action"} · <strong>{formatMontantCourt(donnees.montant_total)}</strong>
            </div>
          ) : (
            <Squelette largeur={180} hauteur={28} />
          )
        }
      />

      {role ? (
        <div className="fb-role">
          <span>
            Role: <strong>{role.nom}</strong>
            {modulesRole && modulesRole.length === 0 ? <span className="discret"> · its modules are not connected yet</span> : null}
          </span>
          <Link to="/aujourdhui" className="bouton bouton--discret">
            Switch role
          </Link>
          {role.modules ? (
            <Link to="/file?role=direction" className="bouton bouton--discret">
              See all actions
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="fb-modules" role="group" aria-label="Filter by module">
        <button type="button" className={classes("fb-pastille", !f.module && "fb-pastille--active")} aria-pressed={!f.module} onClick={() => changer("module", "")}>
          All modules
        </button>
        {modules.isPending
          ? Array.from({ length: 3 }, (_, i) => <Squelette key={i} largeur={140} hauteur={40} />)
          : modules.isError
            ? <span className="petit fb-ton-alerte">Modules unavailable.</span>
            : modules.data.filter((m) => !modulesRole || modulesRole.includes(m.manifeste.id)).map((m) => (
                <button
                  key={m.manifeste.id}
                  type="button"
                  className={classes("fb-pastille", f.module === m.manifeste.id && "fb-pastille--active")}
                  aria-pressed={f.module === m.manifeste.id}
                  title={m.manifeste.promesse}
                  onClick={() => changer("module", f.module === m.manifeste.id ? "" : m.manifeste.id)}
                >
                  <CodeModule code={m.manifeste.code} /> {m.manifeste.nom}
                  <span className="discret num">
                    {formatNombre(m.a_valider)} · {formatMontantCourt(m.montant_detecte)}
                  </span>
                </button>
              ))}
      </div>

      <div className="fb-barre">
        <div className="fb-statuts" role="tablist" aria-label="Status">
          {STATUTS.map((s) => (
            <button key={s.id} role="tab" type="button" className="onglet" aria-selected={f.statut === s.id} onClick={() => changer("statut", s.id === "a_valider" ? "" : s.id)}>
              {s.libelle}
            </button>
          ))}
        </div>
        <div className="fb-controles">
          <ChampRecherche
            libelle="Customer, order no., machine…"
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value);
              changer("q", e.target.value);
            }}
          />
          <Selecteur
            libelle="Site"
            cache
            value={f.site}
            onChange={(e) => changer("site", e.target.value)}
            options={[
              { valeur: "", libelle: "Paris and Lyon" },
              { valeur: "paris", libelle: "Paris" },
              { valeur: "lyon", libelle: "Lyon" },
            ]}
          />
          <Selecteur
            libelle="Sort by"
            cache
            value={f.tri}
            onChange={(e) => changer("tri", e.target.value === "score" ? "" : e.target.value)}
            options={[
              { valeur: "score", libelle: "Sort: priority" },
              { valeur: "montant", libelle: "Sort: amount" },
              { valeur: "echeance", libelle: "Sort: due date" },
            ]}
          />
        </div>
      </div>

      <div className={classes("fb-corps", choisie && "fb-corps--apercu")}>
        <section className={classes("carte", "fb-liste", actions.isFetching && !actions.isPending && "fb-liste--rafraichit")} aria-label="Actions" aria-busy={actions.isFetching}>
          {actions.isPending || attente ? (
            <SqueletteLignes lignes={8} hauteur={64} />
          ) : actions.isError ? (
            <EtatErreur erreur={actions.error} onReessayer={() => void actions.refetch()} />
          ) : elements.length === 0 ? (
            filtresActifs ? (
              <EtatVide
                titre="No matching actions"
                texte={f.q ? `Nothing for “${f.q}”. Try a customer name, order no. or machine.` : "Try another status, module or site."}
                action={<Bouton onClick={() => setParams(new URLSearchParams())}>Clear filters</Bouton>}
              />
            ) : modulesRole && modulesRole.length === 0 ? (
              <EtatVide titre="This role's modules are not connected yet" texte="Its actions will show up here as soon as Dara computes them." action={<Link to="/file?role=direction" className="bouton">See all actions</Link>} />
            ) : (
              <EtatVide titre="All caught up" texte="Nothing left to review." />
            )
          ) : (
            <ul className="fb-lignes">
              {elements.map((a) => (
                <Ligne key={a.id} a={a} active={a.id === choisie} href={lien("action", a.id)} reference={meta.data?.date_reference} />
              ))}
            </ul>
          )}
          {donnees && donnees.total > donnees.taille ? (
            <nav className="fb-pagination" aria-label="Pagination">
              <Bouton icone="retour" disabled={donnees.page <= 1} onClick={() => changer("page", String(donnees.page - 1), true)}>
                Previous
              </Bouton>
              <span className="petit num">
                Page {formatNombre(donnees.page)} of {formatNombre(pages)}
              </span>
              <Bouton disabled={donnees.page >= pages} onClick={() => changer("page", String(donnees.page + 1), true)}>
                Next <Icone nom="fleche" taille={16} />
              </Bouton>
            </nav>
          ) : null}
        </section>
        {choisie ? (
          <Apercu id={choisie} fermer={lien("action", "")} />
        ) : (
          <aside className="carte fb-apercu fb-apercu--vide">
            <EtatVide titre="Select an action" texte="See the calculation, the file rows that prove it and the document ready to send." />
          </aside>
        )}
      </div>
    </div>
  );
}
