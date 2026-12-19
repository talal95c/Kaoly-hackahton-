"use client";

import * as React from "react";
import { mount } from "@/lib/fabricui/mount";
import { RouteMap as Engine, type PickState } from "@/lib/fabricui/route-map-engine";
import { DropdownMenu, type DropdownMenuItem } from "@/components/fabricui/dropdown";
import "./route-map.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/** Latitude, longitude. */
export type LatLng = [number, number];

export type Place = {
  /** The small line over the name, in the accent colour ("Closest subway · 3 min walk"). */
  label?: string;
  /** The name. */
  title: string;
  /** Where the label stands, if not at the route's end. At the destination, the building here is the one lit. */
  at?: LatLng;
};

/** The walk from the 5 Av / 53 St subway to the Museum of Modern Art: the map's default. */
export const MOMA_WALK: { route: LatLng[]; from: Place; to: Place } = {
  route: [[40.760441, -73.975861], [40.761192, -73.977643]],
  from: { label: "Closest subway · 3 min walk", title: "5 Av / 53 St" },
  to: { label: "Museum of Modern Art", title: "11 W 53rd St", at: [40.761445, -73.977608] },
};

export type RouteMapProps = Omit<React.HTMLAttributes<HTMLDivElement>, "title"> & {
  /** The way, corner by corner along the streets, as [latitude, longitude]. Midtown Manhattan only. */
  route?: LatLng[];
  /** The start's label. */
  from?: Place;
  /** The destination's label; its building glows. */
  to?: Place;
  /** 0 to 1 along the route, for a delivery: a courier there, the way behind it lit. Leave it out for directions. */
  progress?: number;
  /** A line over the courier ("4 min away"). */
  courier?: string;
  /**
   * Let people pick the destination: hovering lights a building up, a click sends a courier from `from` (its `at`)
   * along the streets to its door, the camera riding behind it at street level. `route`, `to` and `progress` aren't used.
   */
  interactive?: boolean;
  /**
   * Places near `from` to go to: a dropdown lists them (by kind, with the walk to each); hovering one shows its marker, picking one puts
   * its marker on the map and the camera walks you there at street level. `route`, `to` and `progress` aren't used.
   */
  places?: NearbyPlace[];
};

export type NearbyKind = "subway" | "bus" | "bike" | "park";
export type NearbyPlace = {
  kind: NearbyKind;
  /** The name ("5 Av / 53 St"). */
  title: string;
  /** A line under it ("E · M"). */
  detail?: string;
  at: LatLng;
};

/** Getting about from the Museum of Modern Art: the subway, buses, a bike dock and the park. */
export const MOMA_NEARBY: { from: Place; places: NearbyPlace[] } = {
  from: { label: "You're here", title: "Museum of Modern Art", at: [40.761445, -73.977608] },
  places: [
    { kind: "subway", title: "5 Av / 53 St", detail: "E · M", at: [40.760441, -73.975861] },
    { kind: "subway", title: "47–50 Sts–Rockefeller Ctr", detail: "B · D · F · M", at: [40.759231, -73.980774] },
    { kind: "subway", title: "57 St", detail: "F", at: [40.764292, -73.977109] },
    { kind: "bus", title: "Madison Av / E 54 St", detail: "M1 · M2 · M3 · M4", at: [40.760402, -73.97385] },
    { kind: "bus", title: "W 57 St / 5 Av", detail: "M57", at: [40.763007, -73.974057] },
    { kind: "bike", title: "W 52 St & 6 Av", detail: "Citi Bike", at: [40.761114, -73.979414] },
    { kind: "park", title: "Central Park", detail: "Grand Army Plaza", at: [40.764426, -73.973076] },
  ],
};

const KINDS: Record<NearbyKind, string> = { subway: "Subway", bus: "Bus", bike: "Bike", park: "Park" };
const walkMinutes = (m: number) => Math.max(1, Math.round(m / 80));

const IDLE: PickState = { phase: "pick", hover: null, to: null, left: 0 };

/**
 * Route map: a route through Midtown Manhattan's real buildings, drawn x-ray
 * style. The buildings rise as it comes into view, the route draws in along
 * the streets with dots streaming along it, and the destination glows through
 * everything in front. With a progress it's a delivery tracker; interactive,
 * people pick the building and ride there. Drag to turn.
 */
