type SpritesObj<S extends string> = {
    readonly [_ in S]: readonly [number, number, number, number];
};
type AnimationsObj<S extends string, A extends string> = { readonly [_ in A]: readonly S[] };

export type Sprites<Atlas extends TextureAtlas<string, any>> =
    Atlas extends TextureAtlas<infer Sprites> ? Sprites : never;
export type Animations<Atlas extends TextureAtlas<string, string>> =
    Atlas extends TextureAtlas<string, infer Animations> ? Animations : never;

type TextureAtlasSource = HTMLImageElement | HTMLCanvasElement | OffscreenCanvas;

export class TextureAtlas<const Sprites extends string, const Animations extends string = never> {
    public readonly sprites: SpritesObj<Sprites>;
    public readonly animations: AnimationsObj<Sprites, Animations>;

    public readonly packed: OffscreenCanvas | null = null;
    public readonly original: TextureAtlasSource;

    private load(): boolean {
        if (this.packed !== null) return true;
        if (
            this.original instanceof HTMLImageElement &&
            (!this.original.complete || this.original.naturalWidth === 0)
        ) {
            return false;
        }

        const UNOCCUPIED = Symbol('unoccupied');
        const OCCUPIED = Symbol('unoccupied');

        class Node {
            public readonly x: number;
            public readonly y: number;
            public readonly w: number;
            public readonly h: number;
            public state: typeof UNOCCUPIED | typeof OCCUPIED | [Node, Node] = UNOCCUPIED;

            public constructor(x: number, y: number, w: number, h: number) {
                this.x = x;
                this.y = y;
                this.w = w;
                this.h = h;
            }

            public insert(w: number, h: number): [number, number, number, number] | null {
                if (this.state === OCCUPIED) return null;

                if (this.w < w || this.h < h) {
                    return null;
                }

                if (this.state !== UNOCCUPIED) {
                    return this.state[0].insert(w, h) ?? this.state[1].insert(w, h);
                }

                if (this.w == w && this.h == h) {
                    this.state = OCCUPIED;
                    return [this.x, this.y, this.w, this.h];
                }

                if (this.w - w > this.h - h) {
                    this.state = [
                        new Node(this.x, this.y, w, this.h),
                        new Node(this.x + w, this.y, this.w - w, this.h)
                    ];
                } else {
                    this.state = [
                        new Node(this.x, this.y, this.w, h),
                        new Node(this.x, this.y + h, this.w, this.h - h)
                    ];
                }

                return this.state[0].insert(w, h);
            }
        }

        function pack(
            textures: SpritesObj<Sprites>,
            pad: boolean,
            size: number
        ): SpritesObj<Sprites> | null {
            const pad1 = pad ? 1 : 0;
            const pad2 = pad ? 2 : 0;
            const root = new Node(0, 0, size, size);
            const packed: { [_ in Sprites]?: [number, number, number, number] } = {};
            for (const texture in textures) {
                const [_x, _y, w, h] = textures[texture];
                const inserted = root.insert(w + pad2, h + pad2);
                if (inserted === null) return null;
                const [ax, ay, aw, ah] = inserted;
                packed[texture] = [ax + pad1, ay + pad1, aw - pad2, ah - pad2];
            }
            return packed as SpritesObj<Sprites>;
        }

        function packSized(
            textures: SpritesObj<Sprites>,
            pad: boolean
        ): [number, SpritesObj<Sprites>] {
            let size = 64;
            while (size <= 8192) {
                const packed = pack(textures, pad, size);
                if (packed !== null) return [size, packed];
                size *= 2;
            }
            throw new Error('Failed to pack atlas into a reasonable size');
        }

        const [size, packedSprites] = packSized(this.sprites, true);

        const canvas = new OffscreenCanvas(size, size);
        const ctx = canvas.getContext('2d')!;
        if (!ctx) {
            throw new Error(
                'Canvas rendering context 2d not supported for your browser or machine.'
            );
        }

        ctx.imageSmoothingEnabled = false;

        for (const sprite in packedSprites) {
            const [ox, oy, ow, oh] = this.sprites[sprite];
            const [px, py, pw, ph] = packedSprites[sprite];
            if (ow != pw || oh != ph) {
                throw new Error('unreachable');
            }
            ctx.drawImage(this.original, ox, oy, ow, oh, px, py, pw, ph);
        }

        // @ts-ignore
        this.sprites = packedSprites;
        // @ts-ignore
        this.packed = canvas;

        return true;
    }

