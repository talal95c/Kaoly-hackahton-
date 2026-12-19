/** Dictée du compte rendu : transcription, pièces validées contre le catalogue, puis brouillon de facture au bureau. */
import { useEffect, useState } from "react";
import { useDictee, useGeste, usePieces } from "../../api/hooks";
import type { ActionResume, CarteIntervention } from "../../api/modeles";
import { Bouton, Icone, Montant, classes } from "../../design";
import { formatDuree, formatMontant } from "../../format";
import { Attente, Feuille, MessageErreur, formatChrono, useEnregistreur } from "./outils";
import { Ripple } from "@/components/fabricui/ripple";

interface LignePiece {
  cle: string;
  ref: string | null;
  designation: string;
  quantite: number;
  prix: number | null;
  auCatalogue: boolean;
  cochee: boolean;
}

export function FeuilleDictee({ carte, technicienId, ouverte, onFermer }: { carte: CarteIntervention; technicienId: string; ouverte: boolean; onFermer: () => void }) {
  const dictee = useDictee();
  const geste = useGeste();
  const [texte, setTexte] = useState<string | null>(null);
  const [pieces, setPieces] = useState<LignePiece[]>([]);
  const [infoIa, setInfoIa] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<{ action: ActionResume | null } | null>(null);
  const [recherche, setRecherche] = useState("");
  const catalogue = usePieces(recherche);

  const enregistreur = useEnregistreur(({ audio, nomFichier }) => envoyerAudio(audio, nomFichier));
  const [erreurTest, setErreurTest] = useState<string | null>(null);
  const [chargeTest, setChargeTest] = useState(false);
  const noteDeTest = async () => {
    setErreurTest(null);
    setChargeTest(true);
    try {
      const r = await fetch("/api/demo/note-vocale-test");
      if (!r.ok) throw new Error();
      envoyerAudio(await r.blob(), "note-test.wav");
    } catch {
      setErreurTest("La note vocale de test n'a pas pu être chargée.");
    } finally {
      setChargeTest(false);
    }
  };
  function envoyerAudio(audio: Blob, nomFichier: string) {
    dictee.mutate(
      { planifId: carte.planif_id, technicienId, audio, nomFichier },
      {
        onSuccess: (d) => {
          setTexte(d.transcription);
          setInfoIa(`Transcrit par ${d.modele_ia ?? "l'IA"}${d.duree_ms ? ` en ${formatDuree(d.duree_ms)}` : ""}`);
          setPieces(
            d.pieces.map((p, i) => ({
              cle: `${p.ref ?? "inconnue"}-${i}`,
              ref: p.ref,
              designation: p.designation,
              quantite: Math.max(1, p.quantite || 1),
              prix: p.prix_vente_ht,
              auCatalogue: p.trouvee_au_catalogue && Boolean(p.ref),
              cochee: p.trouvee_au_catalogue && Boolean(p.ref),
            })),
          );
        },
      },
    );
  }

  useEffect(() => {
    if (!ouverte) {
      setTexte(null);
      setPieces([]);
      setInfoIa(null);
      setEnvoi(null);
      setRecherche("");
      dictee.reset();
      geste.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouverte]);

  const changerPiece = (cle: string, modif: Partial<LignePiece>) => setPieces((ps) => ps.map((p) => (p.cle === cle ? { ...p, ...modif } : p)));
  const retenues = pieces.filter((p) => p.cochee && p.auCatalogue && p.ref);

  const confirmer = () => {
    geste.mutate(
      {
        planif_id: carte.planif_id,
        technicien_id: technicienId,
        type: "compte_rendu",
        note: (texte ?? "").trim() || null,
        pieces: retenues.map((p) => ({ ref_piece: p.ref as string, quantite: p.quantite })),
      },
      { onSuccess: (r) => setEnvoi({ action: r.action }) },
    );
  };

  return (
    <Feuille ouverte={ouverte} onFermer={onFermer} titre="Compte rendu">
      <p className="feuille__contexte">
        {carte.client_nom}
        {carte.machine_libelle ? ` · ${carte.machine_libelle}` : ""}
      </p>

      {envoi ? (
        <div className="pile">
          <div className="message-terrain message-terrain--succes" role="status">
            <Icone nom="coche" taille={22} />
            <div>
              <strong>{envoi.action ? "Brouillon de facture envoyé au bureau" : "Compte rendu enregistré"}</strong>
              {envoi.action ? (
                <span className="bloc">
                  {envoi.action.titre} · <Montant valeur={envoi.action.montant} unite={envoi.action.unite_montant} />
                </span>
              ) : (
                <span className="bloc">Il est noté dans le journal, visible par le bureau.</span>
              )}
            </div>
          </div>
          <Bouton variante="principal" grand plein onClick={onFermer}>
            Terminé
          </Bouton>
        </div>
      ) : dictee.isPending ? (
        <Attente texte="Transcription et repérage des pièces…" />
      ) : texte === null ? (
        <div className="pile dictee-depart">
          {dictee.isError ? <MessageErreur erreur={dictee.error} /> : null}
          {enregistreur.erreur ? <MessageErreur erreur={enregistreur.erreur} /> : null}
          {enregistreur.etat === "enregistre" ? (
            <>
              <button type="button" className="micro micro--actif" onClick={enregistreur.arreter}>
                <Ripple state="listening" size={64} label="Dara écoute" />
                <span className="micro__libelle">Arrêter et envoyer</span>
                <span className="micro__chrono num">{formatChrono(enregistreur.duree)}</span>
              </button>
              <p className="discret petit centre">Dites ce que vous avez fait et les pièces posées, avec leur quantité.</p>
            </>
          ) : (
            <>
              <button type="button" className="micro" onClick={() => void enregistreur.demarrer()} disabled={enregistreur.etat === "demande"}>
                <span className="micro__pastille" aria-hidden>
                  <Icone nom="micro" taille={34} />
                </span>
                <span className="micro__libelle">{enregistreur.etat === "demande" ? "Autorisation du micro…" : "Commencer la dictée"}</span>
              </button>
              <p className="discret petit centre">Exemple : « Remplacé le pressostat haute pression, un, et rechargé deux kilos de fluide. »</p>
            </>
          )}
          {erreurTest ? <p className="petit discret centre">{erreurTest}</p> : null}
          <Bouton grand plein variante="discret" chargement={chargeTest} onClick={() => void noteDeTest()} disabled={enregistreur.etat !== "repos"}>
            Utiliser une note vocale de test
          </Bouton>
          <Bouton grand plein variante="discret" icone="crayon" onClick={() => setTexte("")} disabled={enregistreur.etat !== "repos"}>
            Écrire plutôt
          </Bouton>
        </div>
      ) : (
        <div className="pile">
          {infoIa ? <p className="petit discret">{infoIa}. Relisez, corrigez si besoin.</p> : null}
          <label className="champ-terrain">
            <span>Ce qui a été fait</span>
            <textarea rows={5} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Décrivez l'intervention" />
          </label>

          <div className="pile" style={{ gap: 8 }}>
            <h3>Pièces posées</h3>
            {pieces.length === 0 ? <p className="discret petit">Aucune pièce repérée. Ajoutez-en depuis le catalogue si besoin.</p> : null}
            <ul className="pieces-dictee">
              {pieces.map((p) => (
                <li key={p.cle} className={classes("piece-dictee", !p.auCatalogue && "piece-dictee--hors")}>
                  <label className="piece-dictee__choix">
                    <input type="checkbox" checked={p.cochee} disabled={!p.auCatalogue} onChange={(e) => changerPiece(p.cle, { cochee: e.target.checked })} />
                    <span>
                      <strong>{p.designation}</strong>
                      <span className="bloc petit discret">
                        {p.auCatalogue ? (
                          <>
                            <span className="mono">{p.ref}</span>
                            {typeof p.prix === "number" ? ` · ${formatMontant(p.prix)} HT l'unité` : ""}
                          </>
                        ) : (
                          "Pas au catalogue : ne sera pas facturée"
                        )}
                      </span>
                    </span>
                  </label>
                  {p.auCatalogue ? (
                    <div className="quantite" role="group" aria-label={`Quantité de ${p.designation}`}>
                      <button type="button" onClick={() => changerPiece(p.cle, { quantite: Math.max(1, p.quantite - 1) })} aria-label="Une de moins" disabled={p.quantite <= 1}>
                        <Icone nom="moins" taille={20} />
                      </button>
                      <span className="num">{p.quantite}</span>
                      <button type="button" onClick={() => changerPiece(p.cle, { quantite: p.quantite + 1 })} aria-label="Une de plus">
                        <Icone nom="plus" taille={20} />
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            <label className="champ-terrain">
              <span>Ajouter une pièce du catalogue</span>
              <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Référence ou nom, deux lettres minimum" />
            </label>
            {recherche.trim().length >= 2 ? (
              catalogue.isPending ? (
                <p className="petit discret">Recherche dans le catalogue…</p>
              ) : catalogue.isError ? (
                <MessageErreur erreur={catalogue.error} onReessayer={() => void catalogue.refetch()} />
              ) : catalogue.data.length === 0 ? (
                <p className="petit discret">Aucune pièce ne correspond à « {recherche} ».</p>
              ) : (
                <ul className="catalogue">
                  {catalogue.data.slice(0, 8).map((c) => (
                    <li key={c.ref}>
                      <button
                        type="button"
                        onClick={() => {
                          setPieces((ps) => [...ps, { cle: `${c.ref}-${Date.now()}`, ref: c.ref, designation: c.designation, quantite: 1, prix: c.prix_vente_ht, auCatalogue: true, cochee: true }]);
                          setRecherche("");
                        }}
                      >
                        <span>
                          <strong>{c.designation}</strong>
                          <span className="bloc petit discret mono">{c.ref}</span>
                        </span>
                        <span className="num petit">{formatMontant(c.prix_vente_ht)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </div>

          {geste.isError ? <MessageErreur erreur={geste.error} /> : null}
          <Bouton variante="principal" grand plein icone="coche" chargement={geste.isPending} disabled={!(texte ?? "").trim() && retenues.length === 0} onClick={confirmer}>
            {retenues.length > 0 ? `Confirmer et envoyer au bureau (${retenues.length} ${retenues.length > 1 ? "pièces" : "pièce"})` : "Confirmer et envoyer au bureau"}
          </Bouton>
          <Bouton grand plein variante="discret" disabled={geste.isPending} onClick={() => { setTexte(null); setPieces([]); setInfoIa(null); dictee.reset(); }}>
            Recommencer la dictée
          </Bouton>
        </div>
      )}
    </Feuille>
  );
}
