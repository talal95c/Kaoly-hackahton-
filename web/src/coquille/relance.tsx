/** « Relancer Radar » : POST /api/executions puis le flux SSE en direct, accessible partout. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, messageErreur } from "../api/client";
import type { TraceExecution } from "../api/modeles";
import { Bouton, Icone, Tiroir } from "../design";
import { formatDuree, formatMontantArrondi, formatNombre, pluriel, texteHumain } from "../format";

type Etat = "repos" | "demarrage" | "en_cours" | "fini" | "erreur";

interface ContexteRelance {
  lancer: () => void;
  ouvrir: () => void;
  etat: Etat;
}
const Contexte = createContext<ContexteRelance>({ lancer: () => undefined, ouvrir: () => undefined, etat: "repos" });
export const useRelance = () => useContext(Contexte);

export function FournisseurRelance({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState<Etat>("repos");
  const [traces, setTraces] = useState<TraceExecution[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [dejaEnCours, setDejaEnCours] = useState(false);
  const source = useRef<EventSource | null>(null);
  const fin = useRef(false);
  const bas = useRef<HTMLDivElement>(null);

  const fermerFlux = () => {
    source.current?.close();
    source.current = null;
  };
  useEffect(() => fermerFlux, []);
  useEffect(() => {
    bas.current?.scrollIntoView({ block: "nearest" });
  }, [traces.length]);

  const lancer = useCallback(async () => {
    fermerFlux();
    fin.current = false;
    setOuvert(true);
    setTraces([]);
    setErreur(null);
    setEtat("demarrage");
    try {
      const reponse = await api.relancer();
      setDejaEnCours(Boolean(reponse.deja_en_cours));
      setEtat("en_cours");
      const es = new EventSource(api.urlFlux(reponse.execution_id));
      source.current = es;
      es.onmessage = (message) => {
        let trace: TraceExecution;
        try {
          trace = JSON.parse(message.data) as TraceExecution;
        } catch {
          return;
        }
        setTraces((t) => [...t, trace]);
        if (trace.type === "fin") {
          fin.current = true;
          fermerFlux();
          setEtat("fini");
          void client.invalidateQueries();
        } else if (trace.type === "erreur") {
          fin.current = true;
          fermerFlux();
          setErreur(trace.detail ?? "L'exécution s'est arrêtée sur une erreur.");
          setEtat("erreur");
        }
      };
      es.onerror = () => {
        if (fin.current) return;
        fermerFlux();
        setErreur("Le flux en direct s'est interrompu. Les données déjà calculées restent valables.");
        setEtat("erreur");
        void client.invalidateQueries();
      };
    } catch (e) {
      setErreur(messageErreur(e));
      setEtat("erreur");
    }
  }, [client]);

  const valeur = useMemo<ContexteRelance>(() => ({ lancer: () => void lancer(), ouvrir: () => setOuvert(true), etat }), [lancer, etat]);
  const derniere = traces.at(-1);
  const etapes = traces.filter((t) => t.type === "etape");
  const actif = etat === "demarrage" || etat === "en_cours";

  return (
    <Contexte.Provider value={valeur}>
      {children}
      <Tiroir
        ouvert={ouvert}
        onFermer={() => setOuvert(false)}
        titre={
          <div className="rang" style={{ gap: 12 }}>
            <span className={actif ? "balayage balayage--actif" : "balayage"} aria-hidden>
              <Icone nom="radar" taille={22} />
            </span>
            <div>
              <h2>Relancer Radar</h2>
              <p className="petit discret">
                {etat === "demarrage" && "Démarrage de l'exécution…"}
                {etat === "en_cours" && (dejaEnCours ? "Une exécution était déjà en cours : vous la suivez en direct." : "Lecture des fichiers bruts en direct…")}
                {etat === "fini" && "Exécution terminée, les écrans sont à jour."}
                {etat === "erreur" && "Exécution interrompue."}
                {etat === "repos" && "Relit tous les fichiers et recalcule la file d'actions."}
              </p>
            </div>
          </div>
        }
        pied={
          <>
            <Bouton variante="discret" onClick={() => setOuvert(false)}>
              Fermer
            </Bouton>
            <Bouton variante="principal" icone="relancer" chargement={actif} onClick={() => void lancer()}>
              {etat === "fini" || etat === "erreur" ? "Relancer encore" : "Relancer Radar"}
            </Bouton>
          </>
        }
      >
        {etat === "repos" ? (
          <p className="etat__texte">
            Radar relit chaque fichier de Brévane, rapproche les bons, les factures, les contrats et le parc, puis recalcule chaque action et son montant. Les étapes défilent ici en direct.
          </p>
        ) : (
          <ol className="flux">
            {etapes.map((t, i) => (
              <li key={i} className="flux__ligne">
                <span className="flux__puce" aria-hidden />
                <div className="flux__texte">
                  <strong>{t.etape ? texteHumain(t.etape) : "Étape"}</strong>
                  {t.objet ? <span className="mono flux__objet">{t.objet}</span> : null}
                  {t.detail ? <span className="petit discret">{t.detail}</span> : null}
                </div>
                <div className="flux__chiffres num">
                  {typeof t.lignes === "number" ? <span>{pluriel(t.lignes, "ligne")}</span> : null}
                  {typeof t.actions === "number" ? <span>{pluriel(t.actions, "action")}</span> : null}
                  {typeof t.euros === "number" ? <span>{formatMontantArrondi(t.euros)}</span> : null}
                  {typeof t.duree_ms === "number" ? <span className="discret">{formatDuree(t.duree_ms)}</span> : null}
                </div>
              </li>
            ))}
            {actif ? (
              <li className="flux__ligne flux__ligne--attente">
                <span className="flux__puce flux__puce--active" aria-hidden />
                <span className="discret petit">{etapes.length === 0 ? "En attente de la première étape…" : "Étape suivante…"}</span>
              </li>
            ) : null}
            <div ref={bas} />
          </ol>
        )}
        {etat === "fini" && derniere?.type === "fin" ? (
          <div className="flux__bilan">
            <div>
              <span className="chiffre__libelle">Lignes lues</span>
              <strong className="num">{formatNombre(derniere.lignes)}</strong>
            </div>
            <div>
              <span className="chiffre__libelle">Actions</span>
              <strong className="num">{formatNombre(derniere.actions)}</strong>
            </div>
            <div>
              <span className="chiffre__libelle">Montant détecté</span>
              <strong className="num">{formatMontantArrondi(derniere.euros)}</strong>
            </div>
            <div>
              <span className="chiffre__libelle">Durée</span>
              <strong className="num">{formatDuree(derniere.duree_ms)}</strong>
            </div>
          </div>
        ) : null}
        {erreur ? (
          <p className="flux__erreur" role="alert">
            {erreur}
          </p>
        ) : null}
      </Tiroir>
    </Contexte.Provider>
  );
}
