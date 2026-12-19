/**
 * Barre d'onglets de la présidente : l'habillage et la goutte qui glisse des onglets FabricKit
 * (tabs.css, GooSlide), avec des onglets fermables. Les panneaux restent montés par la vue,
 * pour que la conversation et les tableaux gardent leur état quand on change d'onglet.
 */
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { GooSlide } from "@/lib/fabricui/goo-slide";
import { Icone } from "../../design/icones";
import "../../components/fabricui/tabs.css";

export type Onglet = { id: string; libelle: string; fermable: boolean };

export function BarreOnglets({
  onglets,
  actif,
  choisir,
  fermer,
}: {
  onglets: Onglet[];
  actif: string;
  choisir: (id: string) => void;
  fermer: (id: string) => void;
}) {
  const liste = useRef<HTMLDivElement>(null);
  const indicateur = useRef<HTMLSpanElement>(null);
  const goutte = useRef<GooSlide | null>(null);

  useLayoutEffect(() => {
    goutte.current = new GooSlide(indicateur.current!, { axis: "x", keepCross: true });
    const replacer = () => {
      const el = liste.current?.querySelector<HTMLElement>("[data-actif]");
      if (el) goutte.current?.to(el, true);
    };
    window.addEventListener("resize", replacer);
    void document.fonts?.ready.then(replacer);
    return () => {
      window.removeEventListener("resize", replacer);
      cancelAnimationFrame(goutte.current?.raf ?? 0);
      goutte.current = null;
    };
  }, []);

  const cles = onglets.map((o) => o.id).join("|");
  useLayoutEffect(() => {
    const el = liste.current?.querySelector<HTMLElement>("[data-actif]");
    if (!el) return;
    goutte.current?.to(el);
  }, [actif, cles]);

  // L'onglet choisi reste visible quand la barre défile (petits écrans).
  useEffect(() => {
    const zone = liste.current;
    const el = zone?.querySelector<HTMLElement>("[data-actif]");
    if (!zone || !el) return;
    const g = el.offsetLeft - 12;
    const d = el.offsetLeft + el.offsetWidth + 12 - zone.clientWidth;
    if (zone.scrollLeft > g) zone.scrollTo({ left: g, behavior: "smooth" });
    else if (zone.scrollLeft < d) zone.scrollTo({ left: d, behavior: "smooth" });
  }, [actif, cles]);

  const clavier = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = onglets.findIndex((o) => o.id === actif);
    const n = onglets.length;
    const vers = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (vers !== undefined) {
      e.preventDefault();
      const cible = onglets[(vers + n) % n];
      choisir(cible.id);
      liste.current?.querySelector<HTMLElement>(`[data-onglet="${cible.id}"] [role=tab]`)?.focus();
    } else if (e.key === "Delete" && onglets[i]?.fermable) {
      e.preventDefault();
      fermer(onglets[i].id);
    }
  };

  return (
    <div className="fui fui-tabs pres-onglets">
      <div ref={liste} className="tabs__list pres-onglets__liste" role="tablist" aria-label="Onglets ouverts" onKeyDown={clavier}>
        <span ref={indicateur} className="tabs__indicator" aria-hidden="true" />
        {onglets.map((o) => {
          const choisi = o.id === actif;
          return (
            <div key={o.id} className="pres-onglet" data-onglet={o.id} data-actif={choisi ? "" : undefined}>
              <button
                type="button"
                role="tab"
                className="tab"
                id={`pres-onglet-${o.id}`}
                aria-controls={`pres-panneau-${o.id}`}
                aria-selected={choisi}
                tabIndex={choisi ? 0 : -1}
                onClick={() => choisir(o.id)}
              >
                {o.libelle}
              </button>
              {o.fermable && (
                <button type="button" className="pres-onglet__fermer" tabIndex={-1} aria-label={`Fermer l'onglet ${o.libelle}`} onClick={() => fermer(o.id)}>
                  <Icone nom="fermer" taille={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
