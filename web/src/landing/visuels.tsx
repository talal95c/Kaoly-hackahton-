/** Hand-drawn visuals for the landing page: canvas and SVG only, no image files. */
import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";
import { TraitQuiSeDessine } from "./mouvement";

const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Twinkling pixel field behind the hero (and the final call to action). */
export function ChampDePoints({ masque = "hero" }: { masque?: "hero" | "colonne" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pas = 7;
    let largeur = 0;
    let hauteur = 0;
    let points: { x: number; y: number; base: number; phase: number; vitesse: number }[] = [];
    let raf = 0;

    const poids = (x: number, y: number) => {
      if (masque === "colonne") {
        const dx = Math.abs(x - largeur / 2) / (largeur * 0.06);
        const dy = 1 - y / hauteur;
        return Math.max(0, 1 - dx * dx) * Math.max(0, 1 - dy * 1.25);
      }
      const dx = (x - largeur / 2) / (largeur * 0.34);
      const dy = (y - hauteur * 0.5) / (hauteur * 0.42);
      const centre = Math.sqrt(dx * dx + dy * dy);
      return Math.min(1, Math.max(0, centre - 0.55)) * 1.1;
    };

    const dimensionner = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      largeur = r.width;
      hauteur = r.height;
      canvas.width = Math.round(largeur * dpr);
      canvas.height = Math.round(hauteur * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points = [];
      for (let y = pas / 2; y < hauteur; y += pas) {
        for (let x = pas / 2; x < largeur; x += pas) {
          const p = poids(x, y);
          if (Math.random() < p * 0.5) {
            points.push({ x, y, base: 0.15 + Math.random() * 0.85 * p, phase: Math.random() * Math.PI * 2, vitesse: 0.4 + Math.random() * 1.6 });
          }
        }
      }
    };

    const dessiner = (t: number) => {
      ctx.clearRect(0, 0, largeur, hauteur);
      for (const p of points) {
        const a = p.base * (0.55 + 0.45 * Math.sin(p.phase + (t / 1000) * p.vitesse));
        ctx.fillStyle = `rgba(250,250,250,${a.toFixed(3)})`;
        ctx.fillRect(p.x, p.y, 2, 2);
      }
    };

    dimensionner();
    if (mouvementReduit()) {
      dessiner(0);
    } else {
      const boucle = (t: number) => {
        dessiner(t);
        raf = requestAnimationFrame(boucle);
      };
      raf = requestAnimationFrame(boucle);
    }
    const obs = new ResizeObserver(() => {
      dimensionner();
      if (mouvementReduit()) dessiner(0);
    });
    obs.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, [masque]);
  return <canvas ref={ref} className={`l-points l-points--${masque}`} aria-hidden="true" />;
}

/** Radar sweep: concentric rings and a rotating beam. */
export function Balayage({ blips }: { blips: number }) {
  const positions = Array.from({ length: Math.min(blips, 9) }, (_, i) => {
    const angle = (i * 137.5 * Math.PI) / 180;
    const rayon = 22 + ((i * 29) % 70);
    return { x: 100 + Math.cos(angle) * rayon, y: 100 + Math.sin(angle) * rayon, d: (i * 0.37) % 4 };
  });
  return (
    <svg viewBox="0 0 200 200" className="l-balayage" aria-hidden="true">
      <defs>
        <radialGradient id="l-lueur" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="l-faisceau" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="98" fill="url(#l-lueur)" />
      {[24, 48, 72, 96].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,0.09)" />
      ))}
      <line x1="2" y1="100" x2="198" y2="100" stroke="rgba(255,255,255,0.06)" />
      <line x1="100" y1="2" x2="100" y2="198" stroke="rgba(255,255,255,0.06)" />
      <g className="l-balayage__rotor">
        <path d="M100 100 L100 4 A96 96 0 0 1 168 32 Z" fill="url(#l-faisceau)" />
        <line x1="100" y1="100" x2="100" y2="4" stroke="#fafafa" strokeWidth="1.2" />
      </g>
      {positions.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="2.2" fill="#fafafa" className="l-blip" style={{ animationDelay: `${p.d}s` }} />
      ))}
    </svg>
  );
}

