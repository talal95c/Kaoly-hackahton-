/**
 * Vue de la présidente (Marion Kone). En haut, les insights en cartes ; ouvrir une carte ajoute un onglet
 * et l'active. « Aujourd'hui » garde les cartes et la conversation. Tout chiffre vient de l'API.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { requete } from "../../api/client";
import { Button } from "../../components/fabricui/button";
import { Skeleton } from "../../components/fabricui/skeleton";
import { useCibleDemo, useDemo } from "../../demo/FournisseurDemo";
import { dateLongue, nombre, useDevisEtats, useFluxDemo, useR404A } from "../../demo/api";
import { Icone, type NomIcone } from "../../design/icones";
import { formatMontant, formatMontantCourt, formatNombre } from "../../format";
import type { Espace, Sujet } from "../EspaceRadar";
import { Profils, profil } from "../Profils";
import { BarreOnglets, type Onglet } from "./BarreOnglets";
import { Conversation } from "./Conversation";
import { OngletDevis } from "./OngletDevis";
import { OngletR404A } from "./OngletR404A";
import "../espace.css";
import "./presidente.css";

const MOTIFS: Record<string, string> = {
  m1: "devis à traiter",
  m3: "interventions à facturer",
  m5: "contrats à examiner",
  m7: "dossiers de recouvrement",
};
const ICONES: Record<string, NomIcone> = { m7: "horloge", m1: "document", m3: "euro", m5: "relancer" };
const TEINTES: Record<string, string> = { m7: "#ffceb8", m1: "#d8c6ff", m3: "#f3e2a6", m5: "#c3d3ea" };

const AUJOURDHUI = "aujourdhui";

function CarteInsight({
  titre,
  icone,
  teinte,
  valeur,
  motif,
  ouvert,
  ouvrir,
  rang,
  cible,
}: {
  titre: string;
  icone: NomIcone;
  teinte: string;
  valeur: ReactNode;
  motif: ReactNode;
  ouvert: boolean;
  ouvrir: () => void;
  rang: number;
  cible?: Record<string, string | undefined>;
}) {
  return (
    <button
      type="button"
      className="pres-carte"
      style={{ ["--teinte" as string]: teinte, ["--i" as string]: rang }}
      aria-pressed={ouvert}
      onClick={ouvrir}
      {...cible}
    >
      <span className="pres-carte__haut">
        <span>
          <Icone nom={icone} taille={15} /> {titre}
        </span>
        <Icone nom={ouvert ? "fleche" : "plus"} taille={13} />
      </span>
      <strong className="pres-carte__valeur">{valeur}</strong>
      <span className="pres-carte__motif">{motif}</span>
    </button>
  );
}

function CarteDevis({ ouvert, ouvrir }: { ouvert: boolean; ouvrir: () => void }) {
  const q = useDevisEtats();
  const cible = useCibleDemo("insight-devis");
  const c = q.data?.comptes;
  return (
    <CarteInsight
      titre="Devis"
      icone="envoi"
      teinte="#bad6ff"
      rang={0}
      ouvert={ouvert}
      ouvrir={ouvrir}
      cible={cible}
      valeur={q.isPending ? <Skeleton width={64} height={22} /> : c ? nombre(c.envoye) : "—"}
      motif={
        q.isPending ? (
          <Skeleton width="80%" />
        ) : c ? (
          `envoyés · ${nombre(c.pret)} prêts · ${nombre(c.signe)} signés`
        ) : (
          "état des devis indisponible"
        )
      }
    />
  );
}

function CarteR404A({ ouvert, ouvrir }: { ouvert: boolean; ouvrir: () => void }) {
  const q = useR404A();
  const cible = useCibleDemo("insight-r404a");
  const d = q.data;
  const fin = d ? new Date(`${d.fin_entretien}T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "";
  return (
    <CarteInsight
      titre="Plan R404A"
      icone="goutte"
      teinte="#9de5d8"
      rang={1}
      ouvert={ouvert}
      ouvrir={ouvrir}
      cible={cible}
      valeur={q.isPending ? <Skeleton width={64} height={22} /> : d ? nombre(d.machines_r404a) : "—"}
      motif={
        q.isPending ? <Skeleton width="80%" /> : d ? `machines chez ${nombre(d.clients_r404a)} clients · échéance ${fin}` : "plan R404A indisponible"
      }
    />
  );
}

function OngletDossiers({ sujet }: { sujet: Sujet }) {
  return (
    <div className="pres-pile">
      <header className="pres-entete">
        <div>
          <h2>{sujet.titre}</h2>
          <p>
            {formatNombre(sujet.total)} {MOTIFS[sujet.module] ?? "dossiers"} · {formatMontantCourt(sujet.montant)}
          </p>
        </div>
      </header>
      {sujet.conseil && <p className="pres-conseil">{sujet.conseil}</p>}
      {sujet.dossiers.length === 0 ? (
        <p className="pres-vide">Aucun dossier dans cette catégorie.</p>
      ) : (
        <ul className="pres-dossiers">
          {sujet.dossiers.map((d) => (
            <li key={d.id}>
              <Link to={`/actions/${encodeURIComponent(d.id)}#document`} className="pres-dossier">
                <span className="pres-dossier__texte">
                  <strong>{d.titre}</strong>
                  <span>{d.resume}</span>
                </span>
                <span className="pres-dossier__montant">
                  {formatMontant(d.montant)} <small>{d.unite_montant}</small>
                </span>
                <Icone nom="fleche" taille={15} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link className="pres-lien" to={`/radar/actions?module=${sujet.module}&statut=a_valider`}>
        Voir les {formatNombre(sujet.total)} dossiers
      </Link>
    </div>
  );
}

export default function EspacePresidente() {
  const espace = useQuery({ queryKey: ["espace", profil.id], queryFn: () => requete<Espace>("/espace?profil=" + profil.id) });
  useFluxDemo();
  const { atteindre } = useDemo();
  const [ouverts, setOuverts] = useState<string[]>([AUJOURDHUI]);
  const [actif, setActif] = useState(AUJOURDHUI);
  const [sens, setSens] = useState(1);
  const barre = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Aujourd'hui · Dara";
    window.scrollTo(0, 0);
  }, []);

  const data = espace.data;
  const sujets = (data?.insights ?? []).filter((s) => s.total > 0 || s.dossiers.length > 0);
  const libelle = (id: string) =>
    id === AUJOURDHUI ? "Aujourd'hui" : id === "devis" ? "Devis" : id === "r404a" ? "Plan R404A" : sujets.find((s) => `m:${s.module}` === id)?.titre ?? id;
  const onglets: Onglet[] = ouverts.map((id) => ({ id, libelle: libelle(id), fermable: id !== AUJOURDHUI }));

  const choisir = (id: string) => {
    setSens(ouverts.indexOf(id) >= ouverts.indexOf(actif) ? 1 : -1);
    setActif(id);
  };
  const ouvrir = (id: string) => {
    setOuverts((o) => (o.includes(id) ? o : [...o, id]));
    setSens(1);
    setActif(id);
    if (id === "devis") atteindre("onglet-devis");
    if (id === "r404a") atteindre("onglet-r404a");
    const b = barre.current;
    if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const fermer = (id: string) => {
    const i = ouverts.indexOf(id);
    const reste = ouverts.filter((x) => x !== id);
    setOuverts(reste);
    if (actif === id) {
      setSens(-1);
      setActif(reste[Math.max(0, i - 1)] ?? AUJOURDHUI);
    }
  };

  const panneaux: { id: string; contenu: ReactNode }[] = ouverts.map((id) => ({
    id,
    contenu:
      id === AUJOURDHUI ? null : id === "devis" ? (
        <OngletDevis />
      ) : id === "r404a" ? (
        <OngletR404A />
      ) : (
        (() => {
          const s = sujets.find((x) => `m:${x.module}` === id);
          return s ? <OngletDossiers sujet={s} /> : <p className="pres-vide">Cette catégorie n'est plus disponible.</p>;
        })()
      ),
  }));

  return (
    <div className="radar-espace pres" data-theme="dark" lang="fr">
      <header className="barre-radar pres-barre">
        <a href="/" className="pres-marque" aria-label="Dara, accueil">
          <Icone nom="radar" taille={18} /> Dara
        </a>
        <Profils />
      </header>

      <main className="pres__contenu">
        <div ref={barre} className="pres-onglets-zone">
          <BarreOnglets onglets={onglets} actif={actif} choisir={choisir} fermer={fermer} />
        </div>

        <section
          id={`pres-panneau-${AUJOURDHUI}`}
          role="tabpanel"
          aria-labelledby={`pres-onglet-${AUJOURDHUI}`}
          className="pres-panneau"
          data-sens={sens}
          hidden={actif !== AUJOURDHUI}
        >
          <div className="pres-accueil">
            <h1>Bonjour {data ? data.profil.nom.split(" ")[0] : profil.nom.split(" ")[0]}</h1>
            <p className="pres-date">{data ? dateLongue(data.date) : "\u00a0"}</p>
          </div>

          <div className="pres-cartes">
            <CarteDevis ouvert={ouverts.includes("devis")} ouvrir={() => ouvrir("devis")} />
            <CarteR404A ouvert={ouverts.includes("r404a")} ouvrir={() => ouvrir("r404a")} />
            {espace.isPending &&
              [0, 1, 2, 3].map((i) => <Skeleton key={i} shape="block" height={132} className="pres-carte-squelette" />)}
            {sujets.map((s, i) => (
              <CarteInsight
                key={s.module}
                titre={s.titre}
                icone={ICONES[s.module] ?? "document"}
                teinte={TEINTES[s.module] ?? "#c3d3ea"}
                rang={i + 2}
                ouvert={ouverts.includes(`m:${s.module}`)}
                ouvrir={() => ouvrir(`m:${s.module}`)}
                valeur={formatMontantCourt(s.montant)}
                motif={`${formatNombre(s.total)} ${MOTIFS[s.module] ?? s.titre.toLowerCase()}`}
              />
            ))}
          </div>
          {espace.isError && (
            <div className="pres-vide" role="alert">
              <p>Les indicateurs n'ont pas pu être chargés.</p>
              <Button variant="ghost" onClick={() => void espace.refetch()}>
                Réessayer
              </Button>
            </div>
          )}

          <Conversation equipe={data?.equipe ?? []} />
        </section>

        {panneaux
          .filter((p) => p.id !== AUJOURDHUI)
          .map((p) => (
            <section
              key={p.id}
              id={`pres-panneau-${p.id}`}
              role="tabpanel"
              aria-labelledby={`pres-onglet-${p.id}`}
              className="pres-panneau"
              data-sens={sens}
              hidden={actif !== p.id}
            >
              {p.contenu}
            </section>
          ))}
      </main>
    </div>
  );
}
