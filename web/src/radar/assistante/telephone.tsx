/**
 * Le téléphone du technicien : le lien à ouvrir sur un vrai téléphone, et le secours dans la page
 * (un Drawer FabricKit avec l'appli terrain en iframe, au format téléphone). Le geste fait dans l'iframe est un vrai geste.
 */
import { useEffect, useState } from "react";
import { Button } from "../../components/fabricui/button";
import { Badge } from "../../components/fabricui/badge";
import { Icone } from "../../design/icones";

export function CarteTelephone({
  prenom,
  lien,
  attente,
  ouvrir,
  cible,
}: {
  prenom: string;
  lien: string;
  attente: boolean;
  ouvrir: () => void;
  cible: Record<string, string | undefined>;
}) {
  const [copie, setCopie] = useState<"" | "ok" | "echec">("");
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(lien);
      setCopie("ok");
    } catch {
      setCopie("echec");
    }
  };
  return (
    <div className="da-carte da-telephone">
      <div className="da-carte__tete">
        <span className="da-carte__type">
          <Icone nom="appareil" taille={15} /> Sur le téléphone de {prenom}
        </span>
        {attente && (
          <Badge busy size="sm">
            En attente du terrain
          </Badge>
        )}
      </div>
      <div className="da-telephone__lien">
        <code title={lien}>{lien.replace(/^https?:\/\//, "")}</code>
        <Button variant="soft" size="sm" onClick={copier} data-tip="Copier le lien" aria-label="Copier le lien">
          {copie === "ok" ? "Lien copié" : copie === "echec" ? "Copie refusée" : "Copier"}
        </Button>
      </div>
      <div className="da-carte__pied">
        <Button variant="ghost" onClick={ouvrir} {...cible}>
          Ouvrir ici en vue mobile
        </Button>
      </div>
    </div>
  );
}

/** L'heure réelle, pour la barre d'état de l'iPhone. */
function useHeure() {
  const [h, setH] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setH(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return h.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Le téléphone du technicien, rendu en iPhone 3D au-dessus de la conversation. L'écran est la vraie appli terrain
 * (iframe) : le geste fait dedans est un vrai geste. L'appli reste montée une fois ouverte (elle garde son état).
 */
export function TiroirTelephone({ ouvert, changer, lien, prenom }: { ouvert: boolean; changer: (o: boolean) => void; lien: string; prenom: string }) {
  const [charge, setCharge] = useState(false);
  const heure = useHeure();
  // L'échelle de l'iPhone (écran de référence 393 × 852) pour tenir dans la hauteur de la fenêtre.
  const [k, setK] = useState(1);
  useEffect(() => {
    const calcul = () => setK(Math.min(780, window.innerHeight - (window.innerWidth < 760 ? 80 : 96)) / 852);
    calcul();
    window.addEventListener("resize", calcul);
    return () => window.removeEventListener("resize", calcul);
  }, []);
  useEffect(() => {
    if (ouvert) setCharge(true);
  }, [ouvert]);
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => e.key === "Escape" && changer(false);
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert, changer]);
  return (
    <div className="da-iphone-calque" data-ouvert={ouvert ? "" : undefined} aria-hidden={!ouvert} style={{ ["--k" as string]: k }}>
      <button type="button" className="da-iphone-fond" aria-label="Fermer le téléphone" tabIndex={ouvert ? 0 : -1} onClick={() => changer(false)} />
      <div className="da-iphone-scene">
        <div className="da-iphone" role="dialog" aria-label={`Téléphone de ${prenom}`}>
          <span className="da-iphone__bouton da-iphone__bouton--action" aria-hidden />
          <span className="da-iphone__bouton da-iphone__bouton--plus" aria-hidden />
          <span className="da-iphone__bouton da-iphone__bouton--moins" aria-hidden />
          <span className="da-iphone__bouton da-iphone__bouton--veille" aria-hidden />
          <div className="da-iphone__ecran">
            <div className="da-iphone__etat" aria-hidden>
              <span>{heure}</span>
              <span className="da-iphone__icones">
                <i className="da-iphone__reseau" />
                <i className="da-iphone__batterie" />
              </span>
            </div>
            <span className="da-iphone__ile" aria-hidden />
            <div className="da-iphone__vue">
              {charge ? <iframe src={lien} title={`Appli terrain de ${prenom}`} allow="microphone; camera" tabIndex={ouvert ? 0 : -1} /> : null}
            </div>
            <span className="da-iphone__reflet" aria-hidden />
            <span className="da-iphone__barre" aria-hidden />
          </div>
        </div>
        <button type="button" className="da-iphone-fermer" tabIndex={ouvert ? 0 : -1} onClick={() => changer(false)}>
          Fermer
        </button>
      </div>
    </div>
  );
}
