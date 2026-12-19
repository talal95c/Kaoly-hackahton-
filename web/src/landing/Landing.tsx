import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/fabricui/button";
import { Gradient, GRADIENT_COLORS } from "@/components/fabricui/gradient";
import { Skeleton } from "@/components/fabricui/skeleton";

type Indicateur = { cle: string; libelle: string; valeur: number; unite: "eur" | "nombre" | "pourcent" | "jours" };
type Module = {
  manifeste: { nom: string; promesse: string };
  indicateurs: Indicateur[];
  montant_detecte: number;
};

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const pct = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

function formater(i: Indicateur): string {
  switch (i.unite) {
    case "eur": return eur.format(i.valeur);
    case "pourcent": return pct.format(i.valeur > 1 ? i.valeur / 100 : i.valeur);
    case "jours": return `${nombre.format(i.valeur)} ${Math.abs(i.valeur) > 1 ? "jours" : "jour"}`;
    default: return nombre.format(i.valeur);
  }
}

const ETAPES = [
  ["Radar lit vos exports tels quels", "Factures, devis, contrats, plannings : aucun nettoyage, aucune saisie préalable."],
  ["Le code calcule chaque euro avec sa preuve", "Chaque montant renvoie aux lignes d'origine qui le justifient."],
  ["L'IA rédige, un contrôleur vérifie", "Relances, devis et courriers sont préparés, puis relus par un second contrôle."],
  ["Vous validez en un clic", "Rien ne part sans vous."],
];

function Carte({ m }: { m?: Module }) {
  return (
    <article className="l-carte">
      {m ? <h3>{m.manifeste.nom}</h3> : <Skeleton width="50%" />}
      {m ? <p className="l-promesse">{m.manifeste.promesse}</p> : <><Skeleton width="100%" /><Skeleton width="80%" /></>}
      <p className="l-montant">{m ? eur.format(m.montant_detecte) : <Skeleton width={120} height={28} shape="block" />}</p>
      <span className="l-etiquette">détectés</span>
      <dl className="l-indic">
        {(m ? m.indicateurs.slice(0, 2) : [undefined, undefined]).map((i, k) => (
          <div key={i?.cle ?? k}>
            <dt>{i ? i.libelle : <Skeleton width="70%" />}</dt>
            <dd>{i ? formater(i) : <Skeleton width={60} />}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

const aller = (url: string) => () => window.location.assign(url);

export default function Landing() {
  const modules = useQuery({
    queryKey: ["landing", "modules"],
    queryFn: async () => {
      const r = await fetch("/api/modules");
      if (!r.ok) throw new Error("indisponible");
      return (await r.json()) as Module[];
    },
  });

  return (
    <>
      <Gradient variant="silk" colors={GRADIENT_COLORS.blue} dither={0} speed={0.8} className="l-ecran">
        <header className="l-nav"><span>Radar</span><a href="/architecture">Architecture</a></header>
        <main className="l-centre">
          <h1>L'argent que Brévane a déjà gagné, enfin encaissé.</h1>
          <p className="l-phrase">Radar lit les exports de l'entreprise, repère les euros oubliés (devis non relancés, factures en retard, contrats non renouvelés) et prépare chaque action, preuve à l'appui.</p>
          <div className="l-boutons">
            <Button variant="primary" size="lg" className="l-bouton" onClick={aller("/aujourdhui")}>Ouvrir Radar</Button>
            <Button variant="ghost" size="lg" className="l-bouton" onClick={aller("/terrain")}>Version technicien</Button>
          </div>
        </main>
      </Gradient>

      <section className="l-section">
        <h2>Ce que Radar trouve</h2>
        <div className="l-grille">
          {modules.data ? modules.data.map((m) => <Carte key={m.manifeste.nom} m={m} />) : [0, 1, 2].map((k) => <Carte key={k} />)}
        </div>
        {modules.isError && <p className="l-erreur">Les modules ne répondent pas pour le moment.</p>}
      </section>

      <section className="l-section">
        <h2>Comment ça marche</h2>
        <ol className="l-etapes">
          {ETAPES.map(([t, d]) => (
            <li key={t}><h3>{t}</h3><p>{d}</p></li>
          ))}
        </ol>
      </section>

      <section className="l-section l-terrain">
        <h2>Sur le terrain</h2>
        <p>Le technicien voit ses visites du jour, photographie la plaque signalétique, dicte son compte rendu, et la facture arrive au bureau.</p>
        <Button variant="primary" size="lg" className="l-bouton" onClick={aller("/terrain")}>Ouvrir la version technicien</Button>
      </section>

      <footer className="l-pied">
        <span>Radar · Brévane Froid & Cuisine</span>
        <nav>
          <a href="/architecture">Architecture</a>
          <a href="https://github.com/talal95c/Kaoly-hackahton-" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </footer>
    </>
  );
}
