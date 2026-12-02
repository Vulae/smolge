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
