import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/fabricui/button";
import { Gradient, GRADIENT_COLORS } from "@/components/fabricui/gradient";

type Marches = { total: number };

const millions = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function Landing() {
  const marches = useQuery({
    queryKey: ["demo", "marches"],
    queryFn: async () => {
      const r = await fetch("/api/demo/marches");
      if (!r.ok) throw new Error("indisponible");
      return (await r.json()) as Marches;
    },
  });
  const chiffre = marches.data ? `${millions.format(marches.data.total / 1_000_000)} M€` : "…";

  return (
    <Gradient variant="silk" colors={GRADIENT_COLORS.blue} dither={0} speed={0.8} className="l-ecran">
      <main className="l-centre">
        <h1>Radar</h1>
        <p className="l-phrase">Radar a lu toute l'entreprise. Il prépare la journée de chacun et remarque ce que personne n'avait vu.</p>
        <p className="l-chiffre">{chiffre}</p>
        <p className="l-legende">de résultat attendu sur deux marchés : les devis qui partent à temps et le remplacement du parc R404A</p>
        <Button variant="primary" size="lg" className="l-entrer" onClick={() => window.location.assign("/demo/2")}>
          Entrer
        </Button>
      </main>
    </Gradient>
  );
}
