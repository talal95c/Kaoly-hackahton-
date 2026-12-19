import { motion, MotionConfig } from "motion/react";
import { Segmented } from "@/components/fabricui/tabs";
import { useState, useSyncExternalStore } from "react";
import { BotAvatar } from "bot-avatars";
import { Avatar } from "@/components/fabricui/avatar";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { InputGroup, InputGroupInput } from "@/components/fabricui/input";
import { useTechniciens } from "../../api/hooks";
import type { Technicien } from "../../api/modeles";
import { Icone, Squelette } from "../../design";
import { formatJour, formatJourCourt, libelleSite, pluriel } from "../../format";
import { MessageErreur } from "./outils";

const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type Jour = Technicien["planning"][number];
export const total = (j: Jour) => j.en_cours + j.en_attente + j.planifiees;
const filtres = ["Toute l’équipe", "En cours", "Pièce attendue", "Astreinte", "Sans mission"] as const;
type Filtre = typeof filtres[number];

function cible(t: Technicien, filtre: Filtre) {
  const jours = t.planning;
  if (filtre === "Astreinte") return jours.find(j => j.astreinte);
  if (filtre === "Pièce attendue") return jours.find(j => j.en_attente);
  if (filtre === "En cours") return jours.find(j => j.en_cours);
  return jours.find(j => j.en_cours) ?? jours.find(total) ?? jours[0];
}

const mobile = window.matchMedia("(max-width: 760px)");
function suivreMobile(actualiser: () => void) {
  mobile.addEventListener("change", actualiser);
  return () => mobile.removeEventListener("change", actualiser);
}

function apparence(metier: Technicien["metier"]) {
  switch (metier) {
    case "Technicien frigoriste": return { type: "square", color: "#70CFFF" } as const;
    case "Technicien cuisine professionnelle": return { type: "clover", color: "#FFAD62" } as const;
    default: return { type: "flower", color: "#90DEB3" } as const;
  }
}

export function Identite({ t, grand }: { t: Technicien; grand?: boolean }) {
  const surMobile = useSyncExternalStore(suivreMobile, () => mobile.matches);
  return <span className="identite" data-site={t.site}>
    {surMobile ? (
      <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}>
        <BotAvatar {...apparence(t.metier)} size={grand ? 64 : 44}
          seed={Number(t.id.replace(/\D/g, ""))} jumpEvery={0} theme="dark" />
      </span>
    ) : <Avatar name={t.prenom + " " + t.nom} decorative size={grand ? "lg" : "md"} />}
    <span><strong>{t.prenom} {t.nom}</strong>
      <small>{libelleSite(t.site)} · {t.metier?.replace(/^Technicien /, "").replace(/^./, c => c.toUpperCase()) ?? "Technicien"}</small>
    </span>
  </span>;
}

const profilsParPage = 6;

export function useFiltresEquipe() {
  const [recherche, chercher] = useState("");
  const [site, agence] = useState("");
  const [filtre, filtrer] = useState<Filtre>("Toute l’équipe");
  const [page, aller] = useState(0);
  return {
    recherche, site, filtre, page, aller,
    chercher: (q: string) => { chercher(q); aller(0); },
    agence: (s: string) => { agence(s); aller(0); },
    filtrer: (f: Filtre) => { filtrer(f); aller(0); },
  };
}

