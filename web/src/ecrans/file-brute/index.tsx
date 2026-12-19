import { useDeferredValue, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useActions, useMeta, useModules } from "../../api/hooks";
import type { ActionResume, FiltresActions, Tri } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { Bouton, ChampRecherche, CodeModule, EnTetePage, EtatErreur, EtatVide, Etiquette, EtiquetteStatut, Icone, Montant, Selecteur, Squelette, SqueletteLignes, classes } from "../../design";
import { formatDate, formatDelai, formatMontantCourt, formatNombre, joursAvant, libelleNature, libelleOrigineCourte, libelleSite, libelleTypeAction } from "../../format";
import "./styles.css";

export const ecran: DefinitionEcran = { chemin: "/secours/file", titre: "Action queue (fallback)", ordre: 90, navigation: null };

const TAILLE = 25;
const STATUTS = [
  { id: "a_valider", libelle: "To review" },
  { id: "deposee", libelle: "In outbox" },
  { id: "validee", libelle: "Approved" },
  { id: "encaissee", libelle: "Paid" },
  { id: "ignoree", libelle: "Dismissed" },
  { id: "toutes", libelle: "All" },
] as const;

function lireFiltres(p: URLSearchParams) {
  const tri = p.get("tri");
  return {
    module: p.get("module") ?? "",
    site: p.get("site") ?? "",
    statut: p.get("statut") ?? "a_valider",
    q: p.get("q") ?? "",
    tri: (tri === "montant" || tri === "echeance" ? tri : "score") as Tri,
    page: Math.max(1, Number(p.get("page")) || 1),
  };
}

