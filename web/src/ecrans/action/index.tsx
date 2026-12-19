// Écran 2 du bureau : la fiche complète d'une action (preuves relues, calcul, document, historique).
// Repris de la fiche de secours (ecrans/fiche-brute), dont il partage les styles, avec les liens vers la file du bureau.
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ErreurApi, messageErreur } from "../../api/client";
import { useAction, useDecision, useMeta, useModifierDocument } from "../../api/hooks";
import type { ActionDetail, DocumentAction, PreuveRelue, Statut, VerbeAction } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { memoriserDocument } from "../../radar/documents";
import { Bouton, Carte, Champ, CodeModule, DateFr, EtatErreur, EtatVide, Etiquette, EtiquetteStatut, Icone, Montant, SqueletteLignes, Tableau, ZoneTexte, useToast } from "../../design";
import {
  formatCout,
  formatDate,
  formatDelai,
  formatDuree,
  formatMontant,
  formatNombre,
  formatPourcent,
  formatValeurBrute,
  joursAvant,
  libelleActeur,
  libelleEvenement,
  libelleNature,
  libelleNiveau,
  libelleOrigine,
  libelleSite,
  libelleTypeAction,
  libelleTypeDocument,
  pluriel,
  texteHumain,
} from "../../format";
import "../fiche-brute/styles.css";

export const ecran: DefinitionEcran = { chemin: "/actions/:id", titre: "Action details", ordre: 11, navigation: null };

const MESSAGES: Record<VerbeAction, string> = {
  valider: "Approved: the document is in the demo outbox.",
  ignorer: "Action dismissed. You can still view and restore it.",
  encaisser: "Marked as paid: the counter is up to date.",
  retablir: "Action moved back to review.",
  rediger: "Document regenerated and checked.",
};

const regleLisible = (id: string) => id.split(".").map(texteHumain).join(" › ");

function useDecider(id: string) {
  const decision = useDecision(id);
  const toast = useToast();
  const [enCours, setEnCours] = useState<VerbeAction | null>(null);
  const [erreurRedaction, setErreurRedaction] = useState<string | null>(null);
  const decider = (verbe: VerbeAction) => {
    setEnCours(verbe);
    if (verbe === "rediger") setErreurRedaction(null);
    decision.mutate(verbe, {
      onSuccess: () => toast(MESSAGES[verbe]),
      onError: (e) => {
        if (verbe === "rediger") setErreurRedaction(e instanceof ErreurApi && e.statut === 429 ? `Could not regenerate: ${e.message}` : messageErreur(e));
        toast(messageErreur(e), "erreur");
      },
      onSettled: () => setEnCours(null),
    });
  };
  return { decider, enCours, erreurRedaction };
}

function BarreDecision({ statut, decider, enCours }: { statut: Statut; decider: (v: VerbeAction) => void; enCours: VerbeAction | null }) {
  const occupe = enCours !== null;
  return (
    <div className="barre-decision">
      {statut === "a_valider" ? (
        <>
          <Bouton variante="principal" grand icone="coche" chargement={enCours === "valider"} disabled={occupe} onClick={() => decider("valider")}>
            Approve and send
          </Bouton>
          <Bouton grand icone="ignorer" chargement={enCours === "ignorer"} disabled={occupe} onClick={() => decider("ignorer")}>
            Dismiss
          </Bouton>
        </>
      ) : null}
      {statut === "validee" || statut === "deposee" ? (
        <Bouton variante="succes" grand icone="euro" chargement={enCours === "encaisser"} disabled={occupe} onClick={() => decider("encaisser")}>
          Mark as paid
        </Bouton>
      ) : null}
      {statut !== "a_valider" ? (
        <Bouton grand variante="discret" icone="relancer" chargement={enCours === "retablir"} disabled={occupe} onClick={() => decider("retablir")}>
          Move back to review
        </Bouton>
      ) : null}
    </div>
  );
}

