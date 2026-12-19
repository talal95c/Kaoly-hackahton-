import EspaceAssistante from "./assistante/EspaceAssistante";
import EspacePresidente from "./presidente/EspacePresidente";
import { Relecture } from "./Relecture";
import { Folder } from "../components/fabricui/folder";
import { Navigate } from "react-router-dom";
import { Profils, profil, adv, direction, terrain, accueilTerrain, fileProfil } from "./Profils";
import { Textarea } from "../components/fabricui/textarea";
import { formatDate, formatMontant, formatMontantCourt } from "../format";
import { Button } from "../components/fabricui/button";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { requete } from "../api/client";
import type { ActionResume } from "../api/modeles";
import { Icone, type NomIcone } from "../design/icones";
import { lireDocumentsRecents, type DocumentRecent } from "./documents";
import { VoiceBeam, useMicrophone } from "voice-glow";
import "./espace.css";

function cheminDocument(id: string) {
  return `/actions/${encodeURIComponent(id)}#document`;
}

function LigneDocument({ document }: { document: DocumentRecent }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <li>
      <Link
        to={cheminDocument(document.id)}
        className="radar-espace__document"
        onMouseEnter={() => setOuvert(true)}
        onMouseLeave={() => setOuvert(false)}
        onFocus={() => setOuvert(true)}
        onBlur={() => setOuvert(false)}
      >
        <span className="radar-espace__papier" inert>
          <Folder open={ouvert} />
        </span>
        <span className="radar-espace__document-texte">
          <strong>{document.titre}</strong>
          <span>{document.client}</span>
        </span>
      </Link>
    </li>
  );
}

export type Personne = { id: string; nom: string; poste: string };
export type Dossier = Pick<ActionResume, "id" | "titre" | "client_nom" | "montant" | "unite_montant" | "resume" | "module">;
export type Sujet = { module: string; titre: string; conseil: string; dossiers: Dossier[]; total: number; montant: number };
export type Espace = { profil: Personne; equipe: Personne[]; date: string; insights: Sujet[] };
export type Reponse = { texte: string; ia: boolean; brouillon: boolean; destinataire?: string; dossiers: Dossier[]; module?: string; site: string | null };
type Echange = { question: string; reponse: Reponse };
const icones: Record<string, NomIcone> = { m7: "horloge", m1: "document", m3: "euro", m5: "relancer" };

function fait(s: Sujet) {
  const d = s.dossiers[0];
  const jours = (d.titre + " " + d.resume).match(/depuis (\d+) jours?/i)?.[1];
  if (jours && s.module === "m7") return [jours + " j", "de retard"];
  if (jours && s.module === "m1") return [jours + " j", "sans réponse"];
  return [formatMontantCourt(d.montant), s.titre.toLowerCase()];
}

export function Insights({ espace, discuter }: { espace: Espace; discuter: (s: Sujet) => void }) {
  const [message, confirmer] = useState("");
  const [actif, ouvrir] = useState("");
  const [survol, montrer] = useState("");
  const sujets = espace.insights.filter(s => s.dossiers.length);
  const sujet = sujets.find(s => s.module === (actif || survol));
  const dossier = sujet?.dossiers[0];
  if (!sujets.length) return <p>Aucune priorité à valider dans cette sélection.</p>;
  return <section className="priorites" onMouseLeave={()=>montrer("")}>
    <div className="titre-priorites"><h2>{adv ? "Devis et facturation · Paris" : direction ? "Indicateurs · Paris et Lyon" : "Priorités commerciales · Paris et Lyon"}</h2><span>{formatDate(espace.date)}</span></div>
    <div className="radar-espace__cartes">
      {sujets.map(s => {
        const [valeur, motif] = direction
          ? [formatMontantCourt(s.montant), s.total + " " + ({m1:"devis à traiter",m3:"interventions à facturer",m5:"contrats à examiner",m7:"dossiers de recouvrement"}[s.module] ?? s.titre)]
          : fait(s);
        return <button key={s.module} className="radar-espace__carte" aria-expanded={sujet===s} aria-label={s.titre+" · "+valeur+" "+motif}
          aria-controls="detail-priorite" onPointerEnter={e=>{if(e.pointerType==="mouse") montrer(s.module);}}
          onClick={()=>{montrer(""); ouvrir(actif===s.module ? "" : s.module);}}>
          <span><Icone nom={icones[s.module]} taille={17}/><Icone nom={actif===s.module ? "moins" : "plus"} taille={14}/></span>
          <strong>{valeur}</strong>{motif}
        </button>;
      })}
    </div>
    {message && <p role="status">{message}</p>}
    <div id="detail-priorite" className="detail-priorite" data-ouvert={!!sujet}>
      <div>{sujet && dossier && <article>
        <h3>{dossier.titre}</h3>
        <p>{formatMontant(dossier.montant)} {dossier.unite_montant} · {dossier.resume}</p>
        <p>{sujet.conseil}</p>
        <small>Ensemble de la catégorie · {sujet.total} dossiers · {formatMontant(sujet.montant)} {dossier.unite_montant}</small>
        <div className="liens-priorite">
          <Button onClick={()=>{ouvrir(""); montrer(""); discuter(sujet);}}>Demander à Radar <Icone nom="fleche" taille={15}/></Button>
          {adv ? <Relecture key={dossier.id} id={dossier.id} confirmer={texte=>{
            confirmer(texte); ouvrir(""); montrer("");
          }}/> : <Link to={cheminDocument(dossier.id)}>Voir le document</Link>}
          <Link to={`/radar/actions?${adv ? "site=paris&" : ""}module=${sujet.module}&statut=a_valider`}>Voir les {sujet.total} dossiers</Link>
        </div>
      </article>}</div>
    </div>
  </section>;
}

