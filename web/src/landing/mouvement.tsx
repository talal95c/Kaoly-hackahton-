/** Motion helpers for the landing page (motion/react). All of them respect reduced motion. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";

const ressort = { type: "spring", stiffness: 140, damping: 22, mass: 0.7 } as const;

/** Fades, unblurs and lifts its children the first time they scroll into view. */
export function Revele({ children, delai = 0, className, as = "div" }: { children: ReactNode; delai?: number; className?: string; as?: "div" | "article" | "li" }) {
  const reduit = useReducedMotion();
  const Composant = as === "article" ? motion.article : as === "li" ? motion.li : motion.div;
  return (
    <Composant
      className={className}
      initial={reduit ? false : { opacity: 0, y: 28, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-12% 0px" }}
      transition={{ ...ressort, delay: delai }}
    >
      {children}
    </Composant>
  );
}

/** Headline whose words rise in one after the other. Line breaks with "\n". */
export function MotsQuiMontent({ texte, className, delai = 0 }: { texte: string; className?: string; delai?: number }) {
  const reduit = useReducedMotion();
  const lignes = texte.split("\n");
  let n = 0;
  return (
    <span className={className} aria-label={texte.replace(/\n/g, " ")}>
      {lignes.map((ligne, li) => (
        <span key={li} className="l-ligne" aria-hidden="true">
          {ligne.split(" ").map((mot, mi) => {
            const i = n++;
            return (
              <span key={mi}>
              {mi > 0 ? " " : ""}
              <span className="l-mot-cadre">
                <motion.span
                  className="l-mot"
                  initial={reduit ? false : { y: "110%", opacity: 0, filter: "blur(6px)" }}
                  animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
                  transition={{ ...ressort, delay: delai + i * 0.06 }}
                >
                  {mot}
                </motion.span>
              </span>
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

/** A number that counts up to its value when it comes into view. Shows the dash until the value exists. */
export function Compteur({ valeur, format, attente = "—" }: { valeur?: number | null; format: (n: number) => string; attente?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const vu = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduit = useReducedMotion();
  const [affiche, setAffiche] = useState<string>(attente);
  useEffect(() => {
    if (valeur == null) return setAffiche(attente);
    if (!vu) return;
    if (reduit) return setAffiche(format(valeur));
    const ctrl = animate(0, valeur, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setAffiche(format(v)) });
    return () => ctrl.stop();
  }, [valeur, vu, reduit, format, attente]);
  return <span ref={ref}>{affiche}</span>;
}

/** Pulls its child gently toward the pointer. */
export function Magnetique({ children, force = 0.28 }: { children: ReactNode; force?: number }) {
  const reduit = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16 });
  const sy = useSpring(y, { stiffness: 220, damping: 16 });
  return (
    <motion.span
      className="l-magnetique"
      style={{ x: sx, y: sy }}
      onPointerMove={(e) => {
        if (reduit || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * force);
        y.set((e.clientY - r.top - r.height / 2) * force);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}

/** A card lit by a soft spotlight that follows the pointer, with a slight 3D tilt. */
export function Projecteur({ children, className, inclinaison = 4, as = "article" }: { children: ReactNode; className?: string; inclinaison?: number; as?: "article" | "div" }) {
  const reduit = useReducedMotion();
  const rx = useSpring(0, { stiffness: 160, damping: 18 });
  const ry = useSpring(0, { stiffness: 160, damping: 18 });
  const Composant = as === "div" ? motion.div : motion.article;
  return (
    <Composant
      className={`l-projecteur ${className ?? ""}`}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1200 } as unknown as CSSProperties}
      onPointerMove={(e) => {
        const el = e.currentTarget as HTMLElement;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--px", `${px * 100}%`);
        el.style.setProperty("--py", `${py * 100}%`);
        if (reduit || e.pointerType !== "mouse") return;
        ry.set((px - 0.5) * inclinaison);
        rx.set(-(py - 0.5) * inclinaison);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
    </Composant>
  );
}

/** Thin bar at the top of the window that fills as the page scrolls. */
export function BarreDefilement() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30, mass: 0.3 });
  return <motion.div className="l-progression" style={{ scaleX }} aria-hidden="true" />;
}

/** Scroll progress of an element through the viewport, for parallax. */
export function useParallaxe(ref: React.RefObject<HTMLElement>, amplitude = 120): { y: MotionValue<number>; opacite: MotionValue<number>; echelle: MotionValue<number> } {
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, amplitude]);
  const opacite = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const echelle = useTransform(scrollYProgress, [0, 1], [1, 0.94]);
  return { y, opacite, echelle };
}

/** Draws an SVG path when it scrolls into view. */
export function TraitQuiSeDessine(props: React.SVGProps<SVGLineElement> & { delai?: number }) {
  const { delai = 0, ...reste } = props;
  const reduit = useReducedMotion();
  return (
    <motion.line
      {...(reste as object)}
      initial={reduit ? false : { pathLength: 0, opacity: 0 }}
      whileInView={{ pathLength: 1, opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 1.1, delay: delai, ease: [0.16, 1, 0.3, 1] }}
    />
  );
}
