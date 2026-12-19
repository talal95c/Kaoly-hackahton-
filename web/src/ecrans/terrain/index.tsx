import { terrain as individuel } from "../../radar/Profils";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MotionConfig, motion } from "motion/react";
import { ErreurApi, messageErreur } from "../../api/client";
import { useGeste, useProfil } from "../../api/hooks";
import type { ActionResume, CarteIntervention, Technicien } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { useDossierDevis } from "../../demo/api";
import { Icone, Montant, Squelette, classes } from "../../design";
import { formatHeure, formatJour, formatJourCourt, formatNombre, formatPourcent, pluriel } from "../../format";
import { FeuilleDictee } from "./Dictee";
import { FeuillePlaque } from "./Plaque";
import { MessageErreur, useEcouter } from "./outils";
import { ListeSignaux } from "./signaux";
import { Equipe, Identite, total, useFiltresEquipe } from "./Equipe";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { Segmented } from "@/components/fabricui/tabs";
import { Archives, rapportsRecents, typeVisite } from "./Archives";
import "./styles.css";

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

type GesteRapide = "devis_demande" | "controle_fait";

/* ---------- Pastilles de statut ---------- */
function Statut({ carte }: { carte: CarteIntervention }) {
  const attente = carte.statut === "en_attente_piece";
  const enCours = carte.statut === "en_cours";
  return (
    <>
      {carte.priorite ? <Badge variant={carte.priorite === "P1" ? "danger" : "outline"}>{carte.priorite === "P1" ? "Urgent" : carte.priorite}</Badge> : null}
      <Badge dot variant={enCours ? "success" : "default"} className={attente ? "piece-terrain" : ""}>
        {attente ? "Pièce attendue" : enCours ? "En cours" : "Planifiée"}
      </Badge>
    </>
  );
}

