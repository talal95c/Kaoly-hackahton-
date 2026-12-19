/**
 * L'appli du technicien, volontairement simple : ses missions du jour, le compte rendu à la voix,
 * « C'est fait, lance le devis », puis le bilan : la mission est terminée, et ce qui va se passer ensuite,
 * suivi en direct depuis le journal (le bureau valide, le client reçoit son devis).
 */
import { terrain as individuel } from "../../radar/Profils";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MotionConfig, motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { ErreurApi, messageErreur, requete } from "../../api/client";
import { useGeste, useProfil } from "../../api/hooks";
import type { ActionDetail, ActionResume, CarteIntervention, Technicien } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { useDossierDevis, useFluxDemo } from "../../demo/api";
import { Icone, Montant, Squelette } from "../../design";
import { formatJour, formatJourCourt, pluriel } from "../../format";
import { FeuilleDictee } from "./Dictee";
import { FeuillePlaque } from "./Plaque";
import { MessageErreur } from "./outils";
import { Equipe, useFiltresEquipe } from "./Equipe";
import { Button } from "@/components/fabricui/button";
import "./styles.css";
import "./simple.css";

export const ecran: DefinitionEcran = { chemin: "/terrain", titre: "Version technicien", ordre: 100, navigation: "terrain", icone: "terrain" };

const CLE_TECHNICIEN = "radar.technicien";
function lireTechnicien(): string | null {
  try {
    return window.localStorage.getItem(CLE_TECHNICIEN);
  } catch {
    return null;
  }
}
function ecrireTechnicien(id: string | null) {
  try {
    if (id) window.localStorage.setItem(CLE_TECHNICIEN, id);
    else window.localStorage.removeItem(CLE_TECHNICIEN);
  } catch {
    /* stockage indisponible (navigation privée) : le choix vaut pour la session */
  }
}

/** Le geste « devis » déjà fait sur cette mission (l'action qu'il a créée), s'il existe. */
const devisFait = (c: CarteIntervention) => c.gestes.find((g) => g.type === "devis_demande" && g.action_id) ?? null;
const compteRendu = (c: CarteIntervention) => [...c.gestes].reverse().find((g) => g.note)?.note ?? null;

/* ---------- Le bilan : mission terminée, et la suite, en direct ---------- */
function Bilan({ carte, actionId, resume, onRetour }: { carte: CarteIntervention; actionId: string; resume: ActionResume | null; onRetour: () => void }) {
  useFluxDemo(); // chaque événement du journal (validation au bureau, dépôt) rafraîchit le suivi
  const q = useQuery({
    queryKey: ["demo", "mission", actionId],
    queryFn: () => requete<ActionDetail>(`/actions/${encodeURIComponent(actionId)}`),
  });
  const a = q.data?.action;
  const statut = q.data?.statut ?? resume?.statut ?? "a_valider";
  const valide = ["validee", "deposee", "encaissee"].includes(statut);
  const recu = ["deposee", "encaissee"].includes(statut);
  const titre = a?.titre ?? resume?.titre;
  const montant = a?.montant ?? resume?.montant;
  const unite = a?.unite_montant ?? resume?.unite_montant;
  const note = compteRendu(carte);
  const etapes: { titre: string; detail?: React.ReactNode; etat: "fait" | "encours" | "avenir" }[] = [
    { titre: "Compte rendu transmis", detail: note ? `« ${note.length > 90 ? note.slice(0, 90) + "…" : note} »` : "Le bureau a votre passage", etat: "fait" },
    {
      titre: "Devis préparé par Dara",
      detail: titre ? (
        <>
          {titre}
          {montant != null ? (
            <>
              {" · "}
              <Montant valeur={montant} unite={unite ?? "HT"} />
            </>
          ) : null}
        </>
      ) : undefined,
      etat: q.isPending && !resume ? "encours" : "fait",
    },
    { titre: valide ? "Vérifié et envoyé par le bureau" : "Le bureau vérifie le devis", etat: valide ? "fait" : "encours" },
    { titre: recu ? "Le client a reçu son devis" : "Le client reçoit son devis", etat: recu ? "fait" : valide ? "encours" : "avenir" },
  ];

  return (
    <div className="tx tx-bilan" aria-live="polite">
      <motion.span className="tx-coche" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 22 }} aria-hidden>
        <Icone nom="coche" taille={40} />
      </motion.span>
      <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.08, duration: 0.3 }}>
        <h1 className="tx-titre">Mission terminée</h1>
        <p className="tx-sous">{carte.client_nom}</p>
      </motion.div>

      <section className="tx-suite">
        <h2>Et maintenant ?</h2>
        <ol>
          {etapes.map((e, i) => (
            <motion.li key={e.titre} data-etat={e.etat} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.07 }}>
              <span className="tx-suite__point" aria-hidden>
                {e.etat === "fait" ? <Icone nom="coche" taille={14} /> : e.etat === "encours" ? <span className="tx-roue" /> : null}
              </span>
              <span>
                <strong>{e.titre}</strong>
                {e.detail ? <small>{e.detail}</small> : null}
              </span>
            </motion.li>
          ))}
        </ol>
      </section>

      <div className="tx-bas">
        <Button variant="primary" size="lg" className="tx-principal" onClick={onRetour}>
          Retour à mes missions
        </Button>
      </div>
    </div>
  );
}

