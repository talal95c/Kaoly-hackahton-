import { useState } from "react";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { InputGroup, InputGroupInput } from "@/components/fabricui/input";
import type { ProfilTerrain } from "../../api/modeles";
import { Icone } from "../../design";
import { formatDate, formatDateHeure, pluriel, texteHumain } from "../../format";

type Visite = ProfilTerrain["historique"][number];
const types: Record<string, string> = {
  depannage: "Dépannage", revisite: "Revisite", preventive: "Entretien préventif",
  controle_etancheite: "Contrôle d’étanchéité", visite_devis: "Visite pour devis", installation: "Installation",
};
export const typeVisite = (type: string) => types[type] ?? texteHumain(type);
const etats: Record<string, string> = {
  resolu: "Résolu", non_resolu: "Non résolu", piece_a_commander: "Pièce à commander",
  devis_a_faire: "Devis à faire", client_absent: "Client absent", annulee: "Annulée", terminee: "Terminée",
};
const etat = (v: Visite) => v.statut === "terminee" && v.resultat ? v.resultat : v.statut;
const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const taille = 15;

export function rapportsRecents(profil: ProfilTerrain) {
  return profil.semaine.flatMap(c => c.gestes
    .filter(g => g.type === "compte_rendu" || (g.type === "piece_posee" && g.note))
    .map(g => ({ carte: c, geste: g })))
    .sort((a,b) => b.geste.horodatage.localeCompare(a.geste.horodatage));
}

function VisitePassee({ v, rapport }: { v: Visite; rapport: boolean }) {
  const statut = etat(v);
  return <details className="archive" open={rapport}>
    <summary>
      <span className="ligne-profil">
        <time>{formatDate(v.date_intervention)}</time>
        <Badge variant={statut === "resolu" ? "success" : "default"}>{etats[statut] ?? texteHumain(statut)}</Badge>
      </span>
      <strong>{v.client_nom || "Client non renseigné"}</strong>
      <span>{[typeVisite(v.type), v.machine, v.duree_min != null && v.duree_min + " min"].filter(Boolean).join(" · ")}</span>
    </summary>
    <div className="texte-rapport">
      {v.symptome && <p><b>Motif</b> {v.symptome}</p>}
      <h3>Compte rendu {v.rapport === "papier" ? "papier" : ""}</h3>
      <p>{v.compte_rendu || "Aucun compte rendu renseigné."}</p>
      <small>{[v.intervention_id, v.equipement_id].filter(Boolean).join(" · ")}</small>
      {v.attribution && <small>Attribution déduite · {v.attribution}</small>}
    </div>
  </details>;
}

export function Archives({ profil, rapport }: { profil: ProfilTerrain; rapport: boolean }) {
  const [q, chercher] = useState("");
  const [annee, choisir] = useState("");
  const [page, aller] = useState(0);
  const terme = normaliser(q.trim());
  const recents = rapport ? rapportsRecents(profil).filter(({carte, geste}) =>
    (!annee || geste.horodatage.startsWith(annee)) &&
    normaliser([carte.client_nom, carte.planif_id, carte.machine_id, geste.note, geste.libelle].join(" ")).includes(terme)
  ) : [];
  const visites = profil.historique.filter(v => (!rapport || v.compte_rendu) &&
    (!annee || v.date_intervention?.startsWith(annee)) &&
    (!terme || normaliser([v.client_nom, v.intervention_id, v.equipement_id, v.machine, v.symptome,
      v.compte_rendu, typeVisite(v.type), etats[etat(v)], formatDate(v.date_intervention)].join(" ")).includes(terme)));
  const annees = new Set(profil.historique.map(v => v.date_intervention?.slice(0,4)));
  if (rapport) rapportsRecents(profil).forEach(({geste}) => annees.add(geste.horodatage.slice(0,4)));
  const pages = Math.ceil(visites.length / taille);
  const changer = (n: number) => {
    aller(n);
    document.querySelector(".profil-contenu")?.scrollIntoView({block:"start"});
  };
  return <div className="archives">
    <div className="recherche-archives">
      <InputGroup><Icone nom="recherche" taille={18}/>
        <InputGroupInput type="search" aria-label="Rechercher dans les archives" placeholder="Client, machine, mot du rapport…"
          value={q} onChange={e => {chercher(e.target.value); aller(0);}} />
      </InputGroup>
      <select aria-label="Année" value={annee} onChange={e => {choisir(e.target.value); aller(0);}}>
        <option value="">Toutes les années</option>
        {[...annees].filter(Boolean).sort().reverse().map(a => <option key={a}>{a}</option>)}
      </select>
    </div>
    <p className="info-profil" role="status">{rapport ? pluriel(visites.length + recents.length, "compte rendu", "comptes rendus") : pluriel(visites.length, "intervention passée", "interventions passées")} · Les plus récents en premier</p>
    {page === 0 && recents.map(({carte, geste},i) => <article className="archive texte-rapport" key={carte.planif_id+i}>
      <div className="ligne-profil"><time>{formatDateHeure(geste.horodatage)}</time><Badge variant="success">Journal terrain</Badge></div>
      <strong>{carte.client_nom}</strong>
      <p>{geste.note}</p><small>{geste.libelle} · {carte.planif_id}</small>
    </article>)}
    {visites.slice(page*taille,(page+1)*taille).map(v => <VisitePassee key={v.intervention_id} v={v} rapport={rapport}/>)}
    {!visites.length && !recents.length && <p>Aucun résultat pour cette sélection.</p>}
    {pages > 1 && <nav aria-label="Pages des archives" className="pagination-profil">
      <Button variant="ghost" disabled={!page} onClick={()=>changer(page-1)}>Précédent</Button>
      <span>{page+1} / {pages}</span>
      <Button disabled={page+1>=pages} onClick={()=>changer(page+1)}>Suivant</Button>
    </nav>}
  </div>;
}
