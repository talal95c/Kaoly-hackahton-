export class FoldMap {
    static W: number;
    static H: number;
    static KM: number;
    static LAND: number[][];
    static HILLS: number[][];
    static PARKS: number[][];
    static LAKES: number[][];
    static PLACES: ({
        id: string;
        name: string;
        kind: string;
        x: number;
        y: number;
        note: string;
        side?: undefined;
        water?: undefined;
    } | {
        id: string;
        name: string;
        kind: string;
        x: number;
        y: number;
        side: string;
        note: string;
        water?: undefined;
    } | {
        id: string;
        name: string;
        kind: string;
        x: number;
        y: number;
        water: boolean;
        note: string;
        side?: undefined;
    })[];
    static TRAIL: string[];
    static BRIDGES: string[];
    static PIN: {
        drag: {
            w: number;
            z: number;
        };
        glide: {
            w: number;
            z: number;
        };
        lift: number;
        g: number;
        squash: {
            w: number;
            z: number;
        };
        lean: {
            w: number;
            z: number;
        };
    };
    /** A smooth path through the places, in order (Catmull-Rom as cubic Béziers). */
    static "__#private@#trail"(ps: any): string;
    /**
     * The cloth's weave: very faint threads both ways, so it reads as fabric
     * up close and as a plain surface from a step back. (The live map has the
     * same weave in CSS, so the cloth and the live map match at the hand-off.)
     */
    /** The weave's two thread colours (the theme's: set from the map's CSS before it's drawn). */
    static threads: string[];
    static weave(g: any, W: any, H: any, x?: number, y?: number, w?: any, h?: any): void;
    /** The land as a mask: the outline filled (and stroked, closing hairline gaps between neighbourhoods), at 2× and softened. */
    static "__#private@#mask"(): any;
    /** Height at (x, y): sea below 0.3, land above it, with the city's hills. Deterministic. */
    static elevation(x: any, y: any): number;
    /** Inside a park (stippled as woods)? */
    static park(x: any, y: any): boolean;
    /** The city as a light 1-bit dither: a plain sea, a coastline, land stippled by height and light, contours, parks as woods. */
    static relief(W: any, H: any, ink?: string): string;
    /**
     * @param {HTMLElement} root
     * @param {{ places?: { id: string, name: string, kind: string, x: number, y: number, note: string, side?: string, water?: boolean }[],
     *   trail?: string[], title?: string, onChange?: (open: boolean) => void }} [options]
     */
    constructor(root: HTMLElement, { places, trail, title, onChange }?: {
        places?: {
            id: string;
            name: string;
            kind: string;
            x: number;
            y: number;
            note: string;
            side?: string;
            water?: boolean;
        }[];
        trail?: string[];
        title?: string;
        onChange?: (open: boolean) => void;
    });
    root: HTMLElement;
    places: {
        id: string;
        name: string;
        kind: string;
        x: number;
        y: number;
        note: string;
        side?: string;
        water?: boolean;
    }[];
    trail: {
        id: string;
        name: string;
        kind: string;
        x: number;
        y: number;
        note: string;
        side?: string;
        water?: boolean;
    }[];
    title: string;
    onChange: (open: boolean) => void;
    reduce: MediaQueryList;
    veil: ClothDrop;
    ready: Promise<void>;
    get isOpen(): boolean;
    wantOpen: boolean;
    /**
     * Stop everything it has running (the pin, the cloth's frames and timers)
     * and let its two WebGL contexts go. The component calls it on unmount.
     */
    destroy(): void;
    destroyed: boolean;
    /** Unfold it. */
    open(): Promise<void>;
    /** Fold it back up. */
    close(): Promise<void>;
    box: any;
    body: any;
    inner: any;
    terrain: any;
    stage: any;
    packet: any;
    pin: {
        x: number;
        y: number;
        vx: number;
        vy: number;
        tx: number;
        ty: number;
        lift: number;
        vl: number;
        s: number;
        vs: number;
        lean: number;
        vlean: number;
        held: boolean;
        at: {
            id: string;
            name: string;
            kind: string;
            x: number;
            y: number;
            note: string;
            side?: string;
            water?: boolean;
        };
        raf: number;
    };
    pinEl: HTMLDivElement;
    drop: Element;
    pinShadow: Element;
    pinTick: any;
    cardRoot: HTMLDivElement;
    cardBody: Element;
    cardInner: Element;
    card: ClothDrop;
    #private;
}
import { ClothDrop } from "./cloth-drop";
