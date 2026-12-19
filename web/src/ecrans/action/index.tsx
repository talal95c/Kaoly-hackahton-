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

export const ecran: DefinitionEcran = { chemin: "/actions/:id", titre: "Fiche d'action", ordre: 11, navigation: null };

const MESSAGES: Record<VerbeAction, string> = {
  valider: "Validée : le document est déposé dans la boîte d'envoi de démonstration.",
  ignorer: "Action ignorée. Elle reste consultable et peut être rétablie.",
  encaisser: "Marquée encaissée : le compteur est à jour.",
  retablir: "Action remise à valider.",
  rediger: "Document régénéré et contrôlé.",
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
        if (verbe === "rediger") setErreurRedaction(e instanceof ErreurApi && e.statut === 429 ? `Régénération impossible : ${e.message}` : messageErreur(e));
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
            Valider et déposer
          </Bouton>
          <Bouton grand icone="ignorer" chargement={enCours === "ignorer"} disabled={occupe} onClick={() => decider("ignorer")}>
            Ignorer
          </Bouton>
        </>
      ) : null}
      {statut === "validee" || statut === "deposee" ? (
        <Bouton variante="succes" grand icone="euro" chargement={enCours === "encaisser"} disabled={occupe} onClick={() => decider("encaisser")}>
          Marquer encaissé
        </Bouton>
      ) : null}
      {statut !== "a_valider" ? (
        <Bouton grand variante="discret" icone="relancer" chargement={enCours === "retablir"} disabled={occupe} onClick={() => decider("retablir")}>
          Rétablir à valider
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
          <Etiquette ton="succes" pastille titre="La ligne a été relue dans le socle au moment de l'affichage">
            Relue en direct dans le socle
          </Etiquette>
        ) : (
          <Etiquette ton="alerte" pastille>
            Introuvable dans le socle
          </Etiquette>
        )}
      </div>
      <p className="preuve__source">
        <Icone nom="document" taille={14} />
        <span className="mono">{p.fichier}</span>
        {typeof p.ligne === "number" ? <span className="num">ligne {formatNombre(p.ligne)}</span> : null}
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
            {ouverte ? "Masquer la ligne complète" : `Voir la ligne complète (${pluriel(complete.length, "colonne")})`}
          </button>
          {ouverte ? (
            <div className="preuve__complete">
              <Tableau legende={`Ligne complète de ${p.fichier}`}>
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
        toast("Document enregistré et contrôlé de nouveau.");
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
          <h2>{doc ? `${libelleTypeDocument(doc.type_document)} prêt${doc.type_document === "facture" || doc.type_document === "relance" || doc.type_document === "proposition" ? "e" : ""}` : "Document"}</h2>
          {doc ? <OrigineDocument doc={doc} /> : null}
        </div>
      }
      actions={
        edition ? null : (
          <>
            {doc ? (
              <Bouton variante="discret" icone="crayon" onClick={() => setEdition({ objet: doc.objet, corps: doc.corps })} disabled={redaction}>
                Modifier
              </Bouton>
            ) : null}
            <Bouton icone="ia" chargement={redaction} disabled={enCours !== null && !redaction} onClick={() => decider("rediger")}>
              {redaction ? "Rédaction en cours…" : doc ? "Régénérer" : "Rédiger"}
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
          Le modèle rédige le document à partir des faits calculés ; le contrôleur vérifiera chaque nombre avant affichage.
        </p>
      ) : null}
      {!doc && !edition ? (
        <EtatVide titre="Pas encore de document pour cette action" texte="Lancez la rédaction : le modèle écrit, le code contrôle chaque valeur." />
      ) : edition ? (
        <div className="pile">
          <Champ libelle="Objet" value={edition.objet} onChange={(e) => setEdition({ ...edition, objet: e.target.value })} />
          <ZoneTexte libelle="Corps du document" rows={14} value={edition.corps} onChange={(e) => setEdition({ ...edition, corps: e.target.value })} />
          <div className="rang">
            <Bouton variante="principal" icone="coche" chargement={modifier.isPending} disabled={!edition.objet.trim() || !edition.corps.trim()} onClick={enregistrer}>
              Enregistrer
            </Bouton>
            <Bouton variante="discret" onClick={() => setEdition(null)} disabled={modifier.isPending}>
              Annuler
            </Bouton>
          </div>
        </div>
      ) : doc ? (
        <div className={redaction ? "document document--attente" : "document"}>
          {doc.destinataire ? (
            <p className="document__ligne">
              <span className="discret">À</span> {doc.destinataire}
            </p>
          ) : null}
          <p className="document__ligne">
            <span className="discret">Objet</span> <strong>{doc.objet}</strong>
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
  if (!c) return <p className="verdict verdict--neutre">Document non contrôlé.</p>;
  const ecarts = c.ecarts ?? [];
  return (
    <div className={c.conforme ? "verdict verdict--ok" : "verdict verdict--ecart"}>
      <Icone nom={c.conforme ? "coche" : "alerte"} taille={16} />
      <div>
        <strong>{c.conforme ? "Contrôlé par le code : conforme" : "Contrôlé par le code : écarts trouvés"}</strong>
        <span>
          {" "}
          · {pluriel(c.verifies ?? 0, "valeur vérifiée", "valeurs vérifiées")} dans le texte, {ecarts.length === 0 ? "aucun écart" : pluriel(ecarts.length, "écart")}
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
    `${formatNombre(doc.jetons_entree ?? 0)} jetons lus`,
    `${formatNombre(doc.jetons_sortie ?? 0)} écrits`,
    formatCout(doc.cout_eur ?? 0),
    doc.duree_ms ? formatDuree(doc.duree_ms) : null,
    (doc.tentatives ?? 1) > 1 ? pluriel(doc.tentatives ?? 1, "tentative") : null,
    doc.version_prompt ? `consigne ${doc.version_prompt}` : null,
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
      <nav className="fil-ariane" aria-label="Fil d'Ariane">
        <Link to="/file">File d'actions</Link> ›{" "}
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
              <dt>Échéance</dt>
              <dd>
                {a.echeance ? <DateFr valeur={a.echeance} /> : "Sans échéance"}
                {a.echeance ? <span className={jours !== null && jours < 0 ? "texte-alerte" : "discret"}> · {formatDelai(jours)}</span> : null}
                {a.echeance_libelle ? <span className="discret petit bloc">{a.echeance_libelle}</span> : null}
              </dd>
            </div>
            <div>
              <dt>Chance d'aboutir</dt>
              <dd className="num">{formatPourcent(a.probabilite ?? 1)}</dd>
            </div>
          </dl>
        </div>
        <div className="fiche-montant">
          <span className="chiffre__libelle">Montant</span>
          <span className="fiche-montant__valeur num">{formatMontant(a.montant)}</span>
          <span className="petit discret">
            {a.unite_montant ?? "HT"} · {libelleNature(a.nature_montant)}
          </span>
          <BarreDecision statut={statut} decider={decider} enCours={enCours} />
        </div>
      </header>

      {a.question ? (
        <section className="question" aria-label="Question avant validation">
          <Icone nom="alerte" taille={18} />
          <div className="question__texte">
            <strong>Une vérification avant de valider</strong>
            <p>{a.question}</p>
          </div>
          {statut === "a_valider" ? (
            <div className="rang">
              <Bouton variante="principal" disabled={enCours !== null} onClick={() => decider("valider")}>
                Oui, valider
              </Bouton>
              <Bouton disabled={enCours !== null} onClick={() => decider("ignorer")}>
                Non, ignorer
              </Bouton>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="fiche-grille">
        <div className="pile">
          <Carte titre="Détail du calcul" serre>
            {calcul.length === 0 ? (
              <EtatVide titre="Pas de détail de calcul" texte="Le montant vient directement de la ligne de preuve." />
            ) : (
              <Tableau legende="Détail du calcul">
                <thead>
                  <tr>
                    <th>Ligne</th>
                    <th className="droite">Quantité</th>
                    <th className="droite">Prix unitaire</th>
                    <th className="droite">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {calcul.map((l, i) => (
                    <tr key={i}>
                      <td>
                        {l.libelle}
                        {l.source ? <span className="bloc petit discret">Source : {l.source}</span> : null}
                      </td>
                      <td className="droite">{typeof l.quantite === "number" ? `${formatNombre(l.quantite)}${l.unite ? ` ${l.unite}` : ""}` : "—"}</td>
                      <td className="droite">{typeof l.prix_unitaire === "number" ? formatMontant(l.prix_unitaire) : "—"}</td>
                      <td className="droite">{formatMontant(l.montant)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Total retenu ({a.unite_montant ?? "HT"})</td>
                    <td className="droite">
                      <Montant valeur={a.montant} />
                    </td>
                  </tr>
                </tfoot>
              </Tableau>
            )}
          </Carte>

          <Carte titre={`Preuves (${formatNombre(detail.preuves.length)})`} actions={<span className="petit discret">Lignes des fichiers bruts, relues à l'affichage</span>}>
            {detail.preuves.length === 0 ? (
              <EtatVide titre="Aucune preuve attachée" />
            ) : (
              <ul className="preuves">
                {detail.preuves.map((p, i) => (
                  <PreuveCarte key={`${p.fichier}-${p.cle}-${i}`} p={p} />
                ))}
              </ul>
            )}
          </Carte>

          <Carte titre="Règle appliquée">
            <div className="pile" style={{ gap: 8 }}>
              <p>{m.regle}</p>
              <p className="petit discret">
                {m.source_regle ? <>Source : {m.source_regle} · </> : null}
                Référence <span className="mono" title={a.regle_id}>{regleLisible(a.regle_id)}</span>
              </p>
              {m.entretien ? (
                <blockquote className="citation">
                  « {m.entretien.citation} »<span className="bloc petit discret">— {m.entretien.qui}</span>
                </blockquote>
              ) : null}
            </div>
          </Carte>
        </div>

        <div className="pile">
          <CarteDocument detail={detail} decider={decider} enCours={enCours} erreurRedaction={erreurRedaction} />
          <Carte titre="Historique">
            {detail.evenements.length === 0 ? (
              <EtatVide titre="Aucun événement" />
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
              Rédaction : {libelleNiveau(m.niveau_redaction)}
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
          <Link to="/file">File d'actions</Link>
        </nav>
        <EtatErreur titre="Cette action n'a pas pu être ouverte" erreur={requete.error} onReessayer={() => void requete.refetch()} />
      </div>
    );
  return <Fiche detail={requete.data} />;
}
