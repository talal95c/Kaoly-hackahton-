import type { Signal } from "../../api/modeles";
import { classes } from "../../design";

const TYPES: Record<string, string> = {
  r404a: "R404A refrigerant",
  garantie: "Warranty",
  etancheite: "Leak check",
  contrat: "Contract",
  impaye: "Unpaid",
  piece: "Part",
  historique: "History",
};
const TONS: Record<string, string> = { alerte: "Warning", opportunite: "To offer", info: "Good to know" };

export function ListeSignaux({ signaux }: { signaux: Signal[] }) {
  return (
    <ul className="signaux">
      {signaux.map((s, i) => (
        <li key={`${s.type}-${i}`} className={classes("signal", `signal--${s.ton}`)}>
          <span className="signal__surtitre">
            {TONS[s.ton] ?? "Info"} · {TYPES[s.type] ?? "Dara"}
          </span>
          <strong className="signal__titre">{s.titre}</strong>
          <span className="signal__detail">{s.detail}</span>
        </li>
      ))}
    </ul>
  );
}