/** Step chart drawn from real totals (one step per value). */
export function Escalier({ valeurs, libelles }: { valeurs: number[]; libelles: string[] }) {
  const max = Math.max(1, ...valeurs);
  const n = Math.max(1, valeurs.length);
  const larg = 200 / n;
  let chemin = "M0 130";
  valeurs.forEach((v, i) => {
    const y = 130 - (v / max) * 110;
    chemin += ` L${i * larg} ${y.toFixed(1)} L${(i + 1) * larg} ${y.toFixed(1)}`;
  });
  chemin += " L200 130";
  return (
    <div className="l-escalier">
      <svg viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="l-remplissage" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${chemin} Z`} fill="url(#l-remplissage)" />
        <path d={chemin} fill="none" stroke="#fafafa" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="l-escalier__axe">
        {libelles.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </div>
  );
}

/** Orbit of modules around the running engine. */
export function Orbite({ noeuds }: { noeuds: { code: string; actif: boolean; tip?: string }[] }) {
  return (
    <div className="l-orbite" aria-hidden="true">
      <svg viewBox="0 0 320 200">
        <ellipse cx="160" cy="190" rx="150" ry="150" fill="none" stroke="rgba(255,255,255,0.08)" />
        <ellipse cx="160" cy="190" rx="100" ry="100" fill="none" stroke="rgba(255,255,255,0.06)" />
      </svg>
      {noeuds.map((n, i) => {
        const angle = Math.PI + (Math.PI * (i + 0.5)) / noeuds.length;
        const x = 50 + Math.cos(angle) * 46.9;
        const y = 95 + Math.sin(angle) * 75;
        return (
          <motion.span
            key={n.code}
            className={`l-orbite__noeud ${n.actif ? "est-actif" : ""}`}
            style={{ left: `${x}%`, top: `${y}%`, x: "-50%", y: "-50%" }}
            data-tip={n.tip ? `${n.tip}${n.actif ? " · live" : " · coming"}` : undefined}
            initial={{ scale: 0, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 + i * 0.07 }}
            whileHover={{ scale: 1.18 }}
          >
            {n.code}
          </motion.span>
        );
      })}
    </div>
  );
}

/** Source tree: each data source with the rows Radar read on its last run. */
export function Arbre({ sources }: { sources: { nom: string; lignes: string }[] }) {
  const pos = [
    { x: 14, y: 70 },
    { x: 30, y: 86 },
    { x: 50, y: 92 },
    { x: 70, y: 86 },
    { x: 86, y: 70 },
  ];
  return (
    <div className="l-arbre" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {sources.slice(0, 5).map((_, i) => (
          <TraitQuiSeDessine key={i} delai={0.3 + i * 0.12} x1="50" y1="42" x2={pos[i].x} y2={pos[i].y} stroke="rgba(255,255,255,0.3)" vectorEffect="non-scaling-stroke" />
        ))}
        <TraitQuiSeDessine x1="50" y1="0" x2="50" y2="42" stroke="rgba(255,255,255,0.35)" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="l-arbre__coeur">Radar</span>
      {sources.slice(0, 5).map((s, i) => (
        <motion.span
          key={s.nom}
          className="l-arbre__feuille"
          style={{ left: `${pos[i].x}%`, top: `${pos[i].y}%`, x: "-50%", y: "-50%" }}
          initial={{ opacity: 0, y: "-30%" }}
          whileInView={{ opacity: 1, y: "-50%" }}
          viewport={{ once: true }}
          transition={{ delay: 0.9 + i * 0.12, type: "spring", stiffness: 200, damping: 18 }}
          whileHover={{ scale: 1.08 }}
        >
          <b>{s.nom}</b>
          <small>{s.lignes}</small>
        </motion.span>
      ))}
    </div>
  );
}

/** Isometric stack (purely decorative). */
export function Pile() {
  return (
    <svg viewBox="0 0 240 240" className="l-pile" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${i * 34})`} opacity={0.35 + i * 0.25}>
          <path d="M120 40 L200 84 L120 128 L40 84 Z" fill="#0d0d0d" stroke="rgba(255,255,255,0.18)" />
          <path d="M40 84 L40 96 L120 140 L120 128 Z" fill="#070707" stroke="rgba(255,255,255,0.1)" />
          <path d="M200 84 L200 96 L120 140 L120 128 Z" fill="#050505" stroke="rgba(255,255,255,0.1)" />
        </g>
      ))}
    </svg>
  );
}

/** A small framed window used in illustration cards. */
export function Fenetre({ titre, droite, children }: { titre: ReactNode; droite?: ReactNode; children: ReactNode }) {
  return (
    <div className="l-fenetre">
      <div className="l-fenetre__barre">
        <span className="l-fenetre__titre">{titre}</span>
        {droite}
      </div>
      {children}
    </div>
  );
}
