export function lerp(v0: number, v1: number, t: number): number {
    return v0 + t * (v1 - v0);
}

export function lerpPrecise(v0: number, v1: number, t: number): number {
    return (1 - t) * v0 + t * v1;
}

export function lerpClamped(v0: number, v1: number, t: number): number {
    if (t <= 0) return v0;
    if (t >= 1) return v1;
    return (1 - t) * v0 + t * v1;
}

export function clamp(v: number, min: number, max: number): number {
    return v < min ? min : v > max ? max : v;
}

export function clampNormal(v: number): number {
    return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Map value x from range [a, b] to range [c, d]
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
