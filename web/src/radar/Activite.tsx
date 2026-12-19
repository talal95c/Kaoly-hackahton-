import { Accordion, AccordionItem } from "../components/fabricui/accordion";
import { Button } from "../components/fabricui/button";
import { Input } from "../components/fabricui/input";
import { Select } from "../components/fabricui/select";
import { Skeleton } from "../components/fabricui/skeleton";
import { Segmented } from "../components/fabricui/tabs";
import { MotionConfig, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, requete } from "../api/client";
import { useMeta, useModules } from "../api/hooks";
import { formatDate, formatMontant, formatNombre, libelleSite, libelleStatut, libelleTypeAction } from "../format";
import { Icone, type NomIcone } from "../design/icones";
import { Relecture } from "./Relecture";
import { terrain, accueilTerrain, adv, direction } from "./Profils";
import { NavigationRadar } from "./NavigationRadar";

const taches = { a_valider: "À traiter", deposee: "Déposées en démo", encaissee: "Encaissées", ignoree: "Ignorées", validee: "Validées" };
const suivi: Record<string, string> = {
  en_cours: "En intervention", planifiee: "Planifiée", en_attente_piece: "Pièces attendues",
  terminee: "Terminée", annulee: "Annulée", client_absent: "Client absent",
  a_envoyer: "Devis à envoyer", en_attente: "Devis envoyé · réponse attendue",
  sans_reponse: "Devis sans réponse", accepte: "Devis accepté", refuse: "Devis refusé",
};
type Dossier = {
  piece: string | null; priorite: string | null; materiel: string | null;
  paris: number; lyon: number; urgents: number;
  id: string; client: string; site: string; statut: string; jour: string;
  intervention: string | null; machine: string | null; technicien: string | null;
  visite: string | null; etat: string | null; rapport: string | null;
  devis: string | null; objet: string | null; demande: string | null;
  envoi: string | null; reponse: string | null; montant: number | null;
};

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

function jour(date: string | null) {
  return date ? dateCourte.format(new Date(date + "T12:00:00")) : "";
}

const symboles: Record<string, NomIcone> = {
  "Intervention": "outil", "Pièce attendue": "piece", "Terminée": "coche",
  "Devis accepté": "coche", "Devis refusé": "fermer", "Annulée": "fermer",
  "Client absent": "fermer", "Devis demandé": "document", "Envoyé": "envoi",
};

function Parcours({ dossier: d }: { dossier: Dossier }) {
  const interruption = d.etat === "annulee" || d.etat === "client_absent";
  const etapes = d.devis
    ? [
        ...(d.etat ? [{ nom: "Intervention", date: d.visite }] : []),
        { nom: "Devis demandé", date: d.demande },
        { nom: "Envoyé", date: d.envoi },
        { nom: d.reponse ? suivi[d.statut] : "Réponse client", date: d.reponse },
      ]
    : [
        { nom: d.etat === "en_attente_piece" ? "Pièce attendue" : "Planification" },
        { nom: interruption ? suivi[d.statut] : "Intervention", date: d.visite },
        ...(!interruption ? [{ nom: "Terminée" }] : []),
      ];
  const position = d.devis
    ? etapes.length - (d.reponse ? 1 : d.envoi ? 2 : 3)
    : d.etat === "terminee" ? 2 : interruption || d.etat === "en_cours" ? 1 : 0;
  const statutCourt = d.statut === "en_attente" ? "Chez le client" : suivi[d.statut];

  return <Accordion defaultValue={-1}>
    <AccordionItem title={
      <span className="suivi-resume">
        <strong>{d.client}</strong>
        <span className="suivi-etat">
          <span className="suivi-barres" aria-hidden="true">
            {etapes.map((e, i) => <i key={e.nom} data-actif={i <= position} />)}
          </span>
          {statutCourt}
        </span>
        <time title={formatDate(d.jour)}>{jour(d.jour)}</time>
      </span>
    }>
      <div className="suivi-histoire">
        <ol className="suivi-frise">
          {etapes.map((e, i) => (
            <li key={e.nom} aria-current={i === position ? "step" : undefined} data-actif={i <= position}>
              <span><Icone taille={16} nom={i < position ? "coche" : symboles[e.nom] ?? "horloge"} /></span>
              {e.nom}
              {e.date && <small>{formatDate(e.date)}</small>}
            </li>
          ))}
        </ol>
        {d.devis && <strong>{d.objet} · {formatMontant(d.montant)} HT</strong>}
        <p>{[libelleSite(d.site), d.technicien].filter(Boolean).join(" · ")}</p>
        {d.rapport && <p>{d.rapport}</p>}
        <small>{[d.id, d.intervention, d.machine, !d.devis && d.objet].filter(Boolean).join(" · ")}</small>
        <Link to={"/radar/actions?q=" + encodeURIComponent(d.client)}>Tâches du client →</Link>
      </div>
    </AccordionItem>
  </Accordion>;
}

