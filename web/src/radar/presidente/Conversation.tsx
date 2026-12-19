/**
 * La conversation de la présidente : « Qu'est-ce qu'on a fait aujourd'hui ? » répond depuis le journal
 * (GET /api/demo/resume, rafraîchi par le flux) ; toute autre question part à /api/espace/conversation (ChatRadar).
 */
import { useEffect, useState } from "react";
import { Button } from "../../components/fabricui/button";
import { Skeleton } from "../../components/fabricui/skeleton";
import { useCibleDemo, useDemo } from "../../demo/FournisseurDemo";
import { euros, heure, millions, nombre, useResume } from "../../demo/api";
import { quitterDemo } from "../../demo/etat";
import { ChatRadar, type Personne } from "../EspaceRadar";
import { Icone } from "../../design/icones";
import { Citation } from "./Citation";

const QUESTION = "Qu'est-ce qu'on a fait aujourd'hui ?";
/** Les libellés du serveur peuvent encore porter l'ancien nom du produit. */
const dara = (s: string) => s.replace(/\bRadar\b/g, "Dara");

function ReponseResume() {
  const q = useResume();
  const { atteindre } = useDemo();
  const retour = useCibleDemo("retour-accueil");
  useEffect(() => {
    if (q.data) atteindre("resume");
  }, [q.data, atteindre]);

  if (q.isPending)
    return (
      <div className="pres-reponse" aria-busy="true">
        <Skeleton width="70%" />
        <Skeleton width="55%" />
        <Skeleton width="62%" />
      </div>
    );
  if (q.isError)
    return (
      <div className="pres-reponse" role="alert">
        <p>Je n'arrive pas à relire le journal : {q.error.message}</p>
        <Button variant="ghost" size="sm" onClick={() => void q.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  const { pendant_la_demo: frise, m3, marches } = q.data;
  return (
    <div className="pres-reponse">
      <span className="pres-reponse__qui">
        <Icone nom="radar" taille={15} /> Dara · depuis le journal
      </span>
      {frise.length === 0 ? (
        <p>Rien n'est encore passé dans le journal aujourd'hui : il se remplit au fil des gestes de l'équipe.</p>
      ) : (
        <>
          <p>Aujourd'hui, voici ce qui s'est passé, dans l'ordre :</p>
          <ol className="pres-frise">
            {frise.map((f, i) => (
              <li key={i} style={{ ["--i" as string]: i }}>
                <time dateTime={f.horodatage}>{heure(f.horodatage)}</time>
                <span>
                  {dara(f.libelle)}
                  <small>{f.acteur}</small>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      {m3.encore_facturables != null && (
        <>
          <p className="pres-reponse__plus">Et j'ai trouvé autre chose.</p>
          <p>
            {nombre(m3.encore_facturables)} interventions réalisées n'ont jamais été facturées. Elles restent facturables pour{" "}
            <strong>{euros(m3.montant_encore_facturable)}</strong>.
          </p>
          <Citation c={m3.citation} />
        </>
      )}
      {marches.marches.length > 0 && (
        <p>
          {marches.marches.map((m) => `${dara(m.libelle)} : ${millions(m.resultat_attendu)}`).join(" · ")}. Au total, <strong>{millions(marches.total)}</strong> de
          résultat attendu sur les marchés préparés.
        </p>
      )}
      <a
        href="/#offre"
        className="pres-retour"
        {...retour}
        onClick={(e) => {
          e.preventDefault();
          quitterDemo("/#offre");
        }}
      >
        Revenir à l'accueil <Icone nom="fleche" taille={15} />
      </a>
    </div>
  );
}

export function Conversation({ equipe }: { equipe: Personne[] }) {
  const [demande, setDemande] = useState(false);
  const [cle, setCle] = useState(0);
  const cible = useCibleDemo("question-resume");
  return (
    <section className="pres-conversation" aria-label="Demander à Dara">
      {demande && (
        <div className="pres-echange" aria-live="polite">
          <p className="pres-bulle">{QUESTION}</p>
          <ReponseResume />
        </div>
      )}
      {!demande && (
        <div className="pres-suggestion">
          <Button variant="soft" {...cible} onClick={() => setDemande(true)}>
            {QUESTION}
          </Button>
        </div>
      )}
      <ChatRadar key={cle} equipe={equipe} fermer={() => setCle((c) => c + 1)} />
    </section>
  );
}