export function Equipe({ ouvrir, choix }: {
  ouvrir: (t: Technicien, jour?: string) => void;
  choix: ReturnType<typeof useFiltresEquipe>;
}) {
  const { recherche, chercher, site, agence, filtre, filtrer, page, aller } = choix;
  const requete = useTechniciens();
  if (requete.isPending) return <Squelette hauteur={320} />;
  if (requete.isError) return <MessageErreur erreur={requete.error} onReessayer={() => void requete.refetch()} />;
  const q = normaliser(recherche.trim());
  const equipe = requete.data.filter(t => (!site || site === t.site) &&
    normaliser([t.prenom,t.nom,t.site,t.metier,t.id].join(" ")).includes(q));
  const jours = requete.data[0]?.planning ?? [];
  const groupes = filtres.map(label => ({
    label, membres: equipe.filter(t => label === "Toute l’équipe" || (label === "Sans mission" ? !t.interventions_semaine : cible(t,label)))
  }));
  const liste = groupes.find(g => g.label === filtre)!.membres;
  const pages = Math.ceil(liste.length / profilsParPage);
  const debut = page * profilsParPage;
  const changerPage = (numero: number) => {
    aller(numero);
    document.querySelector(".outils-equipe")?.scrollIntoView({block: "nearest"});
  };
  return <section className="equipe">
    <div className="equipe-titre">
      <div><h1>Équipe terrain</h1>
        {jours.length > 0 && <p>Du {formatJourCourt(jours[0].date)} au {formatJour(jours[jours.length-1].date)} {jours[0].date.slice(0,4)}</p>}
      </div>
      <Segmented aria-label="Agence" className="agences" value={site || "tous"}
        options={[{value:"tous",label:"Toutes"}, {value:"paris",label:"Paris"}, {value:"lyon",label:"Lyon"}]}
        onValueChange={v => agence(v === "tous" ? "" : v)} />
    </div>
    <MotionConfig reducedMotion="user">
      <div className="suivi-cartes suivi">
        {groupes.map(({label,membres},i) => (
          <motion.button key={label} type="button" aria-pressed={filtre === label} onClick={() => filtrer(label)}
            whileTap={{scale:.96}} whileHover={{y:-3}}>
            {filtre === label && <motion.span layoutId="selection-terrain" className="suivi-selection"
              transition={{type:"spring",stiffness:420,damping:36}}/>}
            <span className="indicateur-terrain">
              <Icone nom={(["utilisateur","outil","piece","horloge","file"] as const)[i]} taille={21}/>
              <b>{membres.length}</b>
            </span>
            <span>{label}</span>
          </motion.button>
        ))}
      </div>
    </MotionConfig>
    <div className="outils-equipe">
      <InputGroup><Icone nom="recherche" taille={18}/><InputGroupInput type="search" aria-label="Rechercher un technicien" placeholder="Nom, agence ou métier" value={recherche} onChange={e => chercher(e.target.value)} /></InputGroup>
      <span role="status">{pluriel(liste.length,"profil")} · {pluriel(liste.reduce((n,t)=>n+t.interventions_semaine,0),"intervention")} sur la semaine</span>
    </div>
    {!liste.length && <p>Aucun profil ne correspond. <Button variant="ghost" onClick={()=>{chercher("");agence("");filtrer("Toute l’équipe")}}>Effacer les filtres</Button></p>}
    <ul className="annuaire">
      {liste.slice(debut, debut + profilsParPage).map(t => {
        const attente = t.planning.reduce((n,j)=>n+j.en_attente,0);
        const cours = t.planning.reduce((n,j)=>n+j.en_cours,0);
        return <li key={t.id}>
          <button className="profil-lien" onClick={()=>ouvrir(t)}>
            <Identite t={t}/><Icone nom="fleche" taille={18}/>
          </button>
          <div className="semaine">
            {t.planning.map(j => <button key={j.date} data-charge={total(j)>0} onClick={()=>ouvrir(t,j.date)}
              aria-label={t.prenom+" "+t.nom+", "+formatJour(j.date)+", "+pluriel(total(j),"intervention")+(j.astreinte?", astreinte":"")}>
              {formatJourCourt(j.date)}<b>{total(j)||"–"}</b>
            </button>)}
          </div>
          <div className="etiquettes">
            {cours > 0 && <Badge variant="success" dot>{cours} en cours</Badge>}
            {attente > 0 && <Badge className="piece-terrain" dot>{attente} en attente de pièce</Badge>}
            {!cours && !attente && <Badge>{t.interventions_semaine ? pluriel(t.interventions_semaine,"intervention") : "Sans mission"}</Badge>}
            {t.planning.some(j=>j.astreinte) && <Badge variant="outline">Astreinte</Badge>}
          </div>
        </li>;
      })}
    </ul>
    {pages > 1 && <nav className="pagination-profil" aria-label="Pages de l’équipe">
      <Button variant="ghost" disabled={page === 0} onClick={() => changerPage(page - 1)}>Précédent</Button>
      <span aria-live="polite">Page {page + 1} sur {pages}</span>
      <Button disabled={page + 1 >= pages} onClick={() => changerPage(page + 1)}>Suivant</Button>
    </nav>}
  </section>;
}
