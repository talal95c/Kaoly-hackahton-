import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ActionDetail } from "../../api/modeles";
import { dateLongue, envoyer, euros, heure, nombre, useDossierDevis, useFluxDemo , minusculeInitiale } from "./api";
import { Carte, Chargement, CitationEntretien, Erreur, MessageRadar, Provenance } from "./ui";

async function lireAction(id: string): Promise<ActionDetail> {
  const r = await fetch(`/api/actions/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error("Le dossier n'a pas pu être relu.");
  return r.json();
}

function useActionDemo(id: string | null) {
  return useQuery({ queryKey: ["demo", "action", id], queryFn: () => lireAction(id as string), enabled: !!id });
}

function ouvrirVueTechnicien() {
  window.open("/terrain", "radar-technicien", "width=390,height=844");
}

export default function Chapitre3({ suivant }: { suivant: (n: number) => void }) {
  const { data, error, isLoading } = useDossierDevis();
  const qc = useQueryClient();
  useFluxDemo();

  const devis = useActionDemo(data?.devis_action_id ?? null);
  const facture = useActionDemo(data?.facture_action_id ?? null);
  const [redaction, setRedaction] = useState<"" | "en-cours" | "echec">("");
  const [validation, setValidation] = useState<"" | "en-cours" | "echec">("");
  const demandee = useRef<string | null>(null);

  // À l'arrivée de la demande, Radar rédige le devis avec le vrai modèle (une seule fois par dossier).
  const doc = devis.data?.document;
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

  if (isLoading) return <Chargement />;
  if (error || !data) return <Erreur e={error} />;
  const m = data.mesures;
  const d = data.dossier;
  const statut = devis.data?.statut;
  const envoye = statut === "deposee" || statut === "encaissee";
  const envoiLe = data.etapes.find((e) => e.cle === "envoi")?.fait_le;

  const valider = async () => {
    if (!data.devis_action_id) return;
    setValidation("en-cours");
    try {
      const r = await envoyer<ActionDetail>(`/api/actions/${encodeURIComponent(data.devis_action_id)}/valider`);
      qc.setQueryData(["demo", "action", data.devis_action_id], r);
      await qc.invalidateQueries({ queryKey: ["demo", "devis"] });
      setValidation("");
    } catch {
      setValidation("echec");
    }
  };

  return (
    <>
      <h1>Le fil d'un devis</h1>

      <CitationEntretien c={data.citation} />

      <MessageRadar>
        <p>
          Les devis disent autre chose. Sur les douze derniers mois, {nombre(m.part_devis_rapides_pct, 1)} % seulement sont partis
          en deux jours ou moins, et le délai médian d'envoi est de {nombre(m.delai_median_envoi_jours)} jours.
        </p>
        <p>
          Or un devis qui part vite est signé {nombre(m.signature_rapide_pct, 1)} % du temps, contre{" "}
          {nombre(m.signature_lente_pct, 1)} % quand il attend.
        </p>
        <Provenance>
          <span>Calculé sur {m.source}.</span>
          <span>Règle : un devis demandé doit partir dans les deux jours, au prix des devis acceptés pour le même objet.</span>
        </Provenance>
      </MessageRadar>

      <MessageRadar>
        <p>
          Suivons un dossier réel. Le {dateLongue(d.date)}, {d.technicien_nom} est chez {d.client_nom} pour la{" "}
          {minusculeInitiale(d.machine)} {d.machine_id}
          {d.fluide ? `, au ${d.fluide}` : ""}
          {d.age_ans != null ? `, ${nombre(d.age_ans)} ans` : ""}. Dès qu'il demande le devis sur son téléphone, il arrive ici.
        </p>
      </MessageRadar>

      <ol className="demo-frise" aria-label="Étapes du dossier">
        {data.etapes.map((e) => (
          <li key={e.cle} className={`demo-frise__etape${e.fait_le ? " demo-frise__etape--faite" : ""}`}>
            {e.libelle}
            {e.fait_le ? ` · ${heure(e.fait_le)}` : ""}
          </li>
        ))}
      </ol>

      {!data.devis_action_id && (
        <Carte titre={`En attente de ${d.technicien_nom}`} etat="La carte apparaîtra ici dès son geste, sans recharger la page.">
          <p className="demo-discret">
            Pas de téléphone sous la main ?{" "}
            <button type="button" className="demo-lien" onClick={ouvrirVueTechnicien}>
              Ouvrir la vue du technicien dans une fenêtre mobile
            </button>
          </p>
        </Carte>
      )}

      {data.devis_action_id && (
        <MessageRadar>
          <p>
            {d.technicien_nom} vient de demander le devis de remplacement, depuis la machine.
            {facture.data ? ` Il a aussi dicté son compte rendu : la facture du dépannage est prête, ${euros(facture.data.action.montant)} hors taxes.` : ""}
          </p>
        </MessageRadar>
      )}

      {data.devis_action_id && devis.data && (
        <Carte
          titre={doc?.objet ?? devis.data.action.titre}
          action={
            envoye
              ? undefined
              : { libelle: "Valider et envoyer", onClick: valider, enCours: validation === "en-cours", desactive: redaction === "en-cours" }
          }
          etat={
            envoye
              ? `Envoyé aujourd'hui${envoiLe ? ` à ${heure(envoiLe)}` : ""} · dans les envoyés de démonstration, rien n'est parti réellement.`
              : redaction === "en-cours"
                ? "Radar rédige le devis…"
                : redaction === "echec"
                  ? "Le modèle n'a pas répondu : voici le texte préparé par le code."
                  : validation === "echec"
                    ? "La validation n'a pas abouti, réessayer."
                    : `${euros(devis.data.action.montant)} hors taxes`
          }
        >
          {doc && <div className="demo-document">{doc.corps}</div>}
          <Provenance>
            {(devis.data.action.calcul ?? []).map((l, i) => (
              <span key={i}>
                {l.libelle} : {euros(l.montant)}
                {l.source ? ` (${l.source})` : ""}
              </span>
            ))}
            {devis.data.preuves.slice(0, 4).map((p, i) => (
              <span key={`p${i}`}>
                {p.libelle} · <span className="demo-source">{p.fichier.split("/").pop()}{p.ligne ? `, ligne ${nombre(p.ligne)}` : ""}</span>
              </span>
            ))}
            {doc?.origine === "ia" && <span>Rédigé par {doc.modele}, chaque chiffre posé par le code et vérifié par le contrôleur.</span>}
          </Provenance>
        </Carte>
      )}

      {envoye && (
        <button type="button" className="demo-choix" onClick={() => suivant(4)}>
          Et maintenant, le marché qui vient à nous : le R404A →
        </button>
      )}
    </>
  );
}
