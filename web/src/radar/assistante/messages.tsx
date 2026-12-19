/** Les briques du fil : Dara parle à gauche (son orbe), l'assistante à droite (une bulle). */
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Ripple, type RippleState } from "../../components/fabricui/ripple";
import { Accordion, AccordionItem } from "../../components/fabricui/accordion";

function useApparition() {
  const reduit = useReducedMotion();
  return reduit
    ? { initial: false as const }
    : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.32, ease: [0.23, 1, 0.32, 1] as const } };
}

export function MessageDara({ children, etat = "done", libelle }: { children: ReactNode; etat?: RippleState; libelle?: string }) {
  const apparition = useApparition();
  return (
    <motion.article className="da-msg" {...apparition}>
      <span className="da-msg__orbe">
        <Ripple size={20} state={etat} label={libelle ?? "Dara"} />
      </span>
      <div className="da-msg__corps">{children}</div>
    </motion.article>
  );
}

export function BulleUtilisatrice({ children }: { children: ReactNode }) {
  const apparition = useApparition();
  return (
    <motion.p className="da-bulle" {...apparition}>
      {children}
    </motion.p>
  );
}

/** « D'où ça vient », replié par défaut, en accordéon FabricKit. */
export function Provenance({ children, titre = "Where this comes from" }: { children: ReactNode; titre?: string }) {
  return (
    <Accordion defaultValue={-1} className="da-provenance">
      <AccordionItem title={titre}>{children}</AccordionItem>
    </Accordion>
  );
}