export function RouteMap({ route, from, to, progress, courier, interactive, places, className, ...props }: RouteMapProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const engine = React.useRef<Engine | null>(null);
  const [state, setState] = React.useState<PickState>(IDLE);
  const [chosen, setChosen] = React.useState<number | null>(null);
  const [peeked, setPeeked] = React.useState<number | null>(null);
  const own = !route;
  const way = route ?? MOMA_WALK.route;
  const start = from ?? (places ? MOMA_NEARBY.from : own || interactive ? MOMA_WALK.from : undefined);
  const end = to ?? (own ? MOMA_WALK.to : undefined);
  const home = start?.at ?? way[0];
  const opts = places ? { pick: "places" as const, from: home }
    : interactive ? { pick: true, from: home }
    : { route: way, from: start?.at, to: end?.at, progress };
  const latest = React.useRef(opts);
  useIsoLayoutEffect(() => { latest.current = opts; });

  useIsoLayoutEffect(() => {
    const m = mount(() => new Engine(root.current!, { ...latest.current, onState: setState }));
    engine.current = m.instance;
    return () => { m.dispose(); engine.current = null; };
  }, []);
  const key = JSON.stringify(opts);
  useIsoLayoutEffect(() => { engine.current?.set(latest.current); }, [key]);

  const done = state.phase === "arrive" || state.phase === "done";
  const place = places && chosen != null ? places[chosen] : null;
  const name = places
    ? `around ${start?.title}${place ? `, ${done ? "at" : "to"} ${place.title}` : ""}`
    : interactive
    ? `from ${start?.title}: pick a building to deliver to${state.to ? `. ${done ? "Delivered to" : "Delivering to"} ${state.to.name}` : ""}`
    : [start && `from ${start.title}`, end && `to ${end.title}`].filter(Boolean).join(" ");
  return (
    <div
      ref={root}
      role={places || interactive ? "group" : "img"}
      aria-roledescription="map"
      aria-label={`Map of Midtown Manhattan, a route ${name}${courier && !interactive ? `. ${courier}` : ""}`}
      className={["fui fui-route-map rtm", className].filter(Boolean).join(" ")}
      data-interactive={interactive ? "" : undefined}
      {...props}
    >
      <canvas className="rtm-canvas" aria-hidden="true" />
      {start && <Tag kind="from" place={start} />}
      {places
        ? <Tag kind="to" place={{ label: place ? [KINDS[place.kind], place.detail].filter(Boolean).join(" · ") : "", title: place?.title ?? "" }} />
        : interactive
          ? <Tag kind="to" place={{ label: done ? "Delivered" : "Drop-off", title: state.to?.name ?? "" }} />
          : end && <Tag kind="to" place={end} />}
      {places && (() => {
        const p = peeked != null ? places[peeked] : null;
        return <Tag kind="peek" place={{ label: p ? [KINDS[p.kind], p.detail].filter(Boolean).join(" · ") : "", title: p?.title ?? "" }} />;
      })()}
      {progress != null && !interactive && !places && (
        <div className="rtm-tag rtm-tag--courier" aria-hidden="true">
          <span className="rtm-tag__text"><span className="rtm-tag__title">{courier}</span></span>
        </div>
      )}
      {interactive && !places && <Status state={state} />}
      {places && (
        <Nearby
          places={places}
          from={home}
          state={state}
          chosen={chosen}
          onChoose={i => { setChosen(i); engine.current?.go(places[i].at); }}
          onPeek={i => { setPeeked(i); engine.current?.peek(i == null ? null : places[i].at); }}
          onRoom={px => engine.current?.inset(px)}
        />
      )}
    </div>
  );
}

function Tag({ kind, place }: { kind: "from" | "to" | "peek"; place: Place }) {
  return (
    <div className={`rtm-tag rtm-tag--${kind}`} aria-hidden="true">
      <span className="rtm-tag__mark" />
      <span className="rtm-tag__text">
        {place.label && <span className="rtm-tag__kicker">{place.label}</span>}
        <span className="rtm-tag__title">{place.title}</span>
      </span>
    </div>
  );
}

/** The line along the bottom: what to do, what's under the pointer, how far there is to go. */
function Status({ state: { phase, hover, to, left } }: { state: PickState }) {
  const [kicker, text] =
    phase === "ride" ? ["On the way", `${left} m to go`]
    : phase === "arrive" || phase === "done" ? (hover ? ["Deliver to", hover] : ["Delivered", "Pick another building"])
    : hover ? ["Deliver to", hover]
    : phase === "route" && to ? ["Route", `${to.metres} m · ${to.minutes} min by bike`]
    : [null, "Pick a building to deliver to"];
  return (
    <div className="rtm-status" aria-live="polite">
      {kicker && <span className="rtm-status__kicker">{kicker}</span>}
      <span className="rtm-status__text">{text}</span>
    </div>
  );
}