/* ---------- Une mission : le compte rendu, puis « c'est fait » ---------- */
function Mission({ carte, technicienId, onRetour }: { carte: CarteIntervention; technicienId: string; onRetour: () => void }) {
  const geste = useGeste();
  const [feuille, setFeuille] = useState<"plaque" | "dictee" | null>(null);
  const [termine, setTermine] = useState<{ actionId: string; resume: ActionResume | null } | null>(() => {
    const g = devisFait(carte);
    return g?.action_id ? { actionId: g.action_id, resume: null } : null;
  });
  const [enAttente, setEnAttente] = useState(false);
  const reprise = useRef(false);

  const terminer = useCallback(() => {
    setEnAttente(false);
    geste.mutate(
      { planif_id: carte.planif_id, technicien_id: technicienId, type: "devis_demande" },
      {
        onSuccess: (r) => {
          if (r.action) setTermine({ actionId: r.action.id, resume: r.action });
          window.scrollTo(0, 0);
        },
        onError: (e) => {
          const horsLigne = (typeof navigator !== "undefined" && !navigator.onLine) || (e instanceof ErreurApi && e.statut === 0) || e instanceof TypeError;
          if (horsLigne) {
            reprise.current = false;
            setEnAttente(true);
          }
        },
      },
    );
  }, [carte.planif_id, technicienId, geste]);

  /* Hors ligne : le geste part une seule fois au retour du réseau (pas de minuteur). */
  useEffect(() => {
    if (!enAttente) return;
    const auRetour = () => {
      if (reprise.current) return;
      reprise.current = true;
      terminer();
    };
    window.addEventListener("online", auRetour, { once: true });
    return () => window.removeEventListener("online", auRetour);
  }, [enAttente, terminer]);

  if (termine) return <Bilan carte={carte} actionId={termine.actionId} resume={termine.resume} onRetour={onRetour} />;

  const note = compteRendu(carte);
  const envoi = geste.isPending;

  return (
    <div className="tx tx-mission">
      <button type="button" className="tx-retour" onClick={onRetour}>
        <Icone nom="fleche" taille={16} /> Mes missions
      </button>
      <p className="tx-creneau">{carte.creneau ?? "Horaire à confirmer"}</p>
      <h1 className="tx-titre">{carte.client_nom}</h1>
      {carte.machine_libelle ? <p className="tx-sous">{carte.machine_libelle}</p> : null}

      <button type="button" className="tx-micro" onClick={() => setFeuille("dictee")}>
        <span className="tx-micro__rond" aria-hidden>
          <Icone nom="micro" taille={34} />
        </span>
        <strong>{note ? "Compte rendu enregistré" : "Dicter le compte rendu"}</strong>
        <span>{note ? "Toucher pour compléter" : "Parlez, Dara s'occupe du reste"}</span>
      </button>
      {note ? <p className="tx-note">« {note} »</p> : null}

      <button type="button" className="tx-lien" onClick={() => setFeuille("plaque")}>
        <Icone nom="appareil" taille={18} /> Photo de la plaque
      </button>

      <div className="tx-bas">
        {enAttente ? (
          <p className="tx-info" role="status">
            Hors ligne : la mission sera envoyée dès le retour du réseau.
          </p>
        ) : null}
        {geste.isError && !enAttente ? <MessageErreur erreur={messageErreur(geste.error)} /> : null}
        <Button variant="primary" size="lg" className="tx-principal" disabled={envoi} aria-busy={envoi} onClick={terminer}>
          {envoi ? <span className="tx-roue" aria-hidden /> : null}
          {envoi ? "Envoi au bureau…" : "C'est fait, lance le devis"}
        </Button>
      </div>

      <FeuillePlaque carte={carte} technicienId={technicienId} ouverte={feuille === "plaque"} onFermer={() => setFeuille(null)} />
      <FeuilleDictee carte={carte} technicienId={technicienId} ouverte={feuille === "dictee"} onFermer={() => setFeuille(null)} />
    </div>
  );
}

/** Lien de démo (?demo=1) : ouvre le jour et la mission du dossier de démonstration, lus dans l'API. */
function AmorceDemo() {
  const [params, setParams] = useSearchParams();
  const dossier = useDossierDevis();
  const d = dossier.data?.dossier;
  const fait = useRef(false);
  useEffect(() => {
    if (!d || fait.current) return;
    fait.current = true;
    if (params.has("intervention")) return;
    const suite = new URLSearchParams(params);
    if (!suite.get("profil")) suite.set("profil", d.technicien_id);
    suite.set("jour", d.date);
    suite.set("intervention", d.planif_id);
    setParams(suite, { replace: true });
  }, [d, params, setParams]);
  if (dossier.isError) return <MessageErreur erreur={dossier.error} onReessayer={() => void dossier.refetch()} />;
  return null;
}

