/**
 * [Inprecice lerp](https://en.wikipedia.org/wiki/Linear_interpolation#Programming_language_support), does not guarantee v = v1 when t = 1
 * @returns `v0 + t * (v1 - v0)`
 */
export function lerp(v0: number, v1: number, t: number): number {
    return v0 + t * (v1 - v0);
}

/**
 * [Precise lerp](https://en.wikipedia.org/wiki/Linear_interpolation#Programming_language_support), guarantees v = v1 when t = 1
 * @returns `(1 - t) * v0 + t * v1`
 */
export function lerpPrecise(v0: number, v1: number, t: number): number {
    return (1 - t) * v0 + t * v1;
}

/**
 * [Precise lerp](https://en.wikipedia.org/wiki/Linear_interpolation#Programming_language_support), guarantees v = v1 when t = 1
 * @var tc `t < 0 ? 0 : t > 1 ? 1 : t`
 * @returns `(1 - tc) * v0 + tc * v1`
 */
export function lerpClamped(v0: number, v1: number, t: number): number {
    if (t <= 0) return v0;
    if (t >= 1) return v1;
    return (1 - t) * v0 + t * v1;
}

/**
 * @returns `v` clamped between [`min`, `max`]
 */
export function clamp(v: number, min: number, max: number): number {
    return v < min ? min : v > max ? max : v;
}

/**
 * @returns `v` clamped between [0, 1]
 */
export function clampNormal(v: number): number {
    return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Map value `x` from range [`a`, `b`] to range [`c`, `d`]
 * @returns `c + ((x - a) * (d - c)) / (b - a)`
 */
export function mapRange(x: number, a: number, b: number, c: number, d: number): number {
    return c + ((x - a) * (d - c)) / (b - a);
}

export function indexNumberArrayLerped(array: ArrayLike<number>, t: number): number {
    if (array.length == 0) {
        throw new Error('Array cannot be empty');
    }
    t = clampNormal(t);
    const rank = t * (array.length - 1);
    const lower = Math.floor(rank);
    const upper = Math.ceil(rank);
    const weight = rank - lower;
    return lerp(array[lower]!, array[upper]!, weight);
}

/**
 * Utility class to keep track of listeners on HTMLElements
 */
export class DOMListenerHandler {
    private idCounter: number = 1;
    private readonly listeners: Map<
        number,
        [
            HTMLElement,
            keyof HTMLElementEventMap,
            (this: HTMLElement, ev: HTMLElementEventMap[keyof HTMLElementEventMap]) => any
        ]
    > = new Map();

    public add<K extends keyof HTMLElementEventMap>(
        element: HTMLElement | null | undefined,
        type: K,
        callbackfn: (this: HTMLElement, ev: HTMLElementEventMap[K]) => any
    ): number {
        if (element === null || element === undefined) {
            return 0;
        }
        const id = this.idCounter++;
        this.listeners.set(id, [
            element,
            type,
            callbackfn as (
                this: HTMLElement,
                ev: HTMLElementEventMap[keyof HTMLElementEventMap]
            ) => any
        ]);
        element.addEventListener(type, callbackfn);
        return id;
    }

    public remove(id: number): void {
        const listener = this.listeners.get(id);
        if (!listener) return;
        this.listeners.delete(id);
        const [element, type, callbackfn] = listener;
        element.removeEventListener(type, callbackfn);
    }

    public removeAll(): void {
        for (const [element, type, callbackfn] of this.listeners.values()) {
            element.removeEventListener(type, callbackfn);
        }
        this.listeners.clear();
    }
}

/**
 * Cleanup canvas ctx state.
 * Does NOT change the save/restore stack!
 * Does NOT clear the image buffer!
 */
export function ctxCleanup(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    opts: {
        direction?: boolean;
        fillStyle?: boolean;
        filter?: boolean;
        font?: boolean;
        fontKerning?: boolean;
        fontStretch?: boolean;
        fontVariantCaps?: boolean;
        globalAlpha?: boolean;
        globalCompositeOperation?: boolean;
        imageSmoothingEnabled?: boolean;
        imageSmoothingQuality?: boolean;
        lang?: boolean;
        letterSpacing?: boolean;
        lineCap?: boolean;
        lineDashOffset?: boolean;
        lineJoin?: boolean;
        lineWidth?: boolean;
        miterLimit?: boolean;
        shadowBlur?: boolean;
        shadowColor?: boolean;
        shadowOffset?: boolean;
        strokeStyle?: boolean;
        textAlign?: boolean;
        textBaseline?: boolean;
        textRendering?: boolean;
        wordSpacing?: boolean;

        transform?: boolean;
        path?: boolean;
        lineDash?: boolean;
    } = {}
): void {
    if (opts.direction ?? true) ctx.direction = 'inherit';
    if (opts.fillStyle ?? true) ctx.fillStyle = 'black';
    if (opts.filter ?? true) ctx.filter = 'none';
    if (opts.font ?? true) ctx.font = '10px sans-serif';
    if (opts.fontStretch ?? true) ctx.fontStretch = 'normal';
    if (opts.fontVariantCaps ?? true) ctx.fontVariantCaps = 'normal';
    if (opts.globalAlpha ?? true) ctx.globalAlpha = 1;
    if (opts.globalCompositeOperation ?? true) ctx.globalCompositeOperation = 'source-over';
    if (opts.imageSmoothingEnabled ?? true) ctx.imageSmoothingEnabled = true;
    if (opts.imageSmoothingQuality ?? true) ctx.imageSmoothingQuality = 'low';
    // @ts-ignore
    if (opts.lang ?? true) ctx.lang = 'inherit';
    if (opts.letterSpacing ?? true) ctx.letterSpacing = '0px';
    if (opts.lineCap ?? true) ctx.lineCap = 'butt';
    if (opts.lineDashOffset ?? true) ctx.lineDashOffset = 0;
    if (opts.lineJoin ?? true) ctx.lineJoin = 'miter';
    if (opts.lineWidth ?? true) ctx.lineWidth = 1.0;
    if (opts.miterLimit ?? true) ctx.miterLimit = 10;
    if (opts.shadowBlur ?? true) ctx.shadowBlur = 0;
    if (opts.shadowColor ?? true) ctx.shadowColor = 'transparent';
    if (opts.shadowOffset ?? true) {
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
    }
    if (opts.strokeStyle ?? true) ctx.strokeStyle = 'black';
    if (opts.textAlign ?? true) ctx.textAlign = 'start';
    if (opts.textBaseline ?? true) ctx.textBaseline = 'alphabetic';
    if (opts.textRendering ?? true) ctx.textRendering = 'auto';
    if (opts.wordSpacing ?? true) ctx.wordSpacing = '0px';

    if (opts.transform ?? true) ctx.resetTransform();
    if (opts.path ?? true) ctx.beginPath();
    if (opts.lineDash ?? true) ctx.setLineDash([]);
}
