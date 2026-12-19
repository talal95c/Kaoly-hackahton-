/**
 * Le devis du dossier de démo, côté assistante : lecture de l'action, rédaction par Dara (une fois),
 * validation réelle (POST /api/actions/{id}/valider) et la pièce affichée dans un Sheet FabricKit.
 */
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ActionDetail } from "../../api/modeles";
import { rafraichirApresDecision } from "../../api/hooks";
import { dateLongue, envoyer, euros, heure, ilYa, nombre } from "../../demo/api";
import { Sheet } from "../../components/fabricui/sheet";
import { Button } from "../../components/fabricui/button";
import { Badge } from "../../components/fabricui/badge";
import { Skeleton } from "../../components/fabricui/skeleton";
import { Ripple } from "../../components/fabricui/ripple";
import { Provenance } from "./messages";

async function lireAction(id: string): Promise<ActionDetail> {
  const r = await fetch(`/api/actions/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error("Le devis n'a pas pu être relu.");
  return r.json();
}

export const estEnvoye = (d: ActionDetail | undefined) => !!d && (d.statut === "validee" || d.statut === "deposee" || d.statut === "encaissee");

/**
 * Tout l'état du devis : la pièce (clé ["demo", …], donc relue à chaque événement du journal),
 * la rédaction déclenchée une seule fois quand la demande arrive, et l'envoi.
 */
export function useDevis(id: string | null, devisRedige: boolean) {
  const qc = useQueryClient();
  const action = useQuery({ queryKey: ["demo", "action", id], queryFn: () => lireAction(id as string), enabled: !!id });
  const [redaction, setRedaction] = useState<"" | "en-cours" | "echec">("");
  const [envoi, setEnvoi] = useState<"" | "en-cours" | "echec">("");
  const demandee = useRef<string | null>(null);

  // La demande vient d'arriver et personne n'a encore rédigé : Dara rédige avec le vrai modèle, une fois.
  useEffect(() => {
    if (!id || devisRedige || !action.data || demandee.current === id) return;
    if (action.data.document && action.data.document.origine !== "gabarit") return;
    demandee.current = id;
    setRedaction("en-cours");
    envoyer<ActionDetail>(`/api/actions/${encodeURIComponent(id)}/rediger`)
      .then((d) => {
        qc.setQueryData(["demo", "action", id], d);
        void qc.invalidateQueries({ queryKey: ["demo", "devis"] });
        setRedaction("");
      })
      .catch(() => setRedaction("echec"));
  }, [id, devisRedige, action.data, qc]);

  const valider = async (): Promise<boolean> => {
    if (!id) return false;
    setEnvoi("en-cours");
    try {
      const r = await envoyer<ActionDetail>(`/api/actions/${encodeURIComponent(id)}/valider`);
      qc.setQueryData(["demo", "action", id], r);
      rafraichirApresDecision(qc, r);
      await qc.invalidateQueries({ queryKey: ["demo"] });
      setEnvoi("");
      return true;
    } catch {
      setEnvoi("echec");
      return false;
    }
  };

  return { action, redaction, envoi, valider };
}

/** Une ligne qui dit qui a écrit le texte. */
export function OrigineTexte({ d, redaction }: { d: ActionDetail; redaction: string }) {
  const doc = d.document;
  if (redaction === "en-cours")
    return (
      <span className="da-origine">
        <Ripple size={20} state="thinking" label="Dara rédige" /> Dara rédige le devis…
      </span>
    );
  if (redaction === "echec") return <span className="da-origine">Le modèle n'a pas répondu : texte préparé par le code, chaque montant vérifié.</span>;
  if (doc?.origine === "ia")
    return (
      <span className="da-origine">
        Rédigé par Dara{doc.modele ? ` (${doc.modele})` : ""}, chaque montant vérifié{doc.redige_le ? `, ${ilYa(doc.redige_le)}` : ""}.
      </span>
    );
  return <span className="da-origine">Préparé par le code, chaque montant vérifié.</span>;
}

/** La carte « Devis prêt » posée dans la conversation. */
export function CarteDevis({
  d,
  chargement,
  redaction,
  envoyeLe,
  ouvrir,
  cible,
}: {
  d: ActionDetail | undefined;
  chargement: boolean;
  redaction: string;
  envoyeLe: string | null | undefined;
  ouvrir: () => void;
  cible: Record<string, string | undefined>;
}) {
  if (chargement || !d)
    return (
      <div className="da-carte" aria-busy="true">
        <Skeleton width="55%" />
        <Skeleton width="30%" />
        <Skeleton shape="block" height={34} width={150} />
      </div>
    );
  const envoye = estEnvoye(d);
  return (
    <div className="da-carte">
      <div className="da-carte__tete">
        <span className="da-carte__type">{envoye ? "Devis" : "Devis prêt"}</span>
        {envoye ? (
          <Badge variant="success" dot>
            Envoyé aujourd'hui{envoyeLe ? ` à ${heure(envoyeLe)}` : ""}
          </Badge>
        ) : (
          <Badge dot>À valider</Badge>
        )}
      </div>
      <strong className="da-carte__titre">{d.document?.objet ?? d.action.titre}</strong>
      <div className="da-carte__montant">
        {euros(d.action.montant)} <span>hors taxes</span>
      </div>
      <OrigineTexte d={d} redaction={redaction} />
      <div className="da-carte__pied">
        <Button variant={envoye ? "ghost" : "primary"} onClick={ouvrir} disabled={redaction === "en-cours"} {...cible}>
          Ouvrir le devis
        </Button>
      </div>
    </div>
  );
}

/** La pièce elle-même : en-tête, client, lettre, lignes chiffrées, puis « D'où ça vient ». */
function PieceDevis({ d }: { d: ActionDetail }) {
  const a = d.action;
  const doc = d.document;
  const agence = a.faits && typeof a.faits === "object" ? (a.faits as Record<string, unknown>).agence : null;
  return (
    <div className="da-piece">
      <div className="da-piece__tete">
        <div>
          <strong>Brévane Froid &amp; Cuisine</strong>
          {agence ? <span>{String(agence)}</span> : null}
        </div>
        <div className="da-piece__ref">
          <span>Réf. {a.id.split(":").pop()}</span>
          {a.echeance ? <span>{dateLongue(a.echeance)}</span> : null}
        </div>
      </div>
      <div className="da-piece__client">
        <span>Client</span>
        <strong>{a.client_nom}</strong>
        <span>
          {a.client_id}
          {a.machine_id ? ` · machine ${a.machine_id}` : ""}
        </span>
      </div>
      {doc ? <div className="da-piece__lettre">{doc.corps}</div> : <p className="da-discret">Le texte du devis n'est pas encore rédigé.</p>}
      {(a.calcul ?? []).length > 0 && (
        <table className="da-piece__lignes">
          <thead>
            <tr>
              <th>Désignation</th>
              <th>Montant HT</th>
            </tr>
          </thead>
          <tbody>
            {(a.calcul ?? []).map((l, i) => (
              <tr key={i}>
                <td>{l.libelle}</td>
                <td>{euros(l.montant)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total hors taxes</td>
              <td>{euros(a.montant)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <Provenance>
        <ol className="da-sources">
          {d.preuves.map((p, i) => (
            <li key={i}>
              <span className="da-sources__n">{i + 1}</span>
              <div>
                <span>{p.libelle}</span>
                <code>
                  {p.fichier.split("/").pop()}
                  {typeof p.ligne === "number" ? `, ligne ${nombre(p.ligne)}` : ""}
                </code>
                {p.cle ? <small>Règle : {p.cle}</small> : null}
              </div>
              {p.trouvee ? (
                <Badge size="sm" variant="success">
                  Relue
                </Badge>
              ) : (
                <Badge size="sm" variant="danger">
                  Introuvable
                </Badge>
              )}
            </li>
          ))}
          {(a.calcul ?? [])
            .filter((l) => l.source)
            .map((l, i) => (
              <li key={`c${i}`}>
                <span className="da-sources__n">{d.preuves.length + i + 1}</span>
                <div>
                  <span>{l.libelle}</span>
                  <code>{l.source}</code>
                </div>
              </li>
            ))}
        </ol>
      </Provenance>
    </div>
  );
}

/** Le Sheet du devis, contrôlé par la conversation. */
export function FeuilleDevis({
  d,
  ouvert,
  changer,
  envoi,
  valider,
  envoyeLe,
  cible,
}: {
  d: ActionDetail | undefined;
  ouvert: boolean;
  changer: (o: boolean) => void;
  envoi: string;
  valider: () => void;
  envoyeLe: string | null | undefined;
  cible: Record<string, string | undefined>;
}) {
  const zone = useRef<HTMLDivElement>(null);
  // Le bouton de fermeture du composant est libellé en anglais : on le dit en français.
  useEffect(() => {
    zone.current?.querySelector(".sheet__close")?.setAttribute("aria-label", "Fermer");
  }, []);
  const envoye = estEnvoye(d);
  return (
    <div className="da-calque" ref={zone}>
      <Sheet
        trigger={<span hidden />}
        open={ouvert}
        onOpenChange={changer}
        className="da-feuille"
        title={d?.document?.objet ?? d?.action.titre ?? "Devis"}
        description={d ? `${d.action.client_nom} · ${euros(d.action.montant)} hors taxes` : undefined}
        footer={
          <>
            {envoi === "echec" && <span className="da-erreur">L'envoi n'a pas abouti. Réessayez.</span>}
            {envoye ? (
              <Badge variant="success" dot>
                Envoyé aujourd'hui{envoyeLe ? ` à ${heure(envoyeLe)}` : ""}
              </Badge>
            ) : null}
            <Button variant="ghost" data-close="cancel">
              Fermer
            </Button>
            {!envoye && (
              <Button variant="primary" onClick={valider} disabled={!d || envoi === "en-cours"} aria-busy={envoi === "en-cours" || undefined} {...cible}>
                {envoi === "en-cours" ? "Envoi…" : "Valider et envoyer"}
              </Button>
            )}
          </>
        }
      >
        {d ? <PieceDevis d={d} /> : <Skeleton shape="block" height={240} />}
      </Sheet>
    </div>
  );
}