export function Brouillon({ reponse, equipe }: { reponse: Reponse; equipe: Personne[] }) {
  const [texte, modifier] = useState(reponse.texte);
  const [destinataire, choisir] = useState(reponse.destinataire ?? "");
  const depot = useMutation({mutationFn: () => requete<{id:number}>("/espace/messages", {
    method:"POST", body:JSON.stringify({texte, destinataire, profil:profil.id}),
  })});
  const verrou = depot.isPending || depot.isSuccess;
  return <div className="message-interne">
    <select aria-label="Destinataire" value={destinataire} disabled={verrou} onChange={e=>choisir(e.target.value)}>
      <option value="">Choisir un collègue</option>
      {equipe.map(p=><option key={p.id} value={p.id}>{p.nom} · {p.poste}</option>)}
    </select>
    <Textarea aria-label="Message à relire" rows={6} resizable={false} disabled={verrou} value={texte} maxLength={4000} onChange={e=>modifier(e.target.value)}/>
    {depot.isSuccess ? <p>Message enregistré dans le journal de démonstration. Aucun envoi externe.</p> :
      <Button disabled={!destinataire || !texte.trim() || verrou} onClick={()=>depot.mutate()}>Déposer en démo · sans envoi réel</Button>}
    {depot.isError && <p role="alert">Dépôt impossible. Réessayez.</p>}
  </div>;
}

export function ChatRadar({ sujet, equipe, fermer }: { sujet?: Sujet; equipe: Personne[]; fermer: () => void }) {
  const mic = useMicrophone();
  const listening = mic.state === "live";
  const waiting = mic.state === "requesting";
  const micLabel = listening ? "Couper le micro" : "Activer la visualisation du volume";
  const wanted = useRef(false);
  const stop = mic.stop;
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        wanted.current = false;
        stop();
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      wanted.current = false;
      document.removeEventListener("visibilitychange", hide);
    };
  }, [stop]);

  async function toggleMic() {
    if (listening) return stop();
    wanted.current = true;
    const stream = await mic.start();
    // Permission may arrive after navigation or submission.
    if (stream && !wanted.current) stop();
  }

  const [question, saisir] = useState("");
  const [fil, ajouter] = useState<Echange[]>([]);
  const champ = useRef<HTMLTextAreaElement>(null);
  const dossier = sujet?.dossiers[0];
  const dernier = fil.at(-1)?.reponse;
  const demande = useMutation({
    mutationFn: (texte: string) => requete<Reponse>("/espace/conversation", {
      method: "POST",
      body: JSON.stringify({
        profil: profil.id, question: texte, module: sujet?.module, dossier: dossier?.id,
        historique: fil.slice(-4).flatMap(t => [{role:"user",texte:t.question},{role:"assistant",texte:t.reponse.texte}]),
      }),
    }),
    onSuccess: (reponse, texte) => ajouter(avant=>[...avant,{question:texte,reponse}]),
    onError: (_,texte)=>saisir(texte),
  });
  const conversation = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (sujet) champ.current?.focus();
  },[sujet]);
  useEffect(()=>{
    const zone = conversation.current;
    if (zone) zone.scrollTop = zone.scrollHeight;
  },[fil,demande.isPending]);
  function envoyer(texte:string) {
    if (!texte.trim() || demande.isPending) return;
    wanted.current = false;
    stop();
    demande.mutate(texte.trim());
    saisir("");
  }
  const soumettre = (event:FormEvent<HTMLFormElement>) => {event.preventDefault(); envoyer(question);};
  return <section className="radar-espace__chat" aria-label="Conversation avec Radar">
    {(dossier || fil.length>0 || demande.isPending) && <div className="discussion">
      <div className="entete-discussion"><strong>{dossier?.client_nom ?? "Conversation Radar"}</strong>
        <Button variant="ghost" aria-label="Nouvelle conversation" onClick={fermer}><Icone nom="fermer" taille={16}/></Button>
      </div>
      <div className="fil-radar" ref={conversation} aria-live="polite">
        {dossier && <p>{dossier.titre} · {formatMontant(dossier.montant)} {dossier.unite_montant}<br/>{dossier.resume} <Link to={cheminDocument(dossier.id)}>Document</Link></p>}
        {fil.map(({question:q,reponse:r},i)=><article key={i}>
          <p className="question-radar">{q}</p>
          <small>{r.ia ? "Radar · IA" : "Données internes · IA indisponible"} · {r.site==="lyon"?"Lyon":r.site==="paris"?"Paris":"Paris et Lyon"}</small>
          {r.brouillon ? <Brouillon reponse={r} equipe={equipe}/> : <p>{r.texte}</p>}
          <div className="sources-radar">{r.dossiers.map((d,i)=><Link key={d.id} to={cheminDocument(d.id)}>{i+1}. {d.client_nom}</Link>)}</div>
        </article>)}
        {demande.isPending && <p>{demande.variables}<br/>Consultation des dossiers…</p>}
      </div>
    </div>}
    {demande.isError && <p role="alert">{demande.error.message}</p>}
    <VoiceBeam stream={mic.stream} borderRadius={24} style={{width:"100%"}}>
      <form className="radar-espace__composer" onSubmit={soumettre}>
        <Textarea ref={champ} rows={2} resizable={false} aria-label="Demander à Radar" value={question} maxLength={600}
          placeholder={dossier ? "Que voulez-vous savoir sur ce dossier ?" : "Posez une question sur vos dossiers…"}
          onChange={e=>saisir(e.target.value)}
          onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();envoyer(question);}}}/>
        <div className="commandes-radar">
          <span><Icone nom="radar" taille={20}/> Radar</span>
          <Button variant="ghost" type="button" aria-label={micLabel} title={micLabel} aria-pressed={listening} disabled={waiting} onClick={toggleMic}>
            <Icone nom={listening?"stop":"micro"} taille={18}/>
          </Button>
          <Button type="submit" disabled={!question.trim()||demande.isPending} aria-label="Envoyer"><Icone nom="fleche" taille={19}/></Button>
        </div>
      </form>
    </VoiceBeam>
    <div role="status">{waiting && "Autorisation du micro en attente…"}{listening && "Micro actif · Volume uniquement, sans transcription."}
      {["denied","unsupported","error"].includes(mic.state) && "Micro indisponible. Vérifiez les autorisations du navigateur."}</div>
    <div className="suggestions-radar">
      {(dossier || dernier ? ["Comparer les trois dossiers","Total de la catégorie ?","Préparer un message à l’équipe"] :
        adv ? ["Lister les devis à traiter","Quelles interventions facturer ?"] :
        direction ? ["Quel est le total des impayés ?","Combien de devis à traiter ?","Quelles interventions facturer à Lyon ?"] :
        ["Lister les devis à traiter","Quels contrats renouveler ?","Quels sont les impayés à Lyon ?"]).map(q=>
          <Button key={q} variant="ghost" disabled={demande.isPending} onClick={()=>envoyer(q)}>{q}</Button>)}
    </div>
  </section>;
}

