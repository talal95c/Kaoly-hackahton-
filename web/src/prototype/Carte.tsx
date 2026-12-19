/**
 * PROTOTYPE · carte 2D en dur.
 * Les points du fond sont tirés au hasard (graine fixe) pour figurer le parc : ils ne sont pas géocodés.
 * Seuls les quatre clients nommés de la démo sont placés à la main, à peu près à leur adresse.
 */
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Badge } from "@/components/fabricui/badge";
import { Segmented } from "@/components/fabricui/tabs";
import type { Ecran, Module } from "./donnees";

type Point = { x: number; y: number; module: Module | null };

function graine(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nuage(cx: number, cy: number, sx: number, sy: number, combien: number, alea: () => number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < combien; i++) {
    const r = Math.sqrt(-2 * Math.log(alea() || 0.001));
    const a = 2 * Math.PI * alea();
    const t = alea();
    points.push({ x: cx + r * Math.cos(a) * sx, y: cy + r * Math.sin(a) * sy, module: t < 0.07 ? "m3" : t < 0.17 ? "m2" : t < 0.27 ? "m7" : null });
  }
  return points;
}

type Epingle = { id: string; nom: string; lieu: string; x: number; y: number; module: Module; montant: string; texte: string; ecran: Ecran; bouton: string };

const EPINGLES: Epingle[] = [
  { id: "opale", nom: "Hôtel Le Opale Centre 62", lieu: "Pantin", x: 330, y: 238, module: "m2", montant: "7 666 €", texte: "Chambre froide au R404A de 2010, 6 interventions depuis juillet 2025. Visite jeudi.", ecran: "client", bouton: "Ouvrir la fiche client" },
  { id: "dore", nom: "Boulangerie Doré Centre 88", lieu: "Paris", x: 262, y: 300, module: "m7", montant: "1 413 € TTC", texte: "Facturée alors que son contrat Premium couvre tout. Un avoir est prêt.", ecran: "relance", bouton: "Voir le litige" },
  { id: "campus", nom: "Resto'Campus", lieu: "16 restaurants", x: 300, y: 330, module: "m7", montant: "7 370 € TTC", texte: "19 factures échues depuis août, jamais relancées.", ecran: "relance", bouton: "Voir la relance" },
  { id: "basilic", nom: "Le Bistrot Basilic Bis 74", lieu: "Lyon 1er", x: 772, y: 262, module: "m3", montant: "1 105 €", texte: "Compresseur remplacé le 26 novembre, jamais facturé.", ecran: "basilic", bouton: "Ouvrir le bon" },
];

const COULEUR: Record<Module, string> = { m3: "#7db9ff", m2: "#ff9b7a", m7: "#b9a2ff" };

export function Carte({ aller }: { aller: (e: Ecran) => void }) {
  const [filtre, setFiltre] = useState<string>("tous");
  const [choisi, setChoisi] = useState<string>("opale");
  const points = useMemo(() => {
    const alea = graine(42);
    return [...nuage(290, 285, 95, 72, 520, alea), ...nuage(772, 275, 46, 52, 150, alea)];
  }, []);
  const e = EPINGLES.find((p) => p.id === choisi);
  const allume = (m: Module | null) => m !== null && (filtre === "tous" || filtre === m);

  return (
    <div className="p-carte-zone">
      <div className="p-barre">
        <Segmented
          value={filtre}
          onValueChange={setFiltre}
          options={[
            { value: "tous", label: "Tout" },
            { value: "m3", label: "À facturer" },
            { value: "m2", label: "R404A" },
            { value: "m7", label: "Impayés" },
          ]}
        />
        <span className="p-legende">
          <i style={{ background: COULEUR.m3 }} /> M3 <i style={{ background: COULEUR.m2 }} /> M2 <i style={{ background: COULEUR.m7 }} /> M7
        </span>
      </div>
      <div className="p-carte-grille">
        <svg viewBox="0 0 1000 560" className="p-svg" role="img" aria-label="Carte des clients de Paris et de Lyon">
          <defs>
            <radialGradient id="p-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2f74d6" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#2f74d6" stopOpacity="0" />
            </radialGradient>
            <pattern id="p-trame" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.8" fill="rgba(255,255,255,.08)" />
            </pattern>
          </defs>
          <rect width="1000" height="560" fill="url(#p-trame)" />
          <line x1="580" y1="40" x2="580" y2="520" stroke="rgba(255,255,255,.1)" strokeDasharray="3 6" />
          <circle cx="290" cy="285" r="230" fill="url(#p-halo)" />
          <circle cx="772" cy="275" r="150" fill="url(#p-halo)" />
          {/* Paris : la Seine et le périphérique */}
          <path d="M40 330 C 120 300, 180 360, 240 300 S 330 250, 360 300 S 450 360, 540 320" fill="none" stroke="rgba(125,185,255,.28)" strokeWidth="3" />
          <ellipse cx="290" cy="290" rx="70" ry="52" fill="none" stroke="rgba(255,255,255,.14)" />
          {/* Lyon : le Rhône et la Saône */}
          <path d="M760 60 C 740 150, 770 220, 760 300 S 780 420, 770 520" fill="none" stroke="rgba(125,185,255,.28)" strokeWidth="3" />
          <path d="M840 60 C 820 160, 800 230, 775 300" fill="none" stroke="rgba(125,185,255,.22)" strokeWidth="2.5" />
          {points.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={allume(p.module) ? 2.6 : 1.6} fill={allume(p.module) ? COULEUR[p.module as Module] : "rgba(255,255,255,.28)"} style={{ transition: "r .3s, fill .3s" }} />
          ))}
          <text x="60" y="70" className="p-svg__lieu">Île-de-France</text>
          <text x="60" y="92" className="p-svg__chiffre">Sellsy · Sage</text>
          <text x="640" y="70" className="p-svg__lieu">Lyon</text>
          <text x="640" y="92" className="p-svg__chiffre">EBP</text>
          {EPINGLES.map((p) => {
            const visible = filtre === "tous" || filtre === p.module;
            return (
              <g key={p.id} className={`p-epingle ${choisi === p.id ? "est-choisie" : ""}`} style={{ opacity: visible ? 1 : 0.2 }} onClick={() => setChoisi(p.id)} role="button" tabIndex={0} aria-label={p.nom} onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setChoisi(p.id)}>
                <circle cx={p.x} cy={p.y} r="16" fill={COULEUR[p.module]} opacity="0.18" className="p-epingle__onde" />
                <circle cx={p.x} cy={p.y} r="6" fill={COULEUR[p.module]} stroke="#000" strokeWidth="2" />
                <text x={p.x + 12} y={p.y - 10} className="p-svg__nom">
                  {p.nom}
                </text>
              </g>
            );
          })}
        </svg>
        <AnimatePresence mode="wait">
          {e && (
            <motion.aside key={e.id} className="p-carte p-fiche" initial={{ opacity: 0, x: 16, filter: "blur(6px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.3 }}>
              <span className="p-gris l-mono">{e.lieu}</span>
              <b className="p-fiche__nom">{e.nom}</b>
              <span className="p-grand">{e.montant}</span>
              <p className="p-gris">{e.texte}</p>
              <Badge variant="outline">{e.module.toUpperCase()}</Badge>
              <button type="button" className="fui-btn fui-btn--primary l-bouton" onClick={() => aller(e.ecran)}>
                {e.bouton} →
              </button>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
