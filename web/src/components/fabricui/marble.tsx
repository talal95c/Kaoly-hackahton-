"use client";

import * as React from "react";
import { mount } from "@/lib/fabricui/mount";
import { Marble as MarbleEngine } from "@/lib/fabricui/marble-engine";
import "./marble.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type MarbleProps = Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  /** The page under the marble: paragraphs, or plain text. */
  children: React.ReactNode;
  /** The marble's width, px. Default 140. It shrinks to fit a small box. */
  size?: number;
  /** A glassy click off the edges and a soft rumble as it rolls. Default true. (Browsers play it only once the marble's been touched.) */
  sound?: boolean;
  /** What the marble is read as. */
  label?: string;
};

/**
 * Marble. A page of text with a glass marble lying on it. Drag the marble and
 * let go to roll it: it carries on, slows, and clicks off the edges. Through it
 * the words come up magnified and bent round the glass, in white; the rest of
 * the page stays a quiet grey. The text is real text, so it can be selected
 * and read out.
 */
export function Marble({ children, size = 140, sound = true, label = "Glass marble. Drag it, or use the arrow keys, to roll it.", className, ...props }: MarbleProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const engine = React.useRef<MarbleEngine | null>(null);
  useIsoLayoutEffect(() => {
    const m = mount(() => new MarbleEngine(root.current!, { size, sound }));
    engine.current = m.instance;
    return () => { engine.current = null; m.dispose(); };
    // set once; changes are passed on below
  }, []);
  useIsoLayoutEffect(() => { engine.current?.set({ size, sound }); }, [size, sound]);
  return (
    <div ref={root} className={`fui fui-marble mbl ${className ?? ""}`} {...props}>
      <div className="mbl-text">{children}</div>
      <canvas className="mbl-canvas" aria-hidden="true" />
      <span className="mbl-ball" role="button" tabIndex={0} aria-label={label} />
    </div>
  );
}
