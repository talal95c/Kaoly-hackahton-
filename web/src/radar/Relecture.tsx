import { useState } from "react";
import { Link } from "react-router-dom";
import { useAction, useDecision } from "../api/hooks";
import { Button } from "../components/fabricui/button";

export function Relecture({ id, confirmer }: { id: string; confirmer: (message: string) => void }) {
  const [ouverte, ouvrir] = useState(false);
  return <>
    <Button aria-expanded={ouverte} onClick={()=>ouvrir(!ouverte)}>{ouverte ? "Fermer" : "Examiner"}</Button>
    {ouverte && <Document id={id} confirmer={confirmer}/>}
  </>;
}

function Document({ id, confirmer }: { id: string; confirmer: (message: string) => void }) {
  const detail = useAction(id);
  const decision = useDecision(id);
  const doc = detail.data?.document;
  function choisir(verbe: "valider" | "ignorer") {
    decision.mutate(verbe, {onSuccess:()=>confirmer(verbe === "valider"
      ? "Document déposé en démo. Aucun envoi externe." : "Action écartée. Vous pouvez la rétablir dans les actions ignorées.")});
  }
  return <div className="relecture">
    {detail.isPending && <p>Lecture du document…</p>}
    {detail.isError && <Button onClick={()=>detail.refetch()}>Réessayer</Button>}
    {doc && <><strong>{doc.objet}</strong><p>{doc.corps}</p></>}
    <Link to={"/actions/"+encodeURIComponent(id)}>Consulter les preuves et modifier le document →</Link>
    {detail.data?.statut === "a_valider" && <div>
      {doc && <Button disabled={decision.isPending} onClick={()=>choisir("valider")}>Valider et déposer en démo</Button>}
      <Button variant="soft" disabled={decision.isPending} onClick={()=>choisir("ignorer")}>Écarter</Button>
    </div>}
    {decision.isError && <p role="alert">{decision.error.message}</p>}
  </div>;
}
