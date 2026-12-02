import { ECS, indexNumberArrayLerped, mapRange } from './index.ts';

function now(): number {
    return performance.now() / 1000;
}

export class FrameInfo {
    private readonly maxDt: number;
    private readonly zeroizeMaxDt: boolean;
    private readonly fromTime: number = 1;
    public constructor(
        opts: {
            /** Clamp delta time */
            maxDt?: number;
            /** 0dt instead of maxDt */
            zeroizeMaxDt?: boolean;
        } = {}
    ) {
        this.maxDt = opts.maxDt ?? 1 / 30;
        this.zeroizeMaxDt = opts.zeroizeMaxDt ?? true;
    }

    private _now: number = now();
    public get now(): number {
        return this._now;
    }

    private _dt: number = 0;
    public get dt(): number {
        return this._dt;
    }

    private readonly frameTimes: number[] = [];
    private readonly frameDts: number[] = [];

    public startFrame(): void {
        const last = this._now;
        this._now = now();
        const dt = this._now - last;
        if (dt <= this.maxDt) {
            this._dt = dt;
        } else {
            this._dt = this.zeroizeMaxDt ? 0 : this.maxDt;
        }

        const from = this._now - this.fromTime;
        while (this.frameTimes.length > 0 && this.frameTimes[0]! <= from) {
            this.frameTimes.shift();
            this.frameDts.shift();
        }
        this.frameTimes.push(this._now);
        this.frameDts.push(dt);
    }

    /**
     * Display frame info.
     * Will take up 2x1 area.
     * @param autoPosition Automatically transforms ctx to display at top right of canvas.
     */
    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        autoPosition: boolean = true
    ): void {
        ctx.save();

        if (autoPosition) {
            const scale = Math.min(Math.min(ctx.canvas.width / 2, ctx.canvas.height) / 4, 192);
            ctx.resetTransform();
            ctx.translate(ctx.canvas.width - scale * 2, 0);
            ctx.scale(scale, scale);
        }

        const sorted = this.frameDts.toSorted((a, b) => a - b);
        const p95 = indexNumberArrayLerped(sorted, 0.95);
        const p99 = indexNumberArrayLerped(sorted, 0.99);

        const min = 0;
        const max = Math.max(p95 * 1.1, 1 / 30);

        ctx.lineWidth = 0.01;

        const fpsLines = [30, 60, 144, 240];
        for (const fpsLine of fpsLines) {
            ctx.strokeStyle = '#0000FF';
            const y = mapRange(1 / fpsLine, min, max, 1, 0);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(2, y);
            ctx.stroke();
        }

        ctx.strokeStyle = '#FFFF00';
        ctx.beginPath();
        for (let i = 0; i < this.frameDts.length; i++) {
            const dt = this.frameDts[i]!;
            ctx[i == 0 ? 'moveTo' : 'lineTo'](
                (i / this.frameDts.length) * 2,
                mapRange(dt, min, max, 1, 0)
            );
        }
        ctx.stroke();

        ctx.fillStyle = '#FFFF00';
        ctx.scale(0.01, 0.01);
        ctx.translate(0, 10);
        ctx.fillText(`p95: ${(p95 * 1000).toFixed(1)}ms`, 0, 0);
        ctx.translate(0, 10);
        ctx.fillText(`p99: ${(p99 * 1000).toFixed(1)}ms`, 0, 0);

        ctx.restore();
    }

    public static readonly SYSTEM_FRAME_INFO = new ECS.System([FrameInfo], (frameInfo) => {
        frameInfo.startFrame();
    });
}