function Interventions({ lignes, total, filtrer }: {
  lignes: Dossier[]; total: number; filtrer: (site: string) => void;
}) {
  const premier = lignes[0];
  if (!premier) return null;
  const attente = premier.statut === "en_attente_piece";
  return <>
    <div className="volume-visites">
      <div><strong>{attente ? "Visites bloquées" : "Interventions en cours"}</strong>
        <small>{premier.urgents} en priorité 1 sur {total}</small></div>
      {(["paris","lyon"] as const).filter(site=>premier[site]>0).map(site =>
        <button key={site} onClick={()=>filtrer(site)} aria-label={"Filtrer sur "+libelleSite(site)}>
          {libelleSite(site)} <span><i style={{width:(100*premier[site]/total)+"%"}}/></span> {premier[site]}
        </button>)}
    </div>
    <div className="missions-radar">{lignes.map(d=>
      <article key={d.id} data-piece={attente}>
        <div><Icone nom={attente ? "piece" : "outil"}/>{libelleSite(d.site)}
          <time>{jour(d.jour)} · {d.objet}</time></div>
        <strong>{attente ? d.piece || "Pièce à préciser" : d.client}</strong>
        <p>{[attente && d.client, d.materiel].filter(Boolean).join(" · ")}</p>
        <div><span data-urgent={d.priorite==="P1"}>{d.priorite==="P1"?"Urgent":d.priorite}</span>{d.technicien}</div>
        <details><summary>Voir le dossier</summary><p>{d.rapport}</p>
          <small>{[d.id,d.machine,d.intervention].filter(Boolean).join(" · ")}</small>
          <Link to={"/radar/actions?q="+encodeURIComponent(d.client)}>Tâches du client →</Link>
        </details>
      </article>)}</div>
  </>;
}

export default function Activite() {
  return terrain ? <Navigate replace to={accueilTerrain}/> : <File/>;
}