/** Hugeicons (stroke rounded, free set) for the kinds of place, as a DropdownMenu row's `icon` markup. */
const ICONS: Record<NearbyKind | "pin", string> = {
  subway: '<path d="M6 19L4 21M18 19L20 21" /><path d="M5 9C9 13 15.5 13 19 9" /><path d="M5.27322 7.89427C6.09442 3.71577 7.23046 3 11.4545 3H12.5455C16.7695 3 17.9056 3.71577 18.7268 7.89427L19.2802 10.71C20.0349 14.5503 20.4123 16.4705 19.312 17.7352C18.2118 19 16.1412 19 12 19C7.85879 19 5.78819 19 4.68796 17.7352C3.58773 16.4705 3.9651 14.5503 4.71984 10.71L5.27322 7.89427Z" /><path d="M15.125 15H15M15.25 15C15.25 15.1381 15.1381 15.25 15 15.25C14.8619 15.25 14.75 15.1381 14.75 15C14.75 14.8619 14.8619 14.75 15 14.75C15.1381 14.75 15.25 14.8619 15.25 15Z" /><path d="M9.125 15H9M9.25 15C9.25 15.1381 9.13807 15.25 9 15.25C8.86193 15.25 8.75 15.1381 8.75 15C8.75 14.8619 8.86193 14.75 9 14.75C9.13807 14.75 9.25 14.8619 9.25 15Z" />',
  bus: '<path d="M17 20.5V22" /><path d="M7 20.5V22" /><path d="M4 6.78186C4 6.14251 4 5.82283 4.17387 5.43355C4.34773 5.04428 4.52427 4.88606 4.87736 4.56964C6.03437 3.53277 8.36029 2 12 2C15.6397 2 17.9656 3.53277 19.1226 4.56964C19.4757 4.88606 19.6523 5.04428 19.8261 5.43355C20 5.82283 20 6.14251 20 6.78186V14C20 16.8284 20 18.2426 19.1213 19.1213C18.2426 20 16.8284 20 14 20H10C7.17157 20 5.75736 20 4.87868 19.1213C4 18.2426 4 16.8284 4 14V6.78186Z" /><path d="M4 14C4 14 7.73333 15 12 15C16.2667 15 20 14 20 14" /><path d="M4.5 17.5H6" /><path d="M18 17.5H19.5" /><path d="M11 17.5L13 17.5" /><path d="M4 6H20" /><path d="M2 9L2 10" /><path d="M22 9L22 10" />',
  bike: '<path d="M6 19.9986C8.20914 19.9986 10 18.2112 10 16.0063C10 13.8014 8.20914 12.0139 6 12.0139C3.79086 12.0139 2 13.8014 2 16.0063C2 18.2112 3.79086 19.9986 6 19.9986Z" /><path d="M18 19.9986C20.2091 19.9986 22 18.2112 22 16.0063C22 13.8014 20.2091 12.0139 18 12.0139C15.7909 12.0139 14 13.8014 14 16.0063C14 18.2112 15.7909 19.9986 18 19.9986Z" /><path d="M6 16.0062H10.3706C10.7302 16.0062 11.0622 15.8135 11.2399 15.5014L15.5 8.02148" /><path d="M12 13.012L7 7.02344M7 7.02344H5M7 7.02344H9" /><path d="M18.0531 15.9709L14.8057 4.03097C16.2565 3.96037 19.3585 3.83085 19.9908 6.21002" />',
  park: '<path d="M9.00029 18H8.14381C6.28118 18 5.34987 18 5.06954 17.4356C4.78921 16.8713 5.37195 16.1695 6.53741 14.7659L8.3946 12.5293C7.21777 12.5293 6.62936 12.5293 6.34654 12.3092C6.07959 12.1015 5.93719 11.779 5.9667 11.449C5.99796 11.0995 6.40519 10.6892 7.21967 9.86865L9.51513 7.55599C8.56581 7.55599 8.09115 7.55599 7.84713 7.41507C7.45628 7.18937 7.26532 6.74247 7.37756 6.31617C7.44763 6.05 7.78408 5.72657 8.45699 5.07971L10.6296 2.99124C11.3177 2.32974 11.6618 1.99899 12.0883 2C12.5148 2.00101 12.8571 2.33339 13.5419 2.99813L15.6736 5.06754C16.3542 5.72818 16.6945 6.05851 16.7616 6.33134C16.8645 6.74982 16.6774 7.18482 16.2977 7.40951C16.0501 7.55599 15.5677 7.55599 14.6029 7.55599L16.5179 9.72481C17.3938 10.7168 17.8317 11.2128 17.7869 11.636C17.7636 11.8558 17.6651 12.0619 17.5071 12.2218C17.2029 12.5293 16.528 12.5293 15.1783 12.5293L17.1952 14.6725C18.5397 16.1011 19.2119 16.8155 18.9407 17.4077C18.6695 18 17.6701 18 15.6714 18H15.1783" /><path d="M12 14V22" />',
  pin: '<path d="M13.6177 21.367C13.1841 21.773 12.6044 22 12.0011 22C11.3978 22 10.8182 21.773 10.3845 21.367C6.41302 17.626 1.09076 13.4469 3.68627 7.37966C5.08963 4.09916 8.45834 2 12.0011 2C15.5439 2 18.9126 4.09916 20.316 7.37966C22.9082 13.4393 17.599 17.6389 13.6177 21.367Z" /><path d="M15.5 11C15.5 12.933 13.933 14.5 12 14.5C10.067 14.5 8.5 12.933 8.5 11C8.5 9.067 10.067 7.5 12 7.5C13.933 7.5 15.5 9.067 15.5 11Z" />',
};

