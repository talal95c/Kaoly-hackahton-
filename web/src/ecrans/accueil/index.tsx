import { useState } from "react";
import { Link } from "react-router-dom";
import { Segmented } from "@/components/fabricui/tabs";
import { useAction, useActions, useMeta, useModules } from "../../api/hooks";
import type { ActionResume } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { EtatErreur, EtatVide, Montant, SqueletteLignes } from "../../design";
import { formatDate, formatNombre, libelleSite } from "../../format";
import { A_RATTRAPER, RADAR_A_REMARQUE, ROLES, lireRole, memoriserRole, modulesDuRole, trouverRole, type IdRole, type Role } from "./roles";

export const ecran: DefinitionEcran = { chemin: "/aujourdhui", titre: "Aujourd’hui", ordre: 0, navigation: "bureau", icone: "accueil" };

/** « D’où ça vient » : la règle du module et la première preuve relue dans les fichiers. */
function DOuCaVient({ id }: { id: string }) {
  const detail = useAction(id);
  if (!detail.data) return null;
  const preuve = detail.data.action.preuves?.[0]?.libelle;
  return (
    <span className="au-action__origine">
      D’où ça vient : {detail.data.module.regle}
      {preuve ? ` Preuve : ${preuve}` : ""}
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
          {a.echeance ? <span>{a.echeance_libelle ?? `avant le ${formatDate(a.echeance)}`}</span> : null}
          {depuisTerrain ? <span className="au-chip">depuis le terrain</span> : null}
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
        <EtatVide titre="Rien à faire ici" texte="Radar n’a rien trouvé de nouveau dans ces dossiers." />
      ) : (
        <>
          <ol className="au-liste">
            {actions.data.elements.map((a) => (
              <LigneAction key={a.id} a={a} />
            ))}
          </ol>
          <Link to={`/file?role=${role.id}&module=${modules.join(",")}`} className="bouton bouton--discret">
            Voir toutes ces actions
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
          {meta.data ? <p className="au-eyebrow">Données au {formatDate(meta.data.date_reference)}</p> : null}
          <h1 className="au-titre">Aujourd’hui</h1>
          <p className="au-sous">
            {meta.data
              ? `Radar a lu toute l’entreprise (${formatNombre(meta.data.clients)} clients, ${formatNombre(meta.data.machines)} machines, Paris et Lyon). Voici la journée de ${role.nom === "Direction" ? "la direction" : role.nom}.`
              : "Radar prépare la journée de chacun."}
          </p>
        </div>
        <Segmented aria-label="Rôle" value={role.id} onValueChange={choisir} options={ROLES.map((r) => ({ value: r.id, label: r.nom }))} />
      </header>

      {modules.isError ? (
        <EtatErreur erreur={modules.error} onReessayer={() => void modules.refetch()} />
      ) : modules.isPending ? (
        <SqueletteLignes lignes={5} hauteur={64} />
      ) : rattraper.length === 0 && remarque.length === 0 ? (
        <EtatVide titre="Rien pour ce rôle aujourd’hui" texte="Ses modules ne sont pas encore calculés par Radar." />
      ) : (
        <div className="au-familles">
          {rattraper.length ? <Famille titre="À rattraper" sous="Ce qui devait déjà être fait." modules={rattraper} role={role} /> : null}
          {remarque.length ? <Famille titre="Radar a remarqué" sous="Ce que personne n’avait vu." modules={remarque} role={role} vert /> : null}
        </div>
      )}
    </div>
  );
}