    public constructor(
        image: TextureAtlasSource | string,
        sprites: SpritesObj<Sprites>,
        animations?: AnimationsObj<Sprites, Animations>
    ) {
        if (typeof image === 'string') {
            this.original = new Image();
            this.original.src = image;
        } else {
            this.original = image;
        }
        if (this.original instanceof HTMLImageElement) {
            this.original.loading = 'eager';
        }

        this.sprites = sprites;
        this.animations = animations ?? ({} as AnimationsObj<Sprites, Animations>);
    }

    public sprite(
        ctx: CanvasDrawImage,
        sprite: Sprites,
        x: number = 0,
        y: number = 0,
        w: number = 1,
        h: number = 1
    ): void {
        if (!this.load()) return;
        const [sx, sy, sw, sh] = this.sprites[sprite];
        ctx.drawImage(this.packed!, sx, sy, sw, sh, x, y, w, h);
    }

    public animation(
        ctx: CanvasDrawImage,
        animation: Animations,
        t: number,
        x: number = 0,
        y: number = 0,
        w: number = 1,
        h: number = 1
    ) {
        const sprites = this.animations[animation];
        t = Math.min(Math.max(t, 0), 1);
        const sprite = sprites[Math.min(Math.floor(t * sprites.length), sprites.length - 1)]!;
        this.sprite(ctx, sprite, x, y, w, h);
    }
}

export const DEBUG_ATLAS = new TextureAtlas(
    // base64 -w0 src/DEBUG_ATLAS.png | awk '{print "data:image/png;base64," $0}' | wl-copy
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAAXNSR0IArs4c6QAAAxtJREFUeJzt3NF2gyAMgGHo6fu/srtZd5QKBEiAmf+72lkRUEIUyxZDCEcoOMofhxhiLBbA1l6rO4C1CADnCADnCADnCADnCADnCADn3oJ1/qSuYAUygHMEgHMEgHMEgHMEgHMEgHMEgHPZRf5xHJcXBDHef++flmvuQKbec92lMrVjJe149k5/kRvQkcHAvi63AMlsHp3xUud2ZrXp0V8AtFxkBuQ5XiH0DahlENzVTdDZYBXgXFw9s9KHylp/Wsu3tu8NGcC5rQJgp1WIF1sFAOaLIfTPqhjj8DPE5x7cWk/t3s2bQBkygHOvEPpmh+aM2u09hCd/GaBlQEmnz3G5BUgGVnvwR2YyWWDc17eBuYcyZv0zfQXAbFb7ASCT3Q+Qe+V6Nxi9A2SdwnuXmG71vImzuoeP7gdgP4HMZT+A9CGQC/owIzPMIgNo7AcgA8jwJtC5tzT1p6xuBbn+fNrr3Q+QK+d9hbF8GaihNohWW9qfYKtbQC0b8QCq7xEZoJbeCZqKHVYB2tvSWQXIbHULwEK9M1AjA1jsByADyFz2A0hTq/el06Mdv1p+r91Wy/GSz8gAecv/PHyUtF9kLaCVRopenSFQln0RlN5DZ6dQzTYlddUCtbUvrfV9yltf57Sd2/cA2g97rTReMlnUNYNlP+/q/oo2zZnQE9Xn9jUzQK1O64dGSf0W516rO/svYs6Fzj/PilDNC9DTf83zlNZldZ1L1/X2X8TUNn5aBIFl9Kd1lvqvfZ6t51Vrf+Q9zV377/OHtYclSZkeacdbZ0zPQJXO4/xWdOR8e4N6ZvuqfxkkGYj/8jA2mglGM9qs9tX2A0giNlcm/R6i9YJJy/ek456ZqHU7m9G+aG3c2/D5+NYn8VlPwdrHWpzDXQbIvUcolbmjuh8gl7akF2XFU7CEtF9WATza52K50oetGSA9rrdTmhdyVl3ag1+bAJIMUCr/YbIjqLaMlB6vcSEt6hot82/k1pazjgcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC29wNAzSiqhDdX/AAAAABJRU5ErkJggg==',
    {
        null: [0, 0, 16, 16],
        empty: [16, 0, 16, 16],
        circle: [0, 16, 16, 16],
        square: [16, 16, 16, 16],
        triangle: [32, 16, 16, 16],
        plus: [48, 16, 16, 16],
        circle_outline: [0, 32, 16, 16],
        square_outline: [16, 32, 16, 16],
        triangle_outline: [32, 32, 16, 16],
        plus_outline: [48, 32, 16, 16],
        arrow_up: [0, 48, 16, 16],
        arrow_down: [16, 48, 16, 16],
        arrow_left: [32, 48, 16, 16],
        arrow_right: [48, 48, 16, 16],
        arrow_up_left: [64, 48, 16, 16],
        arrow_up_right: [80, 48, 16, 16],
        arrow_down_left: [96, 48, 16, 16],
        arrow_down_right: [112, 48, 16, 16]
    }
);