/**
 * The nearby places: Fabric Kit's dropdown menu in the corner, grouped by kind with the walk to each. The row
 * looked at (hovered, or reached with the keys) shows its marker on the map; closed, the trigger says where
 * you're going and how it's going.
 */
function Nearby({ places, from, state, chosen, onChoose, onPeek, onRoom }: {
  places: NearbyPlace[]; from: LatLng; state: PickState; chosen: number | null;
  onChoose: (i: number) => void; onPeek: (i: number | null) => void; onRoom: (px: number) => void;
}) {
  const box = React.useRef<HTMLDivElement>(null);
  const peek = React.useRef(onPeek), room = React.useRef(onRoom);
  useIsoLayoutEffect(() => { peek.current = onPeek; room.current = onRoom; });
  const fromKey = from.join();
  const metres = React.useMemo(() => places.map(p => Engine.walk(from, p.at)), [places, fromKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const items: DropdownMenuItem[] = [];
  [...new Set(places.map(p => p.kind))].forEach((k, n) => {
    if (n) items.push({ sep: true });
    places.forEach((p, i) => { if (p.kind === k) items.push({ id: `p${i}`, text: p.title, icon: ICONS[k], kbd: `${walkMinutes(metres[i])} min` }); });
  });

  // while the menu's open the map makes room beside it; and the row looked at (hovered, or reached with the keys)
  React.useEffect(() => {
    const el = box.current!;
    let last: number | null = null, open = false;
    const mo = new MutationObserver(() => {
      const now = !!el.querySelector(".dd[data-open]");
      if (now !== open) { open = now; room.current(now ? el.offsetLeft + el.offsetWidth + 16 : 0); }
      const row = el.querySelector(".dd[data-open] .dd__item[data-active]");
      const i = row ? Number(row.id.slice(row.id.lastIndexOf("-p") + 2)) : null;
      if (i !== last) { last = i; peek.current(i); }
    });
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-active", "data-open"] });
    return () => mo.disconnect();
  }, []);

  const place = chosen != null ? places[chosen] : null;
  const status = !place ? `${places.length} places`
    : state.phase === "ride" ? `${state.left} m to go`
    : state.phase === "arrive" || state.phase === "done" ? "Arrived"
    : `${walkMinutes(metres[chosen!])} min walk`;
  return (
    <div ref={box} className="rtm-ui rtm-near" data-busy={state.phase === "ride" || state.phase === "arrive" ? "" : undefined}>
      <DropdownMenu
        items={items}
        label="Nearby places"
        onSelect={it => onChoose(Number(it.id.slice(1)))}
        trigger={
          <>
            <svg className="icon rtm-near__icon" data-on={place ? "" : undefined} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[place?.kind ?? "pin"] }} />
            <span key={place?.title ?? "-"} className="rtm-near__name">{place?.title ?? "Nearby"}</span>
            <span key={status} className="rtm-near__meta">{status}</span>
          </>
        }
      />
    </div>
  );
}
