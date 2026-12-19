import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ActionDetail } from "../../api/modeles";
import { useOuvrirPanneau } from ".";
import { dateLongue, envoyer, euros, heure, ilYa, minusculeInitiale, nombre, useDossierDevis, useFluxDemo } from "../../demo/api";
import { Chargement, CitationEntretien, Erreur, MessageRadar, Source } from "./ui";

async function lireAction(id: string): Promise<ActionDetail> {
  const r = await fetch(`/api/actions/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error("Le dossier n'a pas pu être relu.");
  return r.json();
}

function useActionDemo(id: string | null) {
  return useQuery({ queryKey: ["demo", "action", id], queryFn: () => lireAction(id as string), enabled: !!id });
}

const TVA = 0.2; // taux normal, radar/regles/tva.py

/** Le devis comme une vraie pièce : en-tête, client, lignes, totaux, sources numérotées. */
export function PieceDevis({ d }: { d: ActionDetail }) {
  const a = d.action;
  const doc = d.document;
  const ht = a.montant;
  return (
    <article className="piece">
      <header className="piece__tete">
        <div>
          <strong>Brévane Froid &amp; Cuisine</strong>
          <div className="demo-discret">{String(a.faits?.agence ?? "")}</div>
        </div>
        <div className="piece__ref">
          <strong>Devis</strong>
          <div className="demo-discret">Réf. {a.id.split(":").pop()}</div>
          <div className="demo-discret">{dateLongue(a.echeance ?? null)}</div>
        </div>
      </header>
      <div className="piece__client">
        <span className="demo-discret">Client</span>
        <strong>{a.client_nom}</strong>
        <span className="demo-discret">{a.client_id}{a.machine_id ? ` · machine ${a.machine_id}` : ""}</span>
      </div>
      {doc && <div className="piece__lettre">{doc.corps}</div>}
      <table className="piece__lignes">
        <thead>
          <tr><th>Désignation</th><th>Montant HT</th></tr>
        </thead>
        <tbody>
          {(a.calcul ?? []).map((l, i) => (
            <tr key={i}>
              <td>{l.libelle}{l.source ? <span className="demo-discret"> — {l.source}</span> : null}</td>
              <td>{euros(l.montant)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td>Total HT</td><td>{euros(ht)}</td></tr>
          <tr><td>TVA 20 %</td><td>{euros(ht * TVA)}</td></tr>
          <tr><td><strong>Total TTC</strong></td><td><strong>{euros(ht * (1 + TVA))}</strong></td></tr>
        </tfoot>
      </table>
      <div className="piece__accord">Bon pour accord — date et signature du client</div>
      <ol className="piece__sources">
        {d.preuves.slice(0, 5).map((p, i) => (
          <li key={i}>
            [{i + 1}] {p.libelle} · <span className="demo-source">{p.fichier.split("/").pop()}{p.ligne ? `, ligne ${nombre(p.ligne)}` : ""}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}

export default function Chapitre3({ suivant }: { suivant: (n: number, replique?: string) => void }) {
  const { data, error, isLoading } = useDossierDevis();
  const qc = useQueryClient();
  const ouvrir = useOuvrirPanneau();
  useFluxDemo();

  const devis = useActionDemo(data?.devis_action_id ?? null);
  const [redaction, setRedaction] = useState<"" | "en-cours" | "echec">("");
  const [envoi, setEnvoi] = useState<"" | "en-cours" | "echec">("");
  const [annulable, setAnnulable] = useState(false);
  const demandee = useRef<string | null>(null);
  const doc = devis.data?.document;

  // À l'arrivée de la demande, l'agent Devis rédige avec le vrai modèle (une fois par dossier).
  useEffect(() => {
    const id = data?.devis_action_id;
    if (!id || !devis.data || demandee.current === id) return;
    if (doc && doc.origine !== "gabarit") return;
    demandee.current = id;
    setRedaction("en-cours");
    envoyer<ActionDetail>(`/api/actions/${encodeURIComponent(id)}/rediger`)
      .then((d) => {
        qc.setQueryData(["demo", "action", id], d);
        qc.invalidateQueries({ queryKey: ["demo", "devis"] });
        setRedaction("");
      })
      .catch(() => setRedaction("echec"));
  }, [data?.devis_action_id, devis.data, doc, qc]);

  // « Annuler » reste proposé quelques secondes après l'envoi : il passe par la vraie route retablir.
  useEffect(() => {
    if (!annulable) return;
    const t = window.setTimeout(() => setAnnulable(false), 8000);
    return () => window.clearTimeout(t);
  }, [annulable]);

  const id = data?.devis_action_id ?? null;
  const statut = devis.data?.statut;
  const envoye = statut === "deposee" || statut === "encaissee";

  const envoyerDevis = async () => {
    if (!id) return;
    setEnvoi("en-cours");
    try {
      const r = await envoyer<ActionDetail>(`/api/actions/${encodeURIComponent(id)}/valider`);
      qc.setQueryData(["demo", "action", id], r);
      await qc.invalidateQueries({ queryKey: ["demo"] });
      setEnvoi("");
      setAnnulable(true);
    } catch {
      setEnvoi("echec");
    }
  };

  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  const m = data.mesures;
  const d = data.dossier;
  const ev = data.evenement_terrain;
  const envoiLe = data.etapes.find((e) => e.cle === "envoi")?.fait_le;

  const annuler = async () => {
    if (!id) return;
    const r = await envoyer<ActionDetail>(`/api/actions/${encodeURIComponent(id)}/retablir`);
    qc.setQueryData(["demo", "action", id], r);
    setAnnulable(false);
    await qc.invalidateQueries({ queryKey: ["demo"] });
  };
  const ouvrirDevis = () => devis.data && ouvrir({ titre: doc?.objet ?? devis.data.action.titre, contenu: <PieceDevis d={devis.data} /> });

  return (
    <>
      <CitationEntretien c={data.citation} />

      <MessageRadar>
        <p>
          Les devis disent autre chose. Sur les douze derniers mois, {nombre(m.part_devis_rapides_pct, 1)}&nbsp;% seulement sont partis en
          deux jours ou moins, et le délai médian d'envoi est de {nombre(m.delai_median_envoi_jours)} jours
          <Source n={1} fichier="devis.csv" detail={m.source} />. Or un devis qui part vite est signé {nombre(m.signature_rapide_pct, 1)}&nbsp;%
          du temps, contre {nombre(m.signature_lente_pct, 1)}&nbsp;% quand il attend
          <Source n={2} fichier="devis.csv" detail="Statut des devis envoyés en deux jours ou moins, comparé aux autres, sur 12 mois." />.
        </p>
        <p>
          Suivons un dossier réel. Le {dateLongue(d.date)}, {d.technicien_nom} intervient chez {d.client_nom} sur la{" "}
          {minusculeInitiale(d.machine)}
          {d.fluide ? ` au ${d.fluide}` : ""}
          {d.age_ans != null ? ` de ${nombre(d.age_ans)} ans` : ""}. Quand il demande le devis depuis son téléphone, il arrive ici.
        </p>
      </MessageRadar>

      <ol className="demo-frise" aria-label="Étapes du dossier">
        {data.etapes.map((e) => (
          <li key={e.cle} className={`demo-frise__etape${e.fait_le ? " demo-frise__etape--faite" : ""}`}>
            <span className="demo-frise__point" aria-hidden="true" />
            {e.libelle}
            {e.fait_le && <span className="demo-discret"> {heure(e.fait_le)}</span>}
          </li>
        ))}
      </ol>

      {!ev && (
        <div className="demo-attente">
          <span className="demo-attente__point" aria-hidden="true" />
          <span>
            En attente de {d.technicien_nom}. La carte apparaîtra ici dès son geste.{" "}
            <button type="button" className="demo-lien" onClick={() => window.open("/terrain", "radar-technicien", "width=390,height=844")}>
              Ouvrir l'appli terrain dans une fenêtre
            </button>
          </span>
        </div>
      )}

      {ev && (
        <div className="demo-evenement" key={ev.horodatage}>
          <span className="demo-initiales" aria-hidden="true">
            {ev.technicien_nom
              .split(" ")
              .map((x) => x[0])
              .join("")}
          </span>
          <div>
            <div>
              <strong>{ev.technicien_nom}</strong>
              {ev.metier ? <span className="demo-discret">, {ev.metier.toLowerCase()}</span> : null}
              <span className="demo-discret"> · {ilYa(ev.horodatage)}</span>
            </div>
            <div className="demo-discret">Sur {ev.ou}</div>
            {ev.dit && <p className="demo-evenement__dit">« {ev.dit} »</p>}
            {ev.gestes.length > 0 && <p className="demo-discret">{ev.gestes.join(" · ")}</p>}
          </div>
        </div>
      )}

      {id && devis.data && !envoye && (
        <section className="demo-carte">
          <h3 className="demo-carte__titre">{doc?.objet ?? devis.data.action.titre}</h3>
          <p>
            Devis de remplacement à {euros(devis.data.action.montant)} hors taxes, au prix médian des remplacements comparables acceptés
            <Source n={3} fichier="devis.csv" detail={(devis.data.action.calcul ?? [])[0]?.libelle ?? "Prix médian des devis acceptés"} />.
          </p>
          <p className="demo-agents">
            {redaction === "en-cours"
              ? "L'agent Devis rédige…"
              : redaction === "echec"
                ? "Le modèle n'a pas répondu : texte préparé par le code, contrôlé par le Vérificateur."
                : doc?.origine === "ia"
                  ? `Rédigé par l'agent Devis (${doc.modele}), contrôlé par le Vérificateur${doc.redige_le ? `, ${ilYa(doc.redige_le)}` : ""}.`
                  : "Préparé par le code, contrôlé par le Vérificateur."}
          </p>
          <div className="demo-carte__pied">
            <button type="button" className="demo-lien" onClick={ouvrirDevis}>
              Ouvrir le devis
            </button>
            {envoi === "echec" && <span className="demo-erreur">L'envoi n'a pas abouti. Réessayer.</span>}
            <button type="button" className="demo-bouton" onClick={envoyerDevis} disabled={envoi === "en-cours" || redaction === "en-cours"}>
              {envoi === "en-cours" ? "Envoi…" : "Valider et envoyer"}
              <kbd className="demo-kbd">↵</kbd>
            </button>
          </div>
        </section>
      )}

      {id && envoye && (
        <div className="demo-envoye">
          <span>
            <strong>Envoyé</strong> aujourd'hui{envoiLe ? ` à ${heure(envoiLe).replace(":", " h ")}` : ""}
            <span className="demo-discret"> · boîte d'envoi de démonstration, rien n'est parti réellement</span>
          </span>
          <span className="demo-envoye__actions">
            {annulable && (
              <button type="button" className="demo-lien" onClick={annuler}>
                Annuler
              </button>
            )}
            <button type="button" className="demo-lien" onClick={ouvrirDevis}>
              Ouvrir
            </button>
          </span>
        </div>
      )}

      {envoye && (
        <>
          <MessageRadar>
            <p>Ce dossier n'est pas isolé.</p>
          </MessageRadar>
          <div className="demo-suggestions">
            <button type="button" className="demo-choix" onClick={() => suivant(4, "Voir le marché R404A")}>
              Voir le marché R404A
            </button>
          </div>
        </>
      )}
      <EnvoiClavier actif={!!id && !!devis.data && !envoye && envoi !== "en-cours" && redaction !== "en-cours"} onEnvoi={envoyerDevis} />
    </>
  );
}

/** ↵ valide la carte en cours (hors champs de saisie et boutons). */
function EnvoiClavier({ actif, onEnvoi }: { actif: boolean; onEnvoi: () => void }) {
  const rappel = useRef(onEnvoi);
  rappel.current = onEnvoi;
  useEffect(() => {
    if (!actif) return;
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "Enter" && !(t && ["INPUT", "TEXTAREA", "BUTTON", "A", "SELECT"].includes(t.tagName))) rappel.current();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [actif]);
  return null;
}
