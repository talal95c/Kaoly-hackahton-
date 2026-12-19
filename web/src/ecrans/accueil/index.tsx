import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useActions, useMeta, useModules } from "../../api/hooks";
import type { ModuleEtat } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { CodeModule, EnTetePage, EtatErreur, EtatVide, Icone, Montant, Squelette, SqueletteLignes, classes } from "../../design";
import { formatDate, formatMontantCourt, formatNombre, libelleSite } from "../../format";
import { ROLES, lireRole, memoriserRole, modulesDuRole, type Role } from "./roles";
import "./styles.css";

export const ecran: DefinitionEcran = { chemin: "/", titre: "Accueil", ordre: 0, navigation: "bureau", icone: "accueil" };

const lienFile = (r: Role) => `/file?role=${r.id}`;

function chiffresRole(r: Role, modules: ModuleEtat[]) {
  const ids = modulesDuRole(r, modules.map((m) => m.manifeste.id));
  const siens = modules.filter((m) => ids.includes(m.manifeste.id));
  return {
    branches: siens,
    aValider: siens.reduce((s, m) => s + m.a_valider, 0),
    montant: siens.reduce((s, m) => s + m.montant_detecte, 0),
    attendus: r.modules ? r.modules.length : null,
  };
}

function CarteRole({ r, modules, actif, choisir }: { r: Role; modules: ModuleEtat[]; actif: boolean; choisir: () => void }) {
  const c = chiffresRole(r, modules);
  return (
    <button type="button" className={classes("ac-role", actif && "ac-role--actif")} aria-pressed={actif} onClick={choisir}>
      <span className="ac-role__nom">{r.nom}</span>
      <span className="ac-role__qui">{r.qui}</span>
      <span className="ac-role__promesse">{r.promesse}</span>
      <span className="ac-role__chiffres">
        {c.branches.length === 0 ? (
          <span className="discret">Ses modules arrivent bientôt dans Radar</span>
        ) : (
          <>
            <strong className="num">{formatNombre(c.aValider)}</strong> à valider · <strong className="num">{formatMontantCourt(c.montant)}</strong> détectés
          </>
        )}
      </span>
      <span className="ac-role__modules">
        {c.branches.map((m) => (
          <CodeModule key={m.manifeste.id} code={m.manifeste.code} titre={m.manifeste.nom} />
        ))}
        {c.attendus !== null && c.branches.length < c.attendus ? (
          <span className="discret petit">
            {formatNombre(c.branches.length)} module{c.branches.length > 1 ? "s" : ""} branché{c.branches.length > 1 ? "s" : ""} sur {formatNombre(c.attendus)}
          </span>
        ) : null}
      </span>
    </button>
  );
}

function APriorite({ r, modules }: { r: Role; modules: string[] }) {
  // Un seul module : filtre exact. Plusieurs : liste séparée par des virgules (demande de contrat, issue 12).
  const actions = useActions({ module: r.modules ? modules.join(",") : undefined, statut: "a_valider", tri: "score", page: 1, taille: 5 });
  if (actions.isPending) return <SqueletteLignes lignes={5} hauteur={52} />;
  if (actions.isError) return <EtatErreur erreur={actions.error} onReessayer={() => void actions.refetch()} />;
  if (actions.data.elements.length === 0) return <EtatVide titre="Rien à valider pour ce rôle" texte="Toutes ses actions sont traitées, ou ses modules ne sont pas encore branchés." />;
  return (
    <ol className="ac-priorites">
      {actions.data.elements.map((a) => (
        <li key={a.id}>
          <Link to={`/file?role=${r.id}&action=${encodeURIComponent(a.id)}`} className="ac-priorite">
            <CodeModule code={a.code_module} />
            <span className="ac-priorite__texte">
              <strong>{a.titre}</strong>
              <span className="discret petit">
                {a.client_nom} · {libelleSite(a.site)}
                {a.echeance ? ` · avant le ${formatDate(a.echeance)}` : ""}
              </span>
            </span>
            <Montant valeur={a.montant} unite={a.unite_montant} />
          </Link>
        </li>
      ))}
    </ol>
  );
}

export default function Accueil() {
  const modules = useModules();
  const meta = useMeta();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(lireRole);
  const choisir = (r: Role) => {
    setRole(r);
    memoriserRole(r.id);
  };
  const disponibles = modules.data?.map((m) => m.manifeste.id) ?? [];
  const siens = role ? modulesDuRole(role, disponibles) : [];

  return (
    <div className="page ac-page">
      <EnTetePage
        titre="Bonjour, qui êtes-vous ?"
        sousTitre={
          meta.data ? (
            <>
              Radar a relu {formatNombre(meta.data.clients)} clients et {formatNombre(meta.data.machines)} machines, Paris et Lyon réunis, au {formatDate(meta.data.date_reference)}. Choisissez votre rôle : la file ne montre que vos actions.
            </>
          ) : (
            "Choisissez votre rôle : la file ne montre que vos actions."
          )
        }
      />

      <section className="ac-roles" aria-label="Choisir un rôle">
        {modules.isPending ? (
          ROLES.map((r) => <Squelette key={r.id} hauteur={190} />)
        ) : modules.isError ? (
          <EtatErreur erreur={modules.error} onReessayer={() => void modules.refetch()} />
        ) : (
          ROLES.map((r) => <CarteRole key={r.id} r={r} modules={modules.data} actif={role?.id === r.id} choisir={() => choisir(r)} />)
        )}
      </section>

      {role ? (
        <section className="carte ac-suite">
          <div className="ac-suite__tete">
            <h2>À traiter en premier · {role.nom}</h2>
            <button type="button" className="bouton bouton--principal" onClick={() => navigate(lienFile(role))}>
              Ouvrir ma file <Icone nom="fleche" taille={16} />
            </button>
          </div>
          {modules.isPending ? <SqueletteLignes lignes={5} hauteur={52} /> : siens.length === 0 ? (
            <EtatVide titre="Les modules de ce rôle ne sont pas encore branchés" texte="Ils apparaîtront ici dès que Radar les calcule." />
          ) : (
            <APriorite r={role} modules={siens} />
          )}
        </section>
      ) : null}
    </div>
  );
}