function File() {
  const [message, confirmer] = useState("");
  const [params, setParams] = useSearchParams();
  const historique = params.get("vue") === "suivi";
  const site = params.get("site") ?? (adv && !params.size ? "paris" : "");
  const statut = params.get("statut") ?? (historique ? "" : "a_valider");
  const module = params.get("module") ?? (adv && !params.size ? "m1" : "");
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const q = params.get("q") || "";
  const [filtres, afficherFiltres] = useState(false);
  const limite = 20;
  const [texte, saisir] = useState(q);
  const meta = useMeta();
  const modules = useModules();
  useEffect(() => { saisir(q); }, [q]);
  useEffect(() => { document.title = "Activité · Radar"; }, []);
  function changer(champs: Record<string, string>) {
    const suite = new URLSearchParams(params);
    if (!params.size && adv) { suite.set("site", site); suite.set("module", module); }
    suite.set("vue", historique ? "suivi" : "taches");
    confirmer("");
    suite.delete("page");
    for (const [cle, valeur] of Object.entries(champs)) suite.set(cle, valeur);
    for (const cle of ["q", "module", "site"]) {
      if (!suite.get(cle)) suite.delete(cle);
    }
    setParams(suite);
    window.scrollTo(0,0);
  }
  const actions = useQuery({
    queryKey: ["actions", "entreprise", module, site, statut, q, page],
    queryFn: () => api.actions({ module, site, statut, q, page, taille: 20 }),
    enabled: !historique,
  });
  const dossiers = useQuery({
    queryKey: ["activite", site, statut, q, page],
    queryFn: () => requete<{ total: number; elements: Dossier[] }>("/activite?" + new URLSearchParams({ site, statut, q, page: String(page) })),
    enabled: historique,
  });
  const resultat = historique ? dossiers : actions;
  const total = resultat.data?.total ?? 0;
  const vues = [
    ["À traiter", "a_valider", "file"], ["En intervention", "en_cours", "outil"],
    ["Pièces attendues", "en_attente_piece", "piece"], ["Chez le client", "en_attente", "envoi"],
    ["Devis acceptés", "accepte", "coche"],
  ] as const;
  return <MotionConfig reducedMotion="user"><div className="radar-cadre radar-activite" data-theme="dark">
    <NavigationRadar historique={historique} />
    <main>
      <header>
        <div>
          <Link className="retour-radar" to="/radar">← Mon espace Radar</Link>
          <h1>{historique ? "Suivi des dossiers" : direction ? "Détail des indicateurs" : adv ? "Bureau des ventes" : "Activité commerciale"}</h1>
          <p>{meta.data && formatDate(meta.data.date_reference)}</p>
        </div>
        <Segmented aria-label="Agence" value={site || "tous"}
          options={[{ value: "tous", label: "Toutes" }, { value: "paris", label: "Paris" }, { value: "lyon", label: "Lyon" }]}
          onValueChange={value => changer({ site: value === "tous" ? "" : value })} />
      </header>
      <div className="suivi-cartes">
        {vues.map(([nom, etape, icone], index) =>
          <motion.button whileTap={{ scale: .96 }} whileHover={{ y: -3 }} key={etape} aria-pressed={statut === etape}
            onClick={() => changer({ vue: index ? "suivi" : "taches", statut: etape, module: !index && adv ? "m1" : "", q: "" })}>
            {statut === etape && <motion.span layoutId="suivi-selection" className="suivi-selection" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
            <Icone nom={icone} taille={22} /><span>{nom}</span>
          </motion.button>)}
      </div>
      <h2>{historique ? suivi[statut] || "Dossiers" : module === "m1" ? "Devis et relances" : statut === "a_valider" ? "Décisions en attente" : "Tâches"} <span>{resultat.data && formatNombre(total)}</span></h2>
      <form onSubmit={event => { event.preventDefault(); changer({ q: texte.trim() }); }}>
        <div className="suivi-recherche"><Input type="search" aria-label="Recherche" placeholder={historique ? "Client, technicien, matériel…" : "Rechercher un client ou un dossier…"}
          value={texte} onChange={event => { saisir(event.target.value); if (!event.target.value) changer({ q: "" }); }} />
          <Button type="submit" variant="ghost" aria-label="Rechercher"><Icone nom="recherche" /></Button>
        </div>
        <Button type="button" variant="soft" aria-expanded={filtres} onClick={() => afficherFiltres(!filtres)}>
          Filtres{module || (statut && !vues.some(v => v[1] === statut)) ? " •" : ""}
        </Button>
        {filtres && <div className="suivi-filtres">
        <Select label="Statut" value={statut || "tous"}
          onValueChange={value => changer({ statut: value === "tous" ? "" : value })}
          options={[{ value: "tous", label: "Tous les statuts" },
            ...Object.entries(historique ? suivi : taches).map(([value, label]) => ({ value, label }))]} />
        {!historique && <Select label="Activité" value={module || "tous"}
          onValueChange={value => changer({ module: value === "tous" ? "" : value })}
          options={[{ value: "tous", label: "Toutes les activités" },
            ...(modules.data ?? []).map(({ manifeste }) => ({ value: manifeste.id, label: manifeste.nom }))]} />}
        </div>}
      </form>
      {resultat.isPending && <div role="status" aria-label="Chargement">
        {[1, 2, 3].map(id => <Skeleton key={id} shape="block" width="100%" height={58} />)}
      </div>}
      {resultat.isError && <Button onClick={() => resultat.refetch()}>Chargement impossible · Réessayer</Button>}
      {resultat.isSuccess && !total && <p>Aucun résultat pour ces filtres.</p>}
      {page > 1 && !total && resultat.isSuccess && <Button onClick={()=>changer({page:"1"})}>Première page</Button>}
      {message && <p role="status">{message}</p>}
      {module && !historique && <button className="filtre-actif" onClick={()=>changer({module:""})}>
        {modules.data?.find(m=>m.manifeste.id===module)?.manifeste.nom ?? "Activité filtrée"} ×</button>}
      {historique ? (["en_cours","en_attente_piece"].includes(statut)
        ? <Interventions lignes={dossiers.data?.elements.slice(0,limite) ?? []} total={total} filtrer={site=>changer({site})}/>
        : dossiers.data?.elements.slice(0, limite).map(d => <Parcours key={d.id} dossier={d} />)) :
        actions.data?.elements.slice(0, limite).map(a => <article className="decision-radar" key={a.id}>
          <div className="icone-decision"><Icone nom={a.module==="m1"?"document":a.module==="m7"?"horloge":"euro"}/></div>
          <Link to={"/actions/" + encodeURIComponent(a.id)}>
            <small>{libelleTypeAction(a.type_action)} · {libelleSite(a.site)}{a.origine_terrain && " · Depuis le terrain"}</small>
            <strong>{a.client_nom}</strong>
            <p>{a.resume}</p>
          </Link>
          <div className="montant-decision">{formatMontant(a.montant)} {a.unite_montant}
            <small>{a.statut === "a_valider" ? a.echeance && "Échéance "+jour(a.echeance) : libelleStatut(a.statut)}</small></div>
          <div className="outils-decision">
            <Relecture id={a.id} confirmer={confirmer}/>
            <Button variant="ghost" onClick={() => changer({ vue: "suivi", statut: "", q: a.client_nom, module: "" })}>Suivi →</Button>
          </div>
        </article>)}
      {total > 20 && <footer>
        <Button variant="soft" disabled={page <= 1} onClick={() => changer({ page: String(page - 1) })}>Précédent</Button>
        {page} / {Math.ceil(total / 20)}
        <Button variant="soft" disabled={page * 20 >= total} onClick={() => changer({ page: String(page + 1) })}>Suivant</Button>
      </footer>}
    </main>
  </div></MotionConfig>;
}