/* ---------- Succès du geste « devis » : un écran net, ce qui est parti ---------- */
function Envoye({ carte, action, onRevoir, onJournee }: { carte: CarteIntervention; action: ActionResume | null; onRevoir: () => void; onJournee: () => void }) {
  return (
    <article className="intervention envoye" aria-live="polite">
      <motion.span className="envoye__coche" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 22 }} aria-hidden>
        <Icone nom="coche" taille={52} />
      </motion.span>
      <motion.div className="envoye__texte" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.08, duration: 0.28, ease: "easeOut" }}>
        <h2>Envoyé au bureau</h2>
        <p>{carte.client_nom}</p>
      </motion.div>
      {action ? (
        <div className="envoye__action">
          <span className="discret petit bloc">Prêt à valider au bureau</span>
          <strong>{action.titre}</strong>
          <span className="num envoye__montant">
            <Montant valeur={action.montant} unite={action.unite_montant} />
          </span>
        </div>
      ) : null}
      {carte.gestes.length > 0 ? (
        <div className="gestes-faits">
          <h3>Ce qui a été transmis</h3>
          <ul>
            {carte.gestes.map((g, i) => (
              <li key={`${g.horodatage}-${i}`}>
                <Icone nom="coche" taille={16} />
                <span>
                  {g.libelle}
                  {g.note ? <small className="bloc">{g.note}</small> : null}
                </span>
                <span className="discret petit num pousse">{formatHeure(g.horodatage)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="envoye__suite">
        <Button variant="primary" size="lg" className="cible-pouce" onClick={onJournee}>
          Retour à ma journée
        </Button>
        <Button variant="ghost" size="lg" className="cible-pouce" onClick={onRevoir}>
          Revoir l'intervention
        </Button>
      </div>
    </article>
  );
}

function BandeauEnvoi({ action, libelle }: { action: ActionResume | null; libelle: string }) {
  return (
    <div className="message-terrain message-terrain--succes" role="status">
      <Icone nom="coche" taille={20} />
      <div>
        <strong>{action ? "Envoyé au bureau" : `${libelle} : noté dans le journal`}</strong>
        {action ? (
          <span className="bloc">
            {action.titre} · <Montant valeur={action.montant} unite={action.unite_montant} />
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Une intervention, un écran ---------- */
function Carte({ carte, technicienId, onRetour }: { carte: CarteIntervention; technicienId: string; onRetour: () => void }) {
  const geste = useGeste();
  const ecoute = useEcouter(carte.planif_id, technicienId);
  const [feuille, setFeuille] = useState<"plaque" | "dictee" | null>(null);
  const [dernier, setDernier] = useState<{ action: ActionResume | null; libelle: string } | null>(null);
  const [devisEnvoye, setDevisEnvoye] = useState<{ action: ActionResume | null } | null>(null);
  const [gesteEnCours, setGesteEnCours] = useState<GesteRapide | null>(null);
  const [enAttente, setEnAttente] = useState<{ type: GesteRapide; libelle: string } | null>(null);
  const reprise = useRef(false);

  const envoyer = useCallback(
    (type: GesteRapide, libelle: string) => {
      setGesteEnCours(type);
      setDernier(null);
      setEnAttente(null);
      geste.mutate(
        { planif_id: carte.planif_id, technicien_id: technicienId, type },
        {
          onSuccess: (r) => {
            if (type === "devis_demande") {
              setDevisEnvoye({ action: r.action });
              window.scrollTo(0, 0);
            } else setDernier({ action: r.action, libelle });
          },
          onError: (e) => {
            const horsLigne = (typeof navigator !== "undefined" && !navigator.onLine) || (e instanceof ErreurApi && e.statut === 0) || e instanceof TypeError;
            if (horsLigne) {
              reprise.current = false;
              setEnAttente({ type, libelle });
            }
          },
          onSettled: () => setGesteEnCours(null),
        },
      );
    },
    [carte.planif_id, technicienId, geste],
  );

  /* Renvoi automatique, une seule fois, au retour du réseau (pas de minuteur). */
  useEffect(() => {
    if (!enAttente) return;
    const auRetour = () => {
      if (reprise.current) return;
      reprise.current = true;
      envoyer(enAttente.type, enAttente.libelle);
    };
    window.addEventListener("online", auRetour, { once: true });
    return () => window.removeEventListener("online", auRetour);
  }, [enAttente, envoyer]);

  if (devisEnvoye) return <Envoye carte={carte} action={devisEnvoye.action} onRevoir={() => setDevisEnvoye(null)} onJournee={onRetour} />;

  const adresse = [carte.adresse, carte.ville].filter(Boolean).join(", ");
  const occupe = gesteEnCours !== null;

  return (
    <article className="intervention intervention--focus">
      <header className="intervention__tete">
        <span className="ligne-statut">
          <time>
            {formatJour(carte.jour)} · {carte.creneau ?? "Horaire à confirmer"}
          </time>
          <Statut carte={carte} />
        </span>
        <h2 className="intervention__client">{carte.client_nom}</h2>
        {carte.machine_libelle || carte.machine_id ? (
          <p className="intervention__machine">
            <Icone nom="outil" taille={18} />
            <span>
              {[typeVisite(carte.type), carte.machine_libelle ?? "Machine"].filter(Boolean).join(" · ")}
              {carte.machine_id ? <span className="mono discret"> · {carte.machine_id}</span> : null}
            </span>
          </p>
        ) : null}
        {adresse ? (
          <a className="intervention__adresse" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`} target="_blank" rel="noreferrer">
            <Icone nom="lieu" taille={18} />
            {adresse}
          </a>
        ) : null}
      </header>

      <button type="button" className="micro-carte" onClick={() => setFeuille("dictee")}>
        <span className="micro-carte__pastille" aria-hidden>
          <Icone nom="micro" taille={30} />
        </span>
        <span className="micro-carte__texte">
          <strong>Dicter le compte rendu</strong>
          <span>Dara transcrit et repère les pièces posées</span>
        </span>
      </button>

      <div className="gestes-secondaires">
        <Button variant="ghost" size="lg" className="cible-pouce" onClick={() => setFeuille("plaque")}>
          <Icone nom="appareil" taille={20} />
          Photo de la plaque
        </Button>
        <Button variant="ghost" size="lg" className={classes("cible-pouce", ecoute.etat === "lecture" && "ecoute-active")} onClick={() => void ecoute.basculer()} aria-busy={ecoute.etat === "chargement"}>
          {ecoute.etat === "chargement" ? <span className="roue" aria-hidden /> : <Icone nom={ecoute.etat === "lecture" ? "stop" : "hautParleur"} taille={20} />}
          {ecoute.etat === "chargement" ? "Dara prépare…" : ecoute.etat === "lecture" ? "Arrêter" : "Écouter l'essentiel"}
        </Button>
      </div>
      {ecoute.erreur ? <MessageErreur erreur={ecoute.erreur} /> : null}

      {carte.gestes.length > 0 ? (
        <div className="gestes-faits">
          <h3>Déjà fait sur cette intervention</h3>
          <ul>
            {carte.gestes.map((g, i) => (
              <li key={`${g.horodatage}-${i}`}>
                <Icone nom="coche" taille={16} />
                <span>
                  {g.libelle}
                  {g.note ? <small className="bloc">{g.note}</small> : null}
                </span>
                <span className="discret petit num pousse">{formatHeure(g.horodatage)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {carte.signaux.length > 0 ? <ListeSignaux signaux={carte.signaux} /> : null}

      {carte.notes ? (
        <p className="intervention__notes">
          <span className="discret petit bloc">Notes du bureau</span>
          {carte.notes}
        </p>
      ) : null}

      {carte.pieces_a_emporter.length > 0 || carte.piece_attendue ? (
        <div className="emporter">
          <h3>À emporter</h3>
          <ul>
            {carte.piece_attendue ? (
              <li>
                <span>
                  <strong>{carte.piece_attendue}</strong>
                  <span className="bloc petit discret">Pièce attendue sur ce chantier</span>
                </span>
              </li>
            ) : null}
            {carte.pieces_a_emporter.map((p) => (
              <li key={p.ref}>
                <span>
                  <strong>{p.designation}</strong>
                  <span className="bloc petit discret">
                    <span className="mono">{p.ref}</span> · utile dans {formatPourcent(p.probabilite)} des cas
                  </span>
                </span>
                {p.en_stock_vehicule === true ? <span className="stock stock--oui">Dans le véhicule</span> : p.en_stock_vehicule === false ? <span className="stock stock--non">À prendre au dépôt</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Button variant="ghost" size="lg" className="cible-pouce" disabled={occupe} onClick={() => envoyer("controle_fait", "Contrôle d'étanchéité")}>
        {gesteEnCours === "controle_fait" ? <span className="roue" aria-hidden /> : <Icone nom="goutte" taille={20} />}
        Contrôle d'étanchéité fait
      </Button>
      {dernier ? <BandeauEnvoi action={dernier.action} libelle={dernier.libelle} /> : null}

      <div className="barre-pouce">
        {enAttente ? (
          <p className="hors-ligne" role="status">
            <Icone nom="horloge" taille={18} />
            Hors ligne : « {enAttente.libelle} » partira dès le retour du réseau.
          </p>
        ) : null}
        {geste.isError && !enAttente ? <MessageErreur erreur={messageErreur(geste.error)} /> : null}
        <Button variant="primary" size="lg" className="cible-pouce bouton-devis" disabled={occupe} aria-busy={gesteEnCours === "devis_demande"} onClick={() => envoyer("devis_demande", "Demande de devis")}>
          {gesteEnCours === "devis_demande" ? <span className="roue" aria-hidden /> : <Icone nom="document" taille={22} />}
          {gesteEnCours === "devis_demande" ? "Envoi au bureau…" : "C'est fait, lance le devis"}
        </Button>
      </div>

      <FeuillePlaque carte={carte} technicienId={technicienId} ouverte={feuille === "plaque"} onFermer={() => setFeuille(null)} />
      <FeuilleDictee carte={carte} technicienId={technicienId} ouverte={feuille === "dictee"} onFermer={() => setFeuille(null)} />
    </article>
  );
}

/* ---------- La journée : une carte résumée par intervention ---------- */
function Mission({ carte, onOuvrir }: { carte: CarteIntervention; onOuvrir: () => void }) {
  const attente = carte.statut === "en_attente_piece";
  return (
    <article className="mission">
      <button className="mission-titre" onClick={onOuvrir}>
        <span className="ligne-profil">
          <time>
            {formatJour(carte.jour)} · {carte.creneau ?? "Horaire à confirmer"}
          </time>
          <Statut carte={carte} />
        </span>
        <strong>{carte.client_nom}</strong>
        <span>{[typeVisite(carte.type), carte.machine_libelle, carte.ville].filter(Boolean).join(" · ")}</span>
        {attente && carte.piece_attendue ? <span>En attente de la pièce {carte.piece_attendue}</span> : null}
        <span className="ouvrir-mission">
          Ouvrir l'intervention <Icone nom="fleche" taille={16} />
          {carte.gestes.length > 0 ? <small>{pluriel(carte.gestes.length, "action enregistrée", "actions enregistrées")}</small> : null}
        </span>
      </button>
    </article>
  );
}

/** Lien de démo (?demo=1) : ouvre le jour et l'intervention du dossier de démonstration, lus dans l'API. */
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

function Fil({ technicienId, onChanger }: { technicienId: string; onChanger: () => void }) {
  const [params, setParams] = useSearchParams();
  const [vue, changerVue] = useState("semaine");
  const jour = params.get("jour");
  const focus = params.get("intervention");
  const profil = useProfil(technicienId);
  const f = profil.data;
  if (profil.isPending)
    return (
      <div className="terrain pile">
        <Squelette hauteur={120} />
        <Squelette hauteur={320} />
      </div>
    );
  if (!f)
    return (
      <div className="pile terrain">
        <MessageErreur erreur={profil.error} onReessayer={() => void profil.refetch()} />
        {!individuel && <Button onClick={onChanger}>Retour à l'équipe</Button>}
      </div>
    );
  const t = f.technicien;
  const rapports = f.historique.filter((v) => v.compte_rendu).length + rapportsRecents(f).length;
  const missions = f.semaine.filter((c) => !jour || c.jour === jour);
  const carteFocus = focus ? f.semaine.find((c) => c.planif_id === focus) ?? null : null;
  const majParams = (modif: (p: URLSearchParams) => void) => {
    const suite = new URLSearchParams(params);
    modif(suite);
    setParams(suite, { replace: true });
  };
  const selectionner = (date?: string) => {
    majParams((p) => {
      if (date) p.set("jour", date);
      else p.delete("jour");
      p.delete("intervention");
    });
    changerVue("semaine");
  };
  const ouvrir = (planif: string) => {
    majParams((p) => p.set("intervention", planif));
    window.scrollTo(0, 0);
  };
  const fermer = () => {
    majParams((p) => p.delete("intervention"));
    window.scrollTo(0, 0);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className={classes("terrain profil-terrain", carteFocus && "profil-terrain--focus")}>
        {!individuel && !carteFocus && (
          <Button variant="ghost" className="retour-equipe" onClick={onChanger}>
            ← Équipe terrain
          </Button>
        )}
        <div className="profil-grille">
          <aside className="fiche-terrain">
            <h1>
              <Identite t={t} grand />
            </h1>
            <p>
              Du {formatJourCourt(t.planning[0].date)} au {formatJour(t.planning[t.planning.length - 1].date)} {t.planning[0].date.slice(0, 4)}
            </p>
            <dl>
              <div>
                <dt>Interventions passées</dt>
                <dd>{formatNombre(f.historique.length)}</dd>
              </div>
              <div>
                <dt>Comptes rendus</dt>
                <dd>{formatNombre(rapports)}</dd>
              </div>
              <div>
                <dt>À faire cette semaine</dt>
                <dd>{formatNombre(f.semaine.length)}</dd>
              </div>
            </dl>
            {t.planning
              .filter((j) => j.astreinte)
              .map((j) => (
                <Badge key={j.date}>Astreinte · {formatJour(j.date)}</Badge>
              ))}
          </aside>
          <section className="profil-contenu">
            {carteFocus ? (
              <>
                <Button variant="ghost" className="retour-journee" onClick={fermer}>
                  ← {jour ? formatJour(jour) : "Ma semaine"}
                </Button>
                <Carte key={carteFocus.planif_id} carte={carteFocus} technicienId={t.id} onRetour={fermer} />
              </>
            ) : (
              <>
                {focus ? <p className="message-terrain">Cette intervention n'est plus dans le planning de la semaine.</p> : null}
                <Segmented
                  aria-label="Activité du technicien"
                  value={vue}
                  onValueChange={changerVue}
                  options={[
                    { value: "semaine", label: "À faire" },
                    { value: "historique", label: "Historique" },
                    { value: "rapports", label: "Comptes rendus" },
                  ]}
                />
                {vue === "semaine" ? (
                  <>
                    <div className="ligne-profil">
                      <h2>{jour ? formatJour(jour) : "Planning de la semaine"}</h2>
                      <span className="info-profil">{pluriel(missions.length, "intervention")}</span>
                    </div>
                    <nav className="jours" aria-label="Choisir le jour">
                      <button className="jour" aria-pressed={!jour} onClick={() => selectionner()}>
                        Tout<b>{formatNombre(f.semaine.length)}</b>
                      </button>
                      {t.planning.map((j) => (
                        <button key={j.date} className="jour" aria-pressed={jour === j.date} onClick={() => selectionner(j.date)}>
                          {formatJourCourt(j.date)}
                          <b>{formatNombre(total(j))}</b>
                        </button>
                      ))}
                    </nav>
                    {missions.length === 0 && <p className="message-terrain">{jour ? "Aucune intervention ce jour-là." : "Aucune intervention attribuée cette semaine."}</p>}
                    {missions.map((c) => (
                      <Mission key={c.planif_id} carte={c} onOuvrir={() => ouvrir(c.planif_id)} />
                    ))}
                  </>
                ) : (
                  <Archives key={vue} profil={f} rapport={vue === "rapports"} />
                )}
              </>
            )}
          </section>
        </div>
      </div>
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
        <Fil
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
        <div className="terrain pile">
          <Squelette hauteur={320} />
        </div>
      ) : (
        <Equipe choix={choix} ouvrir={ouvrir} />
      )}
    </>
  );
}
