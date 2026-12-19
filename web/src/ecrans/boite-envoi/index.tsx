import { Link, useSearchParams } from "react-router-dom";
import { useBoiteEnvoi } from "../../api/hooks";
import type { EnvoiDemo } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { CodeModule, EnTetePage, EtatErreur, EtatVide, Etiquette, Icone, Montant, SqueletteLignes, classes } from "../../design";
import { formatDateHeure, formatMontantCourt, formatNombre, libelleOrigineCourte, libelleTypeDocument } from "../../format";
import "./styles.css";

export const ecran: DefinitionEcran = { chemin: "/boite-envoi", titre: "Boîte d'envoi", ordre: 20, navigation: "bureau", icone: "envoi" };

function Message({ e }: { e: EnvoiDemo }) {
  return (
    <article className="carte be-message" aria-label={e.objet}>
      <div className="be-message__tete">
        <CodeModule code={e.code_module} />
        <Etiquette contour>{libelleTypeDocument(e.type_document)}</Etiquette>
        <Etiquette contour>{libelleOrigineCourte(e.origine)}</Etiquette>
        <span className="pousse discret petit">Déposé le {formatDateHeure(e.depose_le)}</span>
      </div>
      <dl className="be-entetes">
        <div><dt>À</dt><dd>{e.destinataire ?? e.client_nom}</dd></div>
        <div><dt>Objet</dt><dd><strong>{e.objet}</strong></dd></div>
      </dl>
      <div className="be-corps">{e.corps}</div>
      <div className="be-message__pied">
        <Montant valeur={e.montant} unite="HT" />
        <Link to={`/actions/${encodeURIComponent(e.action_id)}`} className="bouton bouton--discret pousse">
          Voir l'action <Icone nom="fleche" taille={16} />
        </Link>
      </div>
    </article>
  );
}

export default function BoiteEnvoi() {
  const boite = useBoiteEnvoi();
  const [params, setParams] = useSearchParams();
  const choisi = params.get("message");
  const envois = boite.data ?? [];
  const courant = envois.find((e) => e.action_id === choisi) ?? envois[0];
  const total = envois.reduce((s, e) => s + e.montant, 0);

  return (
    <div className="page be-page">
      <EnTetePage
        titre="Boîte d'envoi"
        sousTitre="Les documents validés arrivent ici. C'est une démonstration : rien ne part vers les clients, dont les coordonnées sont fictives."
        actions={
          boite.data && envois.length > 0 ? (
            <div className="be-total num">
              <strong>{formatNombre(envois.length)}</strong> document{envois.length > 1 ? "s" : ""} · <strong>{formatMontantCourt(total)}</strong>
            </div>
          ) : null
        }
      />
      {boite.isPending ? (
        <SqueletteLignes lignes={6} hauteur={56} />
      ) : boite.isError ? (
        <EtatErreur erreur={boite.error} onReessayer={() => void boite.refetch()} />
      ) : envois.length === 0 ? (
        <EtatVide
          centre
          titre="La boîte d'envoi est vide"
          texte="Validez une action dans la file : son document arrivera ici."
          action={<Link to="/file" className="bouton bouton--principal">Ouvrir la file d'actions</Link>}
        />
      ) : (
        <div className="be-corps-page">
          <ul className="carte be-liste" aria-label="Documents déposés">
            {envois.map((e) => (
              <li key={e.action_id}>
                <button
                  type="button"
                  className={classes("be-ligne", courant?.action_id === e.action_id && "be-ligne--active")}
                  aria-pressed={courant?.action_id === e.action_id}
                  onClick={() => setParams({ message: e.action_id }, { replace: true })}
                >
                  <span className="be-ligne__haut">
                    <strong>{e.client_nom}</strong>
                    <span className="discret petit">{formatDateHeure(e.depose_le)}</span>
                  </span>
                  <span className="be-ligne__objet">{e.objet}</span>
                  <span className="be-ligne__bas">
                    <CodeModule code={e.code_module} />
                    <Montant valeur={e.montant} unite="HT" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {courant ? <Message e={courant} /> : null}
        </div>
      )}
    </div>
  );
}
