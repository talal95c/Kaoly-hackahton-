import { terrain as individuel } from "../../radar/Profils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ErreurApi, messageErreur } from "../../api/client";
import { useFil, useGeste, useProfil, useTechniciens } from "../../api/hooks";
import type { ActionResume, CarteIntervention, Geste, Technicien } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { Bouton, Icone, Montant, Squelette, classes } from "../../design";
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

/* ---------- Carte d'intervention ---------- */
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

function Carte({ carte, technicienId }: { carte: CarteIntervention; technicienId: string }) {
  const geste = useGeste();
  const ecoute = useEcouter(carte.planif_id, technicienId);
  const [feuille, setFeuille] = useState<"plaque" | "dictee" | null>(null);
  const [dernier, setDernier] = useState<{ action: ActionResume | null; libelle: string } | null>(null);
  const [gesteEnCours, setGesteEnCours] = useState<Geste["type"] | null>(null);

  const [enAttente, setEnAttente] = useState<{ type: "devis_demande" | "controle_fait"; libelle: string } | null>(null);
  const reprise = useRef(false);

  const envoyer = useCallback(
    (type: "devis_demande" | "controle_fait", libelle: string) => {
      setGesteEnCours(type);
      setDernier(null);
      setEnAttente(null);
      geste.mutate(
        { planif_id: carte.planif_id, technicien_id: technicienId, type },
        {
          onSuccess: (r) => setDernier({ action: r.action, libelle }),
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
  const adresse = [carte.adresse, carte.ville].filter(Boolean).join(", ");

  return (
    <article className="intervention">
      <header className="intervention__tete">
        {adresse ? (
          <a className="intervention__adresse" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`} target="_blank" rel="noreferrer">
            <Icone nom="lieu" taille={18} />
            {adresse}
          </a>
        ) : null}
        {carte.machine_libelle || carte.machine_id ? (
          <p className="intervention__machine">
            <Icone nom="outil" taille={18} />
            <span>
              {carte.machine_libelle ?? "Machine"}
              {carte.machine_id ? <span className="mono discret"> · {carte.machine_id}</span> : null}
            </span>
          </p>
        ) : null}
      </header>

      <button type="button" className={classes("ecouter", ecoute.etat === "lecture" && "ecouter--actif")} onClick={() => void ecoute.basculer()} aria-busy={ecoute.etat === "chargement"}>
        {ecoute.etat === "chargement" ? <span className="roue" aria-hidden /> : <Icone nom={ecoute.etat === "lecture" ? "stop" : "hautParleur"} taille={22} />}
        {ecoute.etat === "chargement" ? "Radar prépare l'essentiel…" : ecoute.etat === "lecture" ? "Arrêter la lecture" : "Écouter l'essentiel"}
      </button>
      {ecoute.erreur ? <MessageErreur erreur={ecoute.erreur} /> : null}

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

      <div className="gestes">
        <Bouton grand icone="appareil" onClick={() => setFeuille("plaque")}>
          Photo de la plaque
        </Bouton>
        <Bouton grand icone="micro" onClick={() => setFeuille("dictee")}>
          Dicter le compte rendu
        </Bouton>
        <Bouton grand icone="document" chargement={gesteEnCours === "devis_demande"} disabled={gesteEnCours !== null} onClick={() => envoyer("devis_demande", "Demande de devis")}>
          C'est fait, lance le devis
        </Bouton>
        <Bouton grand icone="goutte" chargement={gesteEnCours === "controle_fait"} disabled={gesteEnCours !== null} onClick={() => envoyer("controle_fait", "Contrôle d'étanchéité")}>
          Contrôle d'étanchéité fait
        </Bouton>
      </div>
      {enAttente ? (
        <p className="hors-ligne" role="status">
          <Icone nom="horloge" taille={18} />
          En attente de réseau : « {enAttente.libelle} » partira dès le retour de la connexion.
        </p>
      ) : null}
      {geste.isError && !enAttente ? <MessageErreur erreur={messageErreur(geste.error)} /> : null}
      {dernier ? <BandeauEnvoi action={dernier.action} libelle={dernier.libelle} /> : null}

      {carte.gestes.length > 0 ? (
        <div className="gestes-faits">
          <h3>Déjà fait sur cette intervention</h3>
          <ul>
            {carte.gestes.map((g, i) => (
              <li key={`${g.horodatage}-${i}`}>
                <Icone nom="coche" taille={16} />
                <span>{g.libelle}{g.note && <small className="bloc">{g.note}</small>}</span>
                <span className="discret petit num pousse">{formatHeure(g.horodatage)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <FeuillePlaque carte={carte} technicienId={technicienId} ouverte={feuille === "plaque"} onFermer={() => setFeuille(null)} />
      <FeuilleDictee carte={carte} technicienId={technicienId} ouverte={feuille === "dictee"} onFermer={() => setFeuille(null)} />
    </article>
  );
}

function Mission({ carte, id, ouverte }: { carte: CarteIntervention; id: string; ouverte: boolean }) {
  const [detail, afficher] = useState(ouverte);
  const attente = carte.statut === "en_attente_piece";
  const enCours = carte.statut === "en_cours";
  return <article className="mission">
    <button className="mission-titre" aria-expanded={detail} onClick={() => afficher(!detail)}>
      <span className="ligne-profil">
        <time>{formatJour(carte.jour)} · {carte.creneau ?? "Horaire à confirmer"}</time>
        {carte.priorite && <Badge variant={carte.priorite === "P1" ? "danger" : "outline"}>{carte.priorite === "P1" ? "Urgent" : carte.priorite}</Badge>}
        <Badge dot variant={enCours ? "success" : "default"} className={attente ? "piece-terrain" : ""}>
          {attente ? "Pièce attendue" : enCours ? "En cours" : "Planifiée"}
        </Badge>
      </span>
      <strong>{carte.client_nom}</strong>
      <span>{[typeVisite(carte.type), carte.machine_libelle, carte.ville].filter(Boolean).join(" · ")}</span>
      {attente && carte.piece_attendue && <span>En attente de la pièce {carte.piece_attendue}</span>}
      <span className="ouvrir-mission">
        {detail ? "Réduire" : "Voir l’intervention"} <Icone nom="fleche" taille={16}/>
        {carte.gestes.length > 0 && <small>{pluriel(carte.gestes.length, "action enregistrée", "actions enregistrées")}</small>}
      </span>
    </button>
    {detail && <Carte carte={carte} technicienId={id}/>}
  </article>;
}

function Fil({ technicienId, onChanger }: { technicienId: string; onChanger: () => void }) {
  const [params, setParams] = useSearchParams();
  const [vue, changerVue] = useState("semaine");
  const jour = params.get("jour");
  const profil = useProfil(technicienId);
  const f = profil.data;
  if (profil.isPending) return <Squelette hauteur={320}/>;
  if (!f) return <div className="pile terrain">
    <MessageErreur erreur={profil.error} onReessayer={() => void profil.refetch()} />
    {!individuel && <Button onClick={onChanger}>Retour à l’équipe</Button>}
  </div>;
  const t = f.technicien;
  const rapports = f.historique.filter(v => v.compte_rendu).length + rapportsRecents(f).length;
  const missions = f.semaine.filter(c => !jour || c.jour === jour);
  const selectionner = (date?: string) => {
    const suite = new URLSearchParams(params);
    if (date) suite.set("jour", date);
    else suite.delete("jour");
    setParams(suite, { replace: true });
    changerVue("semaine");
  };
  return <div className="terrain profil-terrain">
    {!individuel && <Button variant="ghost" className="retour-equipe" onClick={onChanger}>← Équipe terrain</Button>}
    <div className="profil-grille">
      <aside className="fiche-terrain">
        <h1><Identite t={t} grand /></h1>
        <p>Du {formatJourCourt(t.planning[0].date)} au {formatJour(t.planning[t.planning.length-1].date)} {t.planning[0].date.slice(0,4)}</p>
        <dl>
          <div><dt>Interventions passées</dt><dd>{formatNombre(f.historique.length)}</dd></div>
          <div><dt>Comptes rendus</dt><dd>{formatNombre(rapports)}</dd></div>
          <div><dt>À faire cette semaine</dt><dd>{f.semaine.length}</dd></div>
        </dl>
        {t.planning.filter(j => j.astreinte).map(j => <Badge key={j.date}>Astreinte · {formatJour(j.date)}</Badge>)}
      </aside>
      <section className="profil-contenu">
        <Segmented aria-label="Activité du technicien" value={vue} onValueChange={changerVue} options={[
          {value:"semaine",label:"À faire"}, {value:"historique",label:"Historique"}, {value:"rapports",label:"Comptes rendus"},
        ]}/>
        {vue === "semaine" ? <>
          <div className="ligne-profil">
            <h2>{jour ? formatJour(jour) : "Planning de la semaine"}</h2>
            <span className="info-profil">{pluriel(missions.length,"intervention")}</span>
          </div>
          <nav className="jours" aria-label="Choisir le jour">
            <button className="jour" aria-pressed={!jour} onClick={()=>selectionner()}>Tout<b>{f.semaine.length}</b></button>
            {t.planning.map(j => <button key={j.date} className="jour" aria-pressed={jour===j.date} onClick={()=>selectionner(j.date)}>
              {formatJourCourt(j.date)}<b>{total(j)}</b>
            </button>)}
          </nav>
          {missions.length === 0 && <p className="message-terrain">{jour ? "Aucune intervention ce jour-là." : "Aucune intervention attribuée cette semaine."}</p>}
          {missions.map(c => <Mission key={c.planif_id + (jour ?? "")} carte={c} id={t.id} ouverte={!!jour && missions.length===1}/>)}
        </> : <Archives key={vue} profil={f} rapport={vue==="rapports"}/>}
      </section>
    </div>
  </div>;
}

export default function Terrain() {
  const [params, setParams] = useSearchParams();
  const choix = useFiltresEquipe();
  const [memorise, memoriser] = useState(lireTechnicien);
  const id = individuel ? "E085" : params.get("profil") ?? (params.has("equipe") ? null : memorise);
  const ouvrir = (t: Technicien, jour?: string) => {
    ecrireTechnicien(t.id);
    setParams({ profil: t.id, ...(jour ? { jour } : {}) });
    window.scrollTo(0, 0);
  };
  return id ? <Fil key={id} technicienId={id} onChanger={() => {
    ecrireTechnicien(null);
    memoriser(null);
    setParams({ equipe: "1" });
    window.scrollTo(0, 0);
  }} /> : <Equipe choix={choix} ouvrir={ouvrir} />;
}
