export class Marble {
    /**
     * @param {HTMLElement} root  the .mbl element: holds `.mbl-text`, `canvas.mbl-canvas` and the `.mbl-ball` handle
     * @param {{ size?: number, sound?: boolean }} [options]  size: the marble's width, px · sound: a click off the edges and
     *   a rumble as it rolls (from the first time it's touched: browsers only play sound after a gesture)
     */
    constructor(root: HTMLElement, { size, sound }?: {
        size?: number;
        sound?: boolean;
    });
    root: HTMLElement;
    text: HTMLElement;
    cv: HTMLCanvasElement;
    ball: HTMLElement;
    reduce: MediaQueryList;
    size: number;
    sound: Sound;
    rolled: number;
    w: number;
    h: number;
    d: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    placed: boolean;
    shown: number;
    started: boolean;
    /** @type {{ id: number, dx: number, dy: number, tx: number, ty: number } | null} */
    drag: {
        id: number;
        dx: number;
        dy: number;
        tx: number;
        ty: number;
    } | null;
    raf: number;
    last: number;
    visible: boolean;
    dirty: boolean;
    frame(now: any): void;
    pc: HTMLCanvasElement;
    pg: CanvasRenderingContext2D;
    gl: WebGL2RenderingContext;
    ro: ResizeObserver;
    mo: MutationObserver;
    io: IntersectionObserver;
    themes: MutationObserver;
    colours: {
        bg: any;
        ink: any;
        lens: any;
        light: number;
    };
    /** @param {{ size?: number, sound?: boolean }} o */
    set({ size, sound }?: {
        size?: number;
        sound?: boolean;
    }): void;
    /** Give it a push, px/s. */
    push(vx: any, vy: any): void;
    destroy(): void;
    dead: boolean;
    get radius(): number;
    prog: WebGLProgram;
    /** @type {Record<string, WebGLUniformLocation | null>} */
    u: Record<string, WebGLUniformLocation | null>;
    tex: WebGLTexture;
    fade: number;
    #private;
}
/**
 * The marble's sounds, made as they're needed (no files): a glassy click off
 * an edge, louder and brighter the harder it hits, and the low rumble of glass
 * rolling on a hard table, rising with its speed.
 */
declare class Sound {
    /** @param {boolean} on */
    constructor(on: boolean);
    on: boolean;
    /** @type {AudioContext | null} */
    ctx: AudioContext | null;
    last: number;
    /** Make the context, on a gesture (browsers won't start one without). */
    wake(): void;
    out: GainNode;
    noise: AudioBuffer;
    lp: BiquadFilterNode;
    rollGain: GainNode;
    /**
     * @param {number} speed px/s  @param {number} rolled px rolled so far (the table's grain under it)  @param {number} R radius, px
     */
    roll(speed: number, rolled: number, R: number): void;
    /**
     * A click off an edge. @param {number} speed px/s into it  @param {number} R radius, px  @param {number} [scale] how loud, 0–1
     */
    hit(speed: number, R: number, scale?: number): void;
    destroy(): void;
}
export {};
