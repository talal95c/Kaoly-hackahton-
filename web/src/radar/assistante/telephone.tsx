/**
 * Le téléphone du technicien : le lien à ouvrir sur un vrai téléphone, et le secours dans la page
 * (un Drawer FabricKit avec l'appli terrain en iframe, au format téléphone). Le geste fait dans l'iframe est un vrai geste.
 */
import { useEffect, useRef, useState } from "react";
import { Drawer } from "../../components/fabricui/drawer";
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

export function TiroirTelephone({ ouvert, changer, lien, prenom }: { ouvert: boolean; changer: (o: boolean) => void; lien: string; prenom: string }) {
  const zone = useRef<HTMLDivElement>(null);
  // L'iframe n'est chargé qu'à la première ouverture, puis gardé (l'appli reste dans son état).
  const [charge, setCharge] = useState(false);
  useEffect(() => {
    if (ouvert) setCharge(true);
  }, [ouvert]);
  useEffect(() => {
    zone.current?.querySelector(".drawer__handle")?.setAttribute("aria-label", "Fermer");
  }, []);
  return (
    <div className="da-calque da-calque--tiroir" ref={zone} data-ouvert={ouvert ? "" : undefined}>
      <Drawer label={`Téléphone de ${prenom}`} open={ouvert} onOpenChange={changer} width={430} className="da-tiroir">
        <div className="da-tiroir__cadre">
          {charge ? (
            <iframe className="da-tiroir__ecran" src={lien} title={`Appli terrain de ${prenom}`} allow="microphone; camera" />
          ) : (
            <div className="da-tiroir__ecran" />
          )}
        </div>
      </Drawer>
    </div>
  );
}
