export class RouteMap {
    /** Latitude and longitude → metres on the city's plan. */
    static toPlan: typeof toPlan;
    /**
     * How far it is to walk from one place to another along the streets, in metres (0 if there's no way).
     * @param {LatLng} from @param {LatLng} to
     */
    static walk(from: LatLng, to: LatLng): number;
    /**
     * @param {HTMLElement} root  the map's root, holding `canvas.rtm-canvas` and the `.rtm-tag--from`, `--to` and `--courier` labels
     * @param {{ route?: LatLng[], from?: LatLng, to?: LatLng, progress?: number, pick?: boolean | "places", onState?: (s: PickState) => void }} options
     *   route: the way, corner by corner, along the streets · from, to: where the start and end labels stand (the
     *   route's ends by default; the end's building is the one lit) · progress: 0–1 along the route, for a delivery
     *   (leave it out for directions) · pick: let people pick the destination, from `from`: no route needed; `true`,
     *   by clicking a building; "places", from a list of your own, sent with `go()` · onState: told how it's going
     */
    constructor(root: HTMLElement, options: {
        route?: LatLng[];
        from?: LatLng;
        to?: LatLng;
        progress?: number;
        pick?: boolean | "places";
        onState?: (s: PickState) => void;
    });
    root: HTMLElement;
    cv: HTMLCanvasElement;
    reduce: MediaQueryList;
    yaw: number;
    yv: number;
    drift: number;
    shown: number;
    arrivedAt: number;
    t: number;
    raf: number;
    last: number;
    visible: boolean;
    start: number;
    /** @type {{ x: number, y: number, z: number, span: number } | null} */
    cam: {
        x: number;
        y: number;
        z: number;
        span: number;
    } | null;
    want: {
        x: number;
        y: number;
        z: number;
        span: number;
    };
    b: number;
    s: number;
    pick: boolean;
    phase: string;
    hover: number;
    hvId: number;
    hva: number;
    pickId: number;
    /** @type {{ p: number[], at: number, gone: number }[]} */
    peeks: {
        p: number[];
        at: number;
        gone: number;
    }[];
    peekNew: boolean;
    room: number;
    roomTo: number;
    endDir: number[];
    hl: number;
    progress: number;
    pts: any[];
    raw: any[] | number[][];
    frame(now: any): void;
    gl: WebGL2RenderingContext;
    ro: ResizeObserver;
    io: IntersectionObserver;
    themes: MutationObserver;
    colours: {
        roof: any;
        wall: any;
        line: any;
        acc: any;
        dot: any;
        light: boolean;
    };
    /** @param {{ route?: LatLng[], from?: LatLng, to?: LatLng, progress?: number, pick?: boolean | "places", onState?: (s: PickState) => void }} o */
    set({ route, from, to, progress, pick, onState }: {
        route?: LatLng[];
        from?: LatLng;
        to?: LatLng;
        progress?: number;
        pick?: boolean | "places";
        onState?: (s: PickState) => void;
    }): void;
    onState: (s: PickState) => void;
    pickKind: string;
    home: number[];
    fromAt: any;
    to: {
        name: any;
        metres: number;
        minutes: number;
    };
    overview: {
        x: number;
        y: number;
        z: number;
        span: number;
    };
    key: any;
    toAt: any;
    destroy(): void;
    dead: boolean;
    P: {
        face: {
            p: WebGLProgram;
            u: {};
            a: (name: any) => number;
        };
        pick: {
            p: WebGLProgram;
            u: {};
            a: (name: any) => number;
        };
        line: {
            p: WebGLProgram;
            u: {};
            a: (name: any) => number;
        };
        route: {
            p: WebGLProgram;
            u: {};
            a: (name: any) => number;
        };
        dot: {
            p: WebGLProgram;
            u: {};
            a: (name: any) => number;
        };
        ring: {
            p: WebGLProgram;
            u: {};
            a: (name: any) => number;
        };
    };
    ringBuf: {
        vao: WebGLVertexArrayObject;
        buf: WebGLBuffer;
    };
    dotBuf: {
        vao: WebGLVertexArrayObject;
        buf: WebGLBuffer;
    };
    pickFb: WebGLFramebuffer;
    px: Uint8Array<ArrayBuffer>;
    faces: {
        vao: WebGLVertexArrayObject;
        buf: WebGLBuffer;
    };
    faceCount: number;
    edges: {
        vao: WebGLVertexArrayObject;
        buf: WebGLBuffer;
    };
    edgeCount: number;
    lens: number[];
    len: number;
    corners: number[];
    strip: {
        vao: WebGLVertexArrayObject;
        buf: WebGLBuffer;
    };
    stripCount: number;
    toTop: any;
    T: Float32Array<ArrayBuffer>;
    rideFor: number;
    ac: AbortController;
    pointer: number[];
    moved: boolean;
    tap: number[];
    dragging: () => boolean;
    /**
     * Picking from places: the route there, drawn in, then the ride (as for a building, but no building lit; the
     * label stands on the ground there). `null` clears it, back to the whole city. Not while riding.
     * @param {LatLng | null} at
     */
    go(at: LatLng | null): void;
    /**
     * Picking from places: a marker at `at` for a moment, while it's being looked at in the list (a pad on the ground,
     * a beacon running out from it, the `.rtm-tag--peek` label over it). `null` takes it away.
     * @param {LatLng | null} at
     */
    peek(at: LatLng | null): void;
    /**
     * Keeps the left `px` of the map clear, for a menu open over it: the picture slides over and shrinks a little to
     * sit in the rest (not when that would leave too little). 0 gives it all back.
     * @param {number} px
     */
    inset(px: number): void;
    chosenAt: number;
    yawTo: number;
    arriveAt: number;
    said: any;
    w: number;
    h: number;
    d: number;
    goAt: number;
    M: Float32Array<ArrayBuffer>;
    hoverName: string;
    lift: number;
    #private;
}
export type LatLng = [number, number];
/**
 * phase: nothing picked yet · the route drawing in to the building picked · riding it · arriving · done (pick
 * again) · hover: the street of the building under the pointer · to: the one picked, how far, how long by bike ·
 * left: metres still to go, riding
 */
export type PickState = {
    phase: "pick" | "route" | "ride" | "arrive" | "done";
    hover: string | null;
    to: {
        name: string;
        metres: number;
        minutes: number;
    } | null;
    left: number;
};
/** A place, latitude and longitude → metres on the city's plan (x across the avenues, y up them). */
declare function toPlan(lat: any, lng: any): number[];
export {};
