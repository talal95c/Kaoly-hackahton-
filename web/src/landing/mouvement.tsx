/** Motion building blocks for the landing page (scroll reveals, counters, pointer reactions). */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type HTMLMotionProps,
} from "motion/react";
import { ATTENTE } from "./donnees";

const SORTIE = [0.23, 1, 0.32, 1] as const;
const RESSORT = { stiffness: 220, damping: 18, mass: 0.6 };

/** Rises into place, out of a blur, the first time it scrolls into view. */
export function Apparait({ delai = 0, ...props }: HTMLMotionProps<"div"> & { delai?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 36, filter: "blur(10px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.9, delay: delai, ease: SORTIE }}
      {...props}
    />
  );
}

/** A heading whose words rise one after another from behind their line. */
export function TitreMots({ lignes, niveau = "h2", delai = 0 }: { lignes: string[]; niveau?: "h1" | "h2"; delai?: number }) {
  const Titre = motion[niveau];
  let rang = 0;
  return (
    <Titre
      className="l-mots"
      aria-label={lignes.join(" ")}
      initial="cache"
      whileInView="visible"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
    >
      {lignes.map((ligne) => (
        <span key={ligne} className="l-mots__ligne" aria-hidden="true">
          {ligne.split(" ").map((mot) => {
            const i = rang++;
            return (
              <span key={i} className="l-mots__masque">
                <motion.span
                  variants={{
                    cache: { y: "115%", rotate: 5 },
                    visible: { y: "0%", rotate: 0, transition: { duration: 0.95, delay: delai + i * 0.07, ease: SORTIE } },
                  }}
                >
                  {mot}
                </motion.span>
              </span>
            );
          })}
        </span>
      ))}
    </Titre>
  );
}

/** Counts up to a live value once it is known and on screen; a dash until then. */
export function Compteur({ valeur, format }: { valeur?: number | null; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const reduit = useReducedMotion();
  const depart = useRef(0);
  const [affiche, setAffiche] = useState<number | null>(null);
  useEffect(() => {
    if (valeur == null || !visible) return;
    if (reduit) {
      setAffiche(valeur);
      return;
    }
    const a = animate(depart.current, valeur, { duration: 1.4, ease: SORTIE, onUpdate: setAffiche });
    depart.current = valeur;
    return () => a.stop();
  }, [valeur, visible, reduit]);
  return (
    <span ref={ref} className="l-compteur">
      {affiche == null || valeur == null ? ATTENTE : format(affiche)}
    </span>
  );
}

/** Pulls its content toward the pointer, then springs back. */
export function Aimant({ children, force = 0.28, className = "" }: { children: ReactNode; force?: number; className?: string }) {
  const reduit = useReducedMotion();
  const x = useSpring(0, RESSORT);
  const y = useSpring(0, RESSORT);
  const suivre = (e: PointerEvent<HTMLSpanElement>) => {
    if (reduit || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - r.left - r.width / 2) * force);
    y.set((e.clientY - r.top - r.height / 2) * force);
  };
  const lacher = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <span className={`l-aimant ${className}`} onPointerMove={suivre} onPointerLeave={lacher}>
      <motion.span style={{ x, y }}>{children}</motion.span>
    </span>
  );
}

/** A card that tilts under the pointer, with a light that follows it. Fades up on scroll. */
export function Incline({ children, className = "", delai = 0, angle = 5 }: { children: ReactNode; className?: string; delai?: number; angle?: number }) {
  const reduit = useReducedMotion();
  const rotateX = useSpring(0, RESSORT);
  const rotateY = useSpring(0, RESSORT);
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const lumiere = useMotionTemplate`radial-gradient(420px circle at ${lx}px ${ly}px, rgb(120 180 255 / 0.13), transparent 70%)`;
  const suivre = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    lx.set(px);
    ly.set(py);
    if (reduit) return;
    rotateY.set((px / r.width - 0.5) * angle * 2);
    rotateX.set((0.5 - py / r.height) * angle * 2);
  };
  const lacher = () => {
    rotateX.set(0);
    rotateY.set(0);
  };
  return (
    <article className={`l-incline ${className}`} onPointerMove={suivre} onPointerLeave={lacher}>
      <motion.i className="l-incline__lumiere" style={{ background: lumiere }} aria-hidden="true" />
      <Apparait delai={delai} className="l-incline__entree">
        <motion.div className="l-incline__corps" style={{ rotateX, rotateY }}>
          {children}
        </motion.div>
      </Apparait>
    </article>
  );
}

/** The navigation bar's backdrop: absent at the top of the page, solid once the hero scrolls. */
export function FondNav() {
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [20, 160], [0, 1]);
  return <motion.i className="l-nav__fond" style={{ opacity }} aria-hidden="true" />;
}

/** Reading progress, along the bottom of the navigation bar. */
export function Lecture() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 30, restDelta: 0.001 });
  return <motion.i className="l-lecture" style={{ scaleX }} aria-hidden="true" />;
}

/** An endless band of names; it stops under the pointer (see landing.css). */
export function Defile({ noms }: { noms: string[] }) {
  return (
    <div className="l-defile">
      {[0, 1, 2, 3].map((copie) => (
        <ul key={copie} aria-hidden={copie > 0}>
          {noms.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ))}
    </div>
  );
}