/* ---------- La journée : une ligne par mission ---------- */
function Journee({ technicienId, onChanger }: { technicienId: string; onChanger: () => void }) {
  const [params, setParams] = useSearchParams();
  const focus = params.get("intervention");
  const profil = useProfil(technicienId);
  const f = profil.data;
  if (profil.isPending)
    return (
      <div className="tx">
        <Squelette hauteur={44} />
        <Squelette hauteur={88} />
        <Squelette hauteur={88} />
      </div>
    );
  if (!f)
    return (
      <div className="tx">
        <MessageErreur erreur={profil.error} onReessayer={() => void profil.refetch()} />
        {!individuel && <Button onClick={onChanger}>Choisir un technicien</Button>}
      </div>
    );
  const t = f.technicien;
  const jours = t.planning.map((j) => j.date).filter((d) => f.semaine.some((c) => c.jour === d));
  const jour = params.get("jour") ?? jours[0] ?? null;
  const missions = f.semaine.filter((c) => c.jour === jour);
  const carteFocus = focus ? f.semaine.find((c) => c.planif_id === focus) ?? null : null;
  const maj = (modif: (p: URLSearchParams) => void) => {
    const suite = new URLSearchParams(params);
    modif(suite);
    setParams(suite, { replace: true });
    window.scrollTo(0, 0);
  };

  return (
    <MotionConfig reducedMotion="user">
      {carteFocus ? (
        <Mission key={carteFocus.planif_id} carte={carteFocus} technicienId={t.id} onRetour={() => maj((p) => p.delete("intervention"))} />
      ) : (
        <div className="tx">
          <header className="tx-tete">
            <span className="tx-marque">
              <span className="tx-marque__point" aria-hidden /> Dara
            </span>
            {!individuel && (
              <button type="button" className="tx-lien tx-lien--petit" onClick={onChanger}>
                Changer
              </button>
            )}
          </header>
          <h1 className="tx-titre">Bonjour {t.prenom}</h1>
          <p className="tx-sous">{jour ? `${formatJour(jour)} · ${pluriel(missions.length, "mission")}` : "Aucune mission cette semaine"}</p>

          {jours.length > 1 ? (
            <nav className="tx-jours" aria-label="Choisir le jour">
              {jours.map((d) => (
                <button key={d} type="button" aria-pressed={d === jour} onClick={() => maj((p) => p.set("jour", d))}>
                  {formatJourCourt(d)}
                </button>
              ))}
            </nav>
          ) : null}

          <ul className="tx-missions">
            {missions.map((c, i) => {
              const fini = !!devisFait(c);
              return (
                <motion.li key={c.planif_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                  <button type="button" className="tx-ligne" data-fini={fini ? "" : undefined} onClick={() => maj((p) => p.set("intervention", c.planif_id))}>
                    <span className="tx-ligne__heure">{c.creneau?.split("-")[0] ?? "—"}</span>
                    <span className="tx-ligne__texte">
                      <strong>{c.client_nom}</strong>
                      <span>{c.machine_libelle ?? c.ville ?? ""}</span>
                    </span>
                    {fini ? <Icone nom="coche" taille={18} /> : <Icone nom="fleche" taille={16} />}
                  </button>
                </motion.li>
              );
            })}
          </ul>
        </div>
      )}
    </MotionConfig>
  );
}

export default function Terrain() {
  const [params, setParams] = useSearchParams();
  const choix = useFiltresEquipe();
  const [memorise, memoriser] = useState(lireTechnicien);
  const demo = params.get("demo") === "1";
  /* Un ?profil= explicite (le lien envoyé au téléphone) l'emporte toujours sur le profil de session. */
  const explicite = params.get("profil");
  const id = explicite ?? (demo ? null : individuel ? "E085" : params.has("equipe") ? null : memorise);
  const ouvrir = (t: Technicien, jour?: string) => {
    ecrireTechnicien(t.id);
    setParams({ profil: t.id, ...(jour ? { jour } : {}) });
    window.scrollTo(0, 0);
  };
  return (
    <>
      {demo ? <AmorceDemo /> : null}
      {id ? (
        <Journee
          key={id}
          technicienId={id}
          onChanger={() => {
            ecrireTechnicien(null);
            memoriser(null);
            setParams({ equipe: "1" });
            window.scrollTo(0, 0);
          }}
        />
      ) : demo ? (
        <div className="tx">
          <Squelette hauteur={320} />
        </div>
      ) : (
        <Equipe choix={choix} ouvrir={ouvrir} />
      )}
    </>
  );
}