function Echeance({ a, reference }: { a: ActionResume; reference?: string }) {
  if (!a.echeance) return <span className="discret petit">{a.echeance_libelle ?? "No due date"}</span>;
  const jours = joursAvant(a.echeance, reference);
  const ton = jours !== null && jours < 0 ? "alerte" : jours !== null && jours <= 14 ? "attention" : "";
  return (
    <span className="ligne-action__echeance">
      <span className={classes("num", ton && `texte-${ton}`)}>{formatDate(a.echeance)}</span>
      <span className="discret petit">{[formatDelai(jours), a.echeance_libelle].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

function LigneAction({ a, reference }: { a: ActionResume; reference?: string }) {
  return (
    <li>
      <Link to={`/secours/actions/${encodeURIComponent(a.id)}`} className="ligne-action">
        <span className="ligne-action__module">
          <CodeModule code={a.code_module} />
        </span>
        <span className="ligne-action__principal">
          <span className="ligne-action__titre">{a.titre}</span>
          <span className="ligne-action__resume">{a.resume}</span>
          <span className="ligne-action__meta">
            <span>{libelleTypeAction(a.type_action)}</span>
            {a.machine_id ? <span className="mono">{a.machine_id}</span> : null}
          </span>
        </span>
        <span className="ligne-action__client">
          <span className="ligne-action__client-nom">{a.client_nom}</span>
          <span className="discret petit">{libelleSite(a.site)}</span>
        </span>
        <span className="ligne-action__montant">
          <Montant valeur={a.montant} unite={a.unite_montant} />
          <span className="discret petit">{libelleNature(a.nature_montant)}</span>
        </span>
        <Echeance a={a} reference={reference} />
        <span className="ligne-action__etat">
          <EtiquetteStatut statut={a.statut} />
          <span className="rang" style={{ gap: 4 }}>
            {a.origine_document ? (
              <Etiquette contour titre="Source of the ready document">
                {a.origine_document === "ia" ? <Icone nom="ia" taille={12} /> : <Icone nom="document" taille={12} />}
                {libelleOrigineCourte(a.origine_document)}
              </Etiquette>
            ) : null}
            {a.origine_terrain ? (
              <Etiquette ton="info" titre="Action triggered by a technician in the field">
                Field
              </Etiquette>
            ) : null}
          </span>
        </span>
      </Link>
    </li>
  );
}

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
  const actions = useActions(filtres);
  const modules = useModules();
  const meta = useMeta();

  const changer = (cle: string, valeur: string, garderPage = false) => {
    const suite = new URLSearchParams(params);
    if (valeur) suite.set(cle, valeur);
    else suite.delete(cle);
    if (!garderPage) suite.delete("page");
    setParams(suite, { replace: cle === "q" });
  };
  const filtresActifs = Boolean(f.module || f.site || f.q || f.statut !== "a_valider");
  const effacer = () => setParams(new URLSearchParams());

  const donnees = actions.data;
  const debut = donnees ? (donnees.page - 1) * donnees.taille + 1 : 0;
  const fin = donnees ? Math.min(donnees.total, donnees.page * donnees.taille) : 0;
  const pages = donnees ? Math.max(1, Math.ceil(donnees.total / donnees.taille)) : 1;

  return (
    <div className="page">
      <EnTetePage
        titre="Action queue"
        sousTitre="Each row is money earned or ready to collect, with its evidence and a ready-to-send document. Highest value and most urgent first."
        actions={
          donnees ? (
            <div className="file-total num">
              <strong>{formatNombre(donnees.total)}</strong> {donnees.total > 1 ? "actions" : "action"} · <strong>{formatMontantCourt(donnees.montant_total)}</strong>
            </div>
          ) : null
        }
      />

      <div className="file-modules" role="group" aria-label="Filter by module">
        <button type="button" className={classes("pastille-module", !f.module && "pastille-module--active")} aria-pressed={!f.module} onClick={() => changer("module", "")}>
          <span className="pastille-module__nom">All modules</span>
        </button>
        {modules.isPending
          ? Array.from({ length: 7 }, (_, i) => <Squelette key={i} largeur={150} hauteur={52} />)
          : modules.isError
            ? (
                <span className="petit texte-alerte">
                  Modules unavailable.{" "}
                  <button type="button" className="lien-bouton" onClick={() => void modules.refetch()}>
                    Retry
                  </button>
                </span>
              )
            : modules.data.map((m) => (
                <button
                  key={m.manifeste.id}
                  type="button"
                  className={classes("pastille-module", f.module === m.manifeste.id && "pastille-module--active")}
                  aria-pressed={f.module === m.manifeste.id}
                  onClick={() => changer("module", f.module === m.manifeste.id ? "" : m.manifeste.id)}
                  title={m.manifeste.promesse}
                >
                  <span className="pastille-module__nom">
                    <CodeModule code={m.manifeste.code} /> {m.manifeste.nom}
                  </span>
                  <span className="pastille-module__chiffres num">
                    {formatNombre(m.actions)} · {formatMontantCourt(m.montant_detecte)}
                  </span>
                </button>
              ))}
      </div>

      <div className="file-barre">
        <div className="file-statuts" role="tablist" aria-label="Status">
          {STATUTS.map((s) => (
            <button key={s.id} role="tab" type="button" className="onglet" aria-selected={f.statut === s.id} onClick={() => changer("statut", s.id === "a_valider" ? "" : s.id)}>
              {s.libelle}
            </button>
          ))}
        </div>
        <div className="file-controles">
          <div className="file-controles__recherche">
            <ChampRecherche
              libelle="Customer, job no., machine…"
              value={texte}
              onChange={(e) => {
                setTexte(e.target.value);
                changer("q", e.target.value);
              }}
            />
          </div>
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

      <section className={classes("carte", "file-liste", actions.isFetching && !actions.isPending && "file-liste--rafraichit")} aria-label="Actions" aria-busy={actions.isFetching}>
        <div className="ligne-action ligne-action--entete" aria-hidden>
          <span>Module</span>
          <span>Action</span>
          <span>Customer</span>
          <span className="droite">Amount</span>
          <span>Due</span>
          <span>Status</span>
        </div>
        {actions.isPending ? (
          <SqueletteLignes lignes={8} hauteur={52} />
        ) : actions.isError ? (
          <EtatErreur erreur={actions.error} onReessayer={() => void actions.refetch()} />
        ) : actions.data.elements.length === 0 ? (
          filtresActifs ? (
            <EtatVide
              titre="No actions match these filters"
              texte={f.q ? `Nothing for “${f.q}”. Try a customer name, job number or machine ID.` : "Try another status, module or site."}
              action={<Bouton onClick={effacer}>Clear filters</Bouton>}
            />
          ) : (
            <EtatVide titre="The queue is empty" texte="Dara found nothing to review yet. Run Dara again to re-read the files." />
          )
        ) : (
          <ul className="file-lignes">
            {actions.data.elements.map((a) => (
              <LigneAction key={a.id} a={a} reference={meta.data?.date_reference} />
            ))}
          </ul>
        )}
      </section>

      {donnees && donnees.total > 0 ? (
        <nav className="file-pagination" aria-label="Pagination">
          <span className="petit discret num">
            {formatNombre(debut)}–{formatNombre(fin)} of {formatNombre(donnees.total)}
          </span>
          <div className="rang">
            <Bouton icone="retour" disabled={donnees.page <= 1} onClick={() => changer("page", String(donnees.page - 1), true)}>
              Previous
            </Bouton>
            <span className="petit num">
              Page {formatNombre(donnees.page)} of {formatNombre(pages)}
            </span>
            <Bouton disabled={donnees.page >= pages} onClick={() => changer("page", String(donnees.page + 1), true)}>
              Next
              <Icone nom="fleche" taille={16} />
            </Bouton>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
