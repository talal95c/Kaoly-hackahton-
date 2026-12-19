import type { Etape } from "./scenario";

/**
 * La seule trace visible du mode démo : une pastille discrète en bas de l'écran, qui dit le prochain geste.
 * Pas de flèche « Suivant » : c'est le geste réel, dans le produit, qui fait avancer.
 */
export function Pastille({ etape, index, total, quitter }: { etape: Etape; index: number; total: number; quitter: () => void }) {
  return (
    <div className="demo-pastille" data-theme="dark" role="status" aria-live="polite">
      <span className="demo-pastille__point" aria-hidden="true" />
      <span className="demo-pastille__mode">Démo</span>
      <span className="demo-pastille__progression" aria-label={`Étape ${index + 1} sur ${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} data-fait={i < index ? "" : undefined} data-courant={i === index ? "" : undefined} />
        ))}
      </span>
      <span className="demo-pastille__consigne">{etape.consigne}</span>
      <button type="button" className="demo-pastille__quitter" onClick={quitter}>
        Quitter
      </button>
    </div>
  );
}
