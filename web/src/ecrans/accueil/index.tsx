import { useState } from "react";
import { Link } from "react-router-dom";
import { Segmented } from "@/components/fabricui/tabs";
import { useAction, useActions, useMeta, useModules } from "../../api/hooks";
import type { ActionResume } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { EtatErreur, EtatVide, Montant, SqueletteLignes } from "../../design";
import { formatDate, formatNombre, libelleSite } from "../../format";
import { A_RATTRAPER, RADAR_A_REMARQUE, ROLES, lireRole, memoriserRole, modulesDuRole, trouverRole, type IdRole, type Role } from "./roles";

export const ecran: DefinitionEcran = { chemin: "/aujourdhui", titre: "Today", ordre: 0, navigation: "bureau", icone: "accueil" };

/** « D’où ça vient » : la règle du module et la première preuve relue dans les fichiers. */
function DOuCaVient({ id }: { id: string }) {
  const detail = useAction(id);
  if (!detail.data) return null;
  const preuve = detail.data.action.preuves?.[0]?.libelle;
  return (
    <span className="au-action__origine">
      Where it comes from: {detail.data.module.regle}
      {preuve ? ` Evidence: ${preuve}` : ""}
    </span>
  );
}

function LigneAction({ a }: { a: ActionResume }) {
  const depuisTerrain = a.origine_terrain || a.id.includes(":terrain:");
  return (
    <li>
      <Link to={`/actions/${encodeURIComponent(a.id)}`} className="au-action">
        <span className="au-action__verbe">{a.titre}</span>
        <span className="au-action__pourquoi">{a.resume}</span>
        <span className="au-action__meta">
          <span>{a.client_nom} · {libelleSite(a.site)}</span>
          {a.echeance ? <span>{a.echeance_libelle ?? `by ${formatDate(a.echeance)}`}</span> : null}
          {depuisTerrain ? <span className="au-chip">from the field</span> : null}
          <span>
            <Montant valeur={a.montant} unite={a.unite_montant} />
          </span>
        </span>
        <DOuCaVient id={a.id} />
      </Link>
    </li>
  );
}

function Famille({ titre, sous, modules, vert, role }: { titre: string; sous: string; modules: string[]; vert?: boolean; role: Role }) {
  const actions = useActions({ module: modules.join(","), statut: "a_valider", tri: "score", page: 1, taille: 6 });
  return (
    <section className={vert ? "au-famille au-famille--vert" : "au-famille"} aria-label={titre}>
      <h2>{titre}</h2>
      <p className="au-famille__sous">{sous}</p>
      {actions.isPending ? (
        <SqueletteLignes lignes={4} hauteur={64} />
      ) : actions.isError ? (
        <EtatErreur erreur={actions.error} onReessayer={() => void actions.refetch()} />
      ) : actions.data.elements.length === 0 ? (
        <EtatVide titre="Nothing to do here" texte="Dara found nothing new in these files." />
      ) : (
        <>
          <ol className="au-liste">
            {actions.data.elements.map((a) => (
              <LigneAction key={a.id} a={a} />
            ))}
          </ol>
          <Link to={`/file?role=${role.id}&module=${modules.join(",")}`} className="bouton bouton--discret">
            See all these actions
          </Link>
        </>
      )}
    </section>
  );
}

export default function Aujourdhui() {
  const modules = useModules();
  const meta = useMeta();
  const [role, setRole] = useState<Role>(lireRole() ?? ROLES[0]);
  const choisir = (id: string) => {
    const r = trouverRole(id) ?? ROLES[0];
    setRole(r);
    memoriserRole(r.id as IdRole);
  };
  const disponibles = modules.data?.map((m) => m.manifeste.id) ?? [];
  const siens = modulesDuRole(role, disponibles);
  const rattraper = A_RATTRAPER.filter((m) => siens.includes(m));
  const remarque = RADAR_A_REMARQUE.filter((m) => siens.includes(m));

  return (
    <div className="au-page">
      <header className="au-tete">
        <div>
          {meta.data ? <p className="au-eyebrow">Data as of {formatDate(meta.data.date_reference)}</p> : null}
          <h1 className="au-titre">Today</h1>
          <p className="au-sous">
            {meta.data
              ? `Dara has read the whole company (${formatNombre(meta.data.clients)} customers, ${formatNombre(meta.data.machines)} machines, Paris and Lyon). Here is the day for ${role.nom === "Management" ? "management" : role.nom}.`
              : "Dara is preparing everyone's day."}
          </p>
        </div>
        <Segmented aria-label="Role" value={role.id} onValueChange={choisir} options={ROLES.map((r) => ({ value: r.id, label: r.nom }))} />
      </header>

      {modules.isError ? (
        <EtatErreur erreur={modules.error} onReessayer={() => void modules.refetch()} />
      ) : modules.isPending ? (
        <SqueletteLignes lignes={5} hauteur={64} />
      ) : rattraper.length === 0 && remarque.length === 0 ? (
        <EtatVide titre="Nothing for this role today" texte="Dara hasn't computed its modules yet." />
      ) : (
        <div className="au-familles">
          {rattraper.length ? <Famille titre="To catch up" sous="What should already have been done." modules={rattraper} role={role} /> : null}
          {remarque.length ? <Famille titre="Dara noticed" sous="What nobody had spotted." modules={remarque} role={role} vert /> : null}
        </div>
      )}
    </div>
  );
}
