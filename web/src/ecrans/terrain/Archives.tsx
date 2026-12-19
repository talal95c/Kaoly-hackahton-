import { useState } from "react";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { InputGroup, InputGroupInput } from "@/components/fabricui/input";
import type { ProfilTerrain } from "../../api/modeles";
import { Icone } from "../../design";
import { formatDate, formatDateHeure, pluriel, texteHumain } from "../../format";

type Visite = ProfilTerrain["historique"][number];
const types: Record<string, string> = {
  depannage: "Breakdown", revisite: "Return visit", preventive: "Preventive maintenance",
  controle_etancheite: "Leak check", visite_devis: "Quote visit", installation: "Installation",
};
export const typeVisite = (type: string) => types[type] ?? texteHumain(type);
const etats: Record<string, string> = {
  resolu: "Resolved", non_resolu: "Not resolved", piece_a_commander: "Part to order",
  devis_a_faire: "Quote needed", client_absent: "Customer absent", annulee: "Cancelled", terminee: "Completed",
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
      <strong>{v.client_nom || "Customer not specified"}</strong>
      <span>{[typeVisite(v.type), v.machine, v.duree_min != null && v.duree_min + " min"].filter(Boolean).join(" · ")}</span>
    </summary>
    <div className="texte-rapport">
      {v.symptome && <p><b>Reason</b> {v.symptome}</p>}
      <h3>{v.rapport === "papier" ? "Paper report" : "Report"}</h3>
      <p>{v.compte_rendu || "No report recorded."}</p>
      <small>{[v.intervention_id, v.equipement_id].filter(Boolean).join(" · ")}</small>
      {v.attribution && <small>Inferred attribution · {v.attribution}</small>}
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
        <InputGroupInput type="search" aria-label="Search the archives" placeholder="Customer, machine, word in the report…"
          value={q} onChange={e => {chercher(e.target.value); aller(0);}} />
      </InputGroup>
      <select aria-label="Year" value={annee} onChange={e => {choisir(e.target.value); aller(0);}}>
        <option value="">All years</option>
        {[...annees].filter(Boolean).sort().reverse().map(a => <option key={a}>{a}</option>)}
      </select>
    </div>
    <p className="info-profil" role="status">{rapport ? pluriel(visites.length + recents.length, "report") : pluriel(visites.length, "past job")} · Most recent first</p>
    {page === 0 && recents.map(({carte, geste},i) => <article className="archive texte-rapport" key={carte.planif_id+i}>
      <div className="ligne-profil"><time>{formatDateHeure(geste.horodatage)}</time><Badge variant="success">Field log</Badge></div>
      <strong>{carte.client_nom}</strong>
      <p>{geste.note}</p><small>{geste.libelle} · {carte.planif_id}</small>
    </article>)}
    {visites.slice(page*taille,(page+1)*taille).map(v => <VisitePassee key={v.intervention_id} v={v} rapport={rapport}/>)}
    {!visites.length && !recents.length && <p>No results for this selection.</p>}
    {pages > 1 && <nav aria-label="Archive pages" className="pagination-profil">
      <Button variant="ghost" disabled={!page} onClick={()=>changer(page-1)}>Previous</Button>
      <span>{page+1} / {pages}</span>
      <Button disabled={page+1>=pages} onClick={()=>changer(page+1)}>Next</Button>
    </nav>}
  </div>;
}
