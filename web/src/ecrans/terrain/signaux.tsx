import type { Signal } from "../../api/modeles";
import { classes } from "../../design";

const TYPES: Record<string, string> = {
  r404a: "Fluide R404A",
  garantie: "Garantie",
  etancheite: "Contrôle d'étanchéité",
  contrat: "Contrat",
  impaye: "Impayé",
  piece: "Pièce",
  historique: "Historique",
};
const TONS: Record<string, string> = { alerte: "Attention", opportunite: "À proposer", info: "Bon à savoir" };

export function ListeSignaux({ signaux }: { signaux: Signal[] }) {
  return (
    <ul className="signaux">
      {signaux.map((s, i) => (
        <li key={`${s.type}-${i}`} className={classes("signal", `signal--${s.ton}`)}>
          <span className="signal__surtitre">
            {TONS[s.ton] ?? "Info"} · {TYPES[s.type] ?? "Radar"}
          </span>
          <strong className="signal__titre">{s.titre}</strong>
          <span className="signal__detail">{s.detail}</span>
        </li>
      ))}
    </ul>
  );
}