function PreuveCarte({ p }: { p: PreuveRelue }) {
  const [ouverte, setOuverte] = useState(false);
  const extrait = Object.entries(p.extrait ?? {});
  const complete = Object.entries(p.ligne_socle ?? {});
  return (
    <li className="preuve">
      <div className="preuve__tete">
        <span className="preuve__libelle">{p.libelle}</span>
        {p.trouvee ? (
          <Etiquette ton="succes" pastille titre="This row was re-read from the source data when the page loaded">
            Verified live in source data
          </Etiquette>
        ) : (
          <Etiquette ton="alerte" pastille>
            Not found in source data
          </Etiquette>
        )}
      </div>
      <p className="preuve__source">
        <Icone nom="document" taille={14} />
        <span className="mono">{p.fichier}</span>
        {typeof p.ligne === "number" ? <span className="num">row {formatNombre(p.ligne)}</span> : null}
        <span className="discret">· {p.cle}</span>
      </p>
      {extrait.length > 0 ? (
        <dl className="preuve__extrait">
          {extrait.map(([cle, valeur]) => (
            <div key={cle}>
              <dt title={cle}>{texteHumain(cle)}</dt>
              <dd>{formatValeurBrute(valeur)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {complete.length > 0 ? (
        <>
          <button type="button" className="preuve__deplier" aria-expanded={ouverte} onClick={() => setOuverte((o) => !o)}>
            <Icone nom={ouverte ? "moins" : "plus"} taille={14} />
            {ouverte ? "Hide full row" : `Show full row (${pluriel(complete.length, "column")})`}
          </button>
          {ouverte ? (
            <div className="preuve__complete">
              <Tableau legende={`Full row from ${p.fichier}`}>
                <tbody>
                  {complete.map(([cle, valeur]) => (
                    <tr key={cle}>
                      <th scope="row" title={cle}>
                        {texteHumain(cle)}
                      </th>
                      <td className={valeur === null || valeur === "" ? "discret" : undefined}>{formatValeurBrute(valeur)}</td>
                    </tr>
                  ))}
                </tbody>
              </Tableau>
            </div>
          ) : null}
        </>
      ) : null}
    </li>
  );
}

function CarteDocument({ detail, decider, enCours, erreurRedaction }: { detail: ActionDetail; decider: (v: VerbeAction) => void; enCours: VerbeAction | null; erreurRedaction: string | null }) {
  const doc = detail.document;
  const modifier = useModifierDocument(detail.action.id);
  const toast = useToast();
  const [edition, setEdition] = useState<{ objet: string; corps: string } | null>(null);
  const redaction = enCours === "rediger";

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
    <Carte
      id="document"
      className="carte-document"
      titre={
        <div className="pile" style={{ gap: 2 }}>
          <h2>{doc ? `${libelleTypeDocument(doc.type_document)} ready` : "Document"}</h2>
          {doc ? <OrigineDocument doc={doc} /> : null}
        </div>
      }
      actions={
        edition ? null : (
          <>
            {doc ? (
              <Bouton variante="discret" icone="crayon" onClick={() => setEdition({ objet: doc.objet, corps: doc.corps })} disabled={redaction}>
                Edit
              </Bouton>
            ) : null}
            <Bouton icone="ia" chargement={redaction} disabled={enCours !== null && !redaction} onClick={() => decider("rediger")}>
              {redaction ? "Drafting…" : doc ? "Regenerate" : "Draft"}
            </Bouton>
          </>
        )
      }
    >
      {erreurRedaction ? (
        <p className="bandeau bandeau--alerte" role="alert">
          {erreurRedaction}
        </p>
      ) : null}
      {redaction ? (
        <p className="bandeau bandeau--info" role="status">
          The model is drafting the document from the computed facts; every number is checked before it is shown.
        </p>
      ) : null}
      {!doc && !edition ? (
        <EtatVide titre="No document for this action yet" texte="Start drafting: the model writes, the code checks every value." />
      ) : edition ? (
        <div className="pile">
          <Champ libelle="Subject" value={edition.objet} onChange={(e) => setEdition({ ...edition, objet: e.target.value })} />
          <ZoneTexte libelle="Document body" rows={14} value={edition.corps} onChange={(e) => setEdition({ ...edition, corps: e.target.value })} />
          <div className="rang">
            <Bouton variante="principal" icone="coche" chargement={modifier.isPending} disabled={!edition.objet.trim() || !edition.corps.trim()} onClick={enregistrer}>
              Save
            </Bouton>
            <Bouton variante="discret" onClick={() => setEdition(null)} disabled={modifier.isPending}>
              Cancel
            </Bouton>
          </div>
        </div>
      ) : doc ? (
        <div className={redaction ? "document document--attente" : "document"}>
          {doc.destinataire ? (
            <p className="document__ligne">
              <span className="discret">To</span> {doc.destinataire}
            </p>
          ) : null}
          <p className="document__ligne">
            <span className="discret">Subject</span> <strong>{doc.objet}</strong>
          </p>
          <div className="document__corps">{doc.corps}</div>
          <VerdictControle doc={doc} />
          <UsageDocument doc={doc} />
        </div>
      ) : null}
    </Carte>
  );
}

function OrigineDocument({ doc }: { doc: DocumentAction }) {
  return (
    <span className="origine-document">
      <Icone nom={doc.origine === "ia" ? "ia" : doc.origine === "modifie" ? "crayon" : "document"} taille={14} />
      {libelleOrigine(doc.origine, doc.modele, doc.precalcule, doc.redige_le)}
      {doc.origine === "ia" && !doc.precalcule && doc.redige_le ? <span className="discret"> · {formatDate(doc.redige_le)}</span> : null}
    </span>
  );
}

function VerdictControle({ doc }: { doc: DocumentAction }) {
  const c = doc.controle;
  if (!c) return <p className="verdict verdict--neutre">Document not checked.</p>;
  const ecarts = c.ecarts ?? [];
  return (
    <div className={c.conforme ? "verdict verdict--ok" : "verdict verdict--ecart"}>
      <Icone nom={c.conforme ? "coche" : "alerte"} taille={16} />
      <div>
        <strong>{c.conforme ? "Checked by code: all values match" : "Checked by code: discrepancies found"}</strong>
        <span>
          {" "}
          · {pluriel(c.verifies ?? 0, "value checked", "values checked")} in the text, {ecarts.length === 0 ? "no discrepancies" : pluriel(ecarts.length, "discrepancy", "discrepancies")}
        </span>
        {ecarts.length > 0 ? (
          <ul>
            {ecarts.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function UsageDocument({ doc }: { doc: DocumentAction }) {
  if (doc.origine !== "ia" && !(doc.jetons_entree || doc.jetons_sortie)) return null;
  const morceaux = [
    `${formatNombre(doc.jetons_entree ?? 0)} tokens in`,
    `${formatNombre(doc.jetons_sortie ?? 0)} out`,
    formatCout(doc.cout_eur ?? 0),
    doc.duree_ms ? formatDuree(doc.duree_ms) : null,
    (doc.tentatives ?? 1) > 1 ? pluriel(doc.tentatives ?? 1, "attempt") : null,
    doc.version_prompt ? `prompt ${doc.version_prompt}` : null,
  ].filter(Boolean);
  return <p className="usage-document num">{morceaux.join(" · ")}</p>;
}

function Fiche({ detail }: { detail: ActionDetail }) {
  const { action: a, module: m, statut } = detail;
  const { hash, key } = useLocation();
  const objet = detail.document?.objet;
  useEffect(() => {
    if (objet) memoriserDocument({ id: a.id, titre: objet, client: a.client_nom });
  }, [a.id, a.client_nom, key, objet]);
  useEffect(() => {
    if (hash !== "#document") return;
    const frame = requestAnimationFrame(() => document.getElementById("document")?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);
  const meta = useMeta();
  const { decider, enCours, erreurRedaction } = useDecider(a.id);
  const jours = joursAvant(a.echeance, meta.data?.date_reference);
  const calcul = a.calcul ?? [];

  return (
    <div className="page fiche">
      <nav className="fil-ariane" aria-label="Breadcrumb">
        <Link to="/file">Action queue</Link> ›{" "}
        <Link to={`/file?module=${encodeURIComponent(m.id)}`}>
          {m.code} · {m.nom}
        </Link>
      </nav>

      <header className="fiche-tete">
        <div className="fiche-tete__texte">
          <div className="rang">
            <CodeModule code={m.code} titre={m.nom} />
            <span className="petit discret">{libelleTypeAction(a.type_action)}</span>
            <EtiquetteStatut statut={statut} />
          </div>
          <h1>{a.titre}</h1>
          <p className="fiche-tete__resume">{a.resume}</p>
          <dl className="fiche-tete__faits">
            <div>
              <dt>Client</dt>
              <dd>
                {a.client_nom} <span className="discret">· {libelleSite(a.site)}</span>
              </dd>
            </div>
            {a.machine_id ? (
              <div>
                <dt>Machine</dt>
                <dd className="mono">{a.machine_id}</dd>
              </div>
            ) : null}
            <div>
              <dt>Due date</dt>
              <dd>
                {a.echeance ? <DateFr valeur={a.echeance} /> : "No due date"}
                {a.echeance ? <span className={jours !== null && jours < 0 ? "texte-alerte" : "discret"}> · {formatDelai(jours)}</span> : null}
                {a.echeance_libelle ? <span className="discret petit bloc">{a.echeance_libelle}</span> : null}
              </dd>
            </div>
            <div>
              <dt>Likelihood</dt>
              <dd className="num">{formatPourcent(a.probabilite ?? 1)}</dd>
            </div>
          </dl>
        </div>
        <div className="fiche-montant">
          <span className="chiffre__libelle">Amount</span>
          <span className="fiche-montant__valeur num">{formatMontant(a.montant)}</span>
          <span className="petit discret">
            {a.unite_montant ?? "excl. VAT"} · {libelleNature(a.nature_montant)}
          </span>
          <BarreDecision statut={statut} decider={decider} enCours={enCours} />
        </div>
      </header>

      {a.question ? (
        <section className="question" aria-label="Question before approval">
          <Icone nom="alerte" taille={18} />
          <div className="question__texte">
            <strong>One check before approving</strong>
            <p>{a.question}</p>
          </div>
          {statut === "a_valider" ? (
            <div className="rang">
              <Bouton variante="principal" disabled={enCours !== null} onClick={() => decider("valider")}>
                Yes, approve
              </Bouton>
              <Bouton disabled={enCours !== null} onClick={() => decider("ignorer")}>
                No, dismiss
              </Bouton>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="fiche-grille">
        <div className="pile">
          <Carte titre="Calculation breakdown" serre>
            {calcul.length === 0 ? (
              <EtatVide titre="No breakdown" texte="The amount comes straight from the evidence row." />
            ) : (
              <Tableau legende="Calculation breakdown">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="droite">Quantity</th>
                    <th className="droite">Unit price</th>
                    <th className="droite">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {calcul.map((l, i) => (
                    <tr key={i}>
                      <td>
                        {l.libelle}
                        {l.source ? <span className="bloc petit discret">Source: {l.source}</span> : null}
                      </td>
                      <td className="droite">{typeof l.quantite === "number" ? `${formatNombre(l.quantite)}${l.unite ? ` ${l.unite}` : ""}` : "—"}</td>
                      <td className="droite">{typeof l.prix_unitaire === "number" ? formatMontant(l.prix_unitaire) : "—"}</td>
                      <td className="droite">{formatMontant(l.montant)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Total ({a.unite_montant ?? "excl. VAT"})</td>
                    <td className="droite">
                      <Montant valeur={a.montant} />
                    </td>
                  </tr>
                </tfoot>
              </Tableau>
            )}
          </Carte>

          <Carte titre={`Evidence (${formatNombre(detail.preuves.length)})`} actions={<span className="petit discret">Rows from the raw files, re-read on load</span>}>
            {detail.preuves.length === 0 ? (
              <EtatVide titre="No evidence attached" />
            ) : (
              <ul className="preuves">
                {detail.preuves.map((p, i) => (
                  <PreuveCarte key={`${p.fichier}-${p.cle}-${i}`} p={p} />
                ))}
              </ul>
            )}
          </Carte>

          <Carte titre="Rule applied">
            <div className="pile" style={{ gap: 8 }}>
              <p>{m.regle}</p>
              <p className="petit discret">
                {m.source_regle ? <>Source: {m.source_regle} · </> : null}
                Reference <span className="mono" title={a.regle_id}>{regleLisible(a.regle_id)}</span>
              </p>
              {m.entretien ? (
                <blockquote className="citation">
                  “{m.entretien.citation}”<span className="bloc petit discret">— {m.entretien.qui}</span>
                </blockquote>
              ) : null}
            </div>
          </Carte>
        </div>

        <div className="pile">
          <CarteDocument detail={detail} decider={decider} enCours={enCours} erreurRedaction={erreurRedaction} />
          <Carte titre="History">
            {detail.evenements.length === 0 ? (
              <EtatVide titre="No events yet" />
            ) : (
              <ol className="historique">
                {[...detail.evenements].reverse().map((e, i) => (
                  <li key={e.id ?? i}>
                    <span className="historique__point" aria-hidden />
                    <div>
                      <strong>{libelleEvenement(e.type)}</strong>
                      <span className="discret"> · {libelleActeur(e.acteur ?? "radar")}</span>
                      <span className="bloc petit discret">
                        <DateFr valeur={e.horodatage} heure />
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <p className="petit discret" style={{ marginTop: 12 }}>
              Drafting: {libelleNiveau(m.niveau_redaction)}
            </p>
          </Carte>
        </div>
      </div>
    </div>
  );
}

export default function FicheAction() {
  const { id = "" } = useParams();
  const requete = useAction(id);
  if (requete.isPending)
    return (
      <div className="page">
        <SqueletteLignes lignes={3} hauteur={64} />
        <SqueletteLignes lignes={6} hauteur={36} />
      </div>
    );
  if (requete.isError)
    return (
      <div className="page">
        <nav className="fil-ariane">
          <Link to="/file">Action queue</Link>
        </nav>
        <EtatErreur titre="This action could not be opened" erreur={requete.error} onReessayer={() => void requete.refetch()} />
      </div>
    );
  return <Fiche detail={requete.data} />;
}
