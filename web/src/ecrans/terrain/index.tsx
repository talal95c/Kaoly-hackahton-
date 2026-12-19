import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ErreurApi, messageErreur } from "../../api/client";
import { useFil, useGeste, useTechniciens } from "../../api/hooks";
import type { ActionResume, CarteIntervention, Geste, Technicien } from "../../api/modeles";
import type { DefinitionEcran } from "../../coquille/ecran";
import { Bouton, Icone, Montant, Squelette, classes } from "../../design";
import { formatHeure, formatJour, formatJourCourt, formatNombre, formatPourcent, libelleSite, pluriel, texteHumain } from "../../format";
import { FeuilleDictee } from "./Dictee";
import { FeuillePlaque } from "./Plaque";
import { MessageErreur, useEcouter } from "./outils";
import { ListeSignaux } from "./signaux";
import "./styles.css";

export const ecran: DefinitionEcran = { chemin: "/terrain", titre: "Version technicien", ordre: 100, navigation: "terrain", icone: "terrain" };

const CLE_TECHNICIEN = "radar.technicien";
const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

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

/* ---------- Choix du technicien ---------- */
function ChoixTechnicien({ onChoisir }: { onChoisir: (t: Technicien) => void }) {
  const techniciens = useTechniciens();
  const [recherche, setRecherche] = useState("");
  const liste = useMemo(() => {
    const q = normaliser(recherche.trim());
    const tous = [...(techniciens.data ?? [])].sort((a, b) => a.site.localeCompare(b.site) || a.prenom.localeCompare(b.prenom));
    return q ? tous.filter((t) => normaliser(`${t.prenom} ${t.nom} ${t.site} ${t.metier ?? ""}`).includes(q)) : tous;
  }, [techniciens.data, recherche]);

  return (
    <div className="pile terrain">
      <div>
        <h1 className="terrain__titre">Qui êtes-vous ?</h1>
        <p className="discret">Touchez votre nom : Radar prépare vos interventions. Le choix reste sur ce téléphone.</p>
      </div>
      <label className="champ-terrain">
        <span className="visuellement-cache">Chercher un technicien</span>
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher par prénom, nom ou agence" />
      </label>
      {techniciens.isPending ? (
        <div className="pile" style={{ gap: 8 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <Squelette key={i} hauteur={64} />
          ))}
        </div>
      ) : techniciens.isError ? (
        <MessageErreur erreur={techniciens.error} onReessayer={() => void techniciens.refetch()} />
      ) : liste.length === 0 ? (
        <p className="discret">{recherche ? `Personne ne correspond à « ${recherche} ».` : "Aucun technicien n'est enregistré."}</p>
      ) : (
        <ul className="techniciens">
          {liste.map((t) => (
            <li key={t.id}>
              <button type="button" className="technicien" onClick={() => onChoisir(t)}>
                <span className="technicien__initiales" aria-hidden>
                  {t.prenom.charAt(0)}
                  {t.nom.charAt(0)}
                </span>
                <span className="technicien__textes">
                  <strong>
                    {t.prenom} {t.nom}
                  </strong>
                  <span className="petit discret">
                    {libelleSite(t.site)}
                    {t.metier ? ` · ${texteHumain(t.metier)}` : ""} · {pluriel(t.interventions_semaine, "intervention")} cette semaine
                  </span>
                </span>
                <Icone nom="fleche" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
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
  const urgent = carte.priorite && /urgent|haute|1/i.test(carte.priorite);

  return (
    <article className="intervention">
      <header className="intervention__tete">
        <div className="intervention__creneau">
          <Icone nom="horloge" taille={16} />
          <span className="num">{carte.creneau ?? "Horaire à confirmer"}</span>
          <span className="intervention__type">{texteHumain(carte.type)}</span>
          {carte.priorite ? <span className={classes("intervention__priorite", urgent && "intervention__priorite--urgente")}>{texteHumain(carte.priorite)}</span> : null}
        </div>
        <h2 className="intervention__client">{carte.client_nom}</h2>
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
                <span>{g.libelle}</span>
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

/* ---------- Fil du jour ---------- */
function Fil({ technicienId, onChanger }: { technicienId: string; onChanger: () => void }) {
  const [params, setParams] = useSearchParams();
  const jourChoisi = params.get("jour") ?? undefined;
  const fil = useFil(technicienId, jourChoisi);
  const f = fil.data;

  if (fil.isPending)
    return (
      <div className="pile terrain">
        <Squelette hauteur={40} largeur="70%" />
        <Squelette hauteur={48} />
        <Squelette hauteur={320} />
      </div>
    );
  if (fil.isError)
    return (
      <div className="pile terrain">
        <MessageErreur erreur={fil.error} onReessayer={() => void fil.refetch()} />
        <Bouton grand plein variante="discret" onClick={onChanger}>
          Choisir un autre technicien
        </Bouton>
      </div>
    );
  if (!f) return null;

  return (
    <div className="pile terrain">
      <div className="terrain__bonjour">
        <div>
          <h1 className="terrain__titre">Bonjour {f.technicien.prenom}</h1>
          <p className="discret">
            {formatJour(f.jour)} · {f.cartes.length === 0 ? "aucune intervention" : pluriel(f.cartes.length, "intervention")}
          </p>
        </div>
        <button type="button" className="terrain__changer" onClick={onChanger}>
          Changer
        </button>
      </div>

      {f.jours.length > 1 ? (
        <nav className="jours" aria-label="Choisir le jour">
          {f.jours.map((j) => (
            <button
              key={j}
              type="button"
              className={classes("jour", j === f.jour && "jour--actif")}
              aria-pressed={j === f.jour}
              onClick={() => {
                const suite = new URLSearchParams(params);
                suite.set("jour", j);
                setParams(suite, { replace: true });
              }}
            >
              {formatJourCourt(j)}
            </button>
          ))}
        </nav>
      ) : null}

      <div className={classes("pile", fil.isFetching && "terrain__rafraichit")} style={{ gap: 16 }} aria-busy={fil.isFetching}>
        {f.cartes.length === 0 ? (
          <div className="message-terrain">
            <Icone nom="radar" taille={22} />
            <span>Pas d'intervention prévue ce jour-là. Choisissez un autre jour.</span>
          </div>
        ) : (
          f.cartes.map((c) => <Carte key={c.planif_id} carte={c} technicienId={f.technicien.id} />)
        )}
      </div>
      <p className="petit discret centre">
        {formatNombre(f.cartes.reduce((n, c) => n + c.signaux.length, 0))} signaux de Radar sur la journée · chaque geste part au bureau
      </p>
    </div>
  );
}

export default function Terrain() {
  const [technicienId, setTechnicienId] = useState<string | null>(() => lireTechnicien());
  const choisir = (t: Technicien | null) => {
    ecrireTechnicien(t?.id ?? null);
    setTechnicienId(t?.id ?? null);
  };
  return technicienId ? <Fil technicienId={technicienId} onChanger={() => choisir(null)} /> : <ChoixTechnicien onChoisir={choisir} />;
}