export default function EspaceRadar() {
  return terrain ? <Navigate replace to={accueilTerrain}/> : adv ? <EspaceAssistante/> : direction ? <EspacePresidente/> : <Bureau/>;
}

export function Bureau() {
  const espace = useQuery({queryKey:["espace",profil.id],queryFn:()=>requete<Espace>("/espace?profil="+profil.id)});
  const [discussion, changer] = useState<{sujet?:Sujet; cle:number}>({cle:0});
  const [recents] = useState(lireDocumentsRecents);
  useEffect(()=>{document.title="Mon espace · Radar"; window.scrollTo(0,0);},[]);
  const data = espace.data;
  return <div className="radar-espace" data-theme="dark" lang="fr">
    <header className="barre-radar">
      <nav className="radar-espace__nav" aria-label="Radar">
        <a href="/landing.html" aria-label="Accueil"><Icone nom="accueil" taille={16}/></a>
        <Link to={fileProfil}><Icone nom="file" taille={16}/> {direction ? "Détail des indicateurs" : "Activité"}</Link>
      </nav>
      <Profils/>
    </header>
    <main className="radar-espace__contenu">
      {espace.isPending && <p>Lecture des dossiers…</p>}
      {espace.isError && <Button onClick={()=>void espace.refetch()}>Réessayer de charger les dossiers</Button>}
      {data && <>
        <h1>Bonjour {data.profil.nom.split(" ")[0]}</h1>
        <Insights espace={data} discuter={sujet=>changer({sujet,cle:discussion.cle+1})}/>
        <ChatRadar key={discussion.cle} sujet={discussion.sujet} equipe={data.equipe} fermer={()=>changer({cle:discussion.cle+1})}/>
        <section className="radar-espace__recents">
          <h2 className="radar-espace__section-titre">{recents.length ? "Documents récents" : "Dossiers à examiner"}</h2>
          <ul>{(recents.length ? recents : data.insights.flatMap(s=>s.dossiers.slice(0,1)).map(d=>({id:d.id,titre:d.titre,client:d.client_nom})))
            .slice(0,3).map(d=><LigneDocument document={d} key={d.id}/>)}</ul>
        </section>
      </>}
    </main>
  </div>;
}
