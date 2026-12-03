import { ctxCleanup, DOMListenerHandler } from './index.ts';

// prettier-ignore
type KeyCode =
    | 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7' | 'F8' | 'F9' | 'F10' | 'F11' | 'F12' | 'F13' | 'F14' | 'F15' | 'F16' | 'F17' | 'F18' | 'F19' | 'F20' | 'F21' | 'F22' | 'F23' | 'F24'
    | 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'
    | 'Escape' | 'Backspace' | 'Tab' | 'Enter' | 'CapsLock' | 'Pause' | 'ScrollLock' | 'PrintScreen' | 'PageUp' | 'PageDown' | 'End' | 'Insert' | 'Delete'
    | 'AltLeft' | 'AltRight' | 'ControLeft' | 'ControlRight' | 'ShiftLeft' | 'ShiftRight' | 'MetaLeft' | 'MetaRight'
    | 'Space'
    | 'Semicolon' | 'Comma' | 'Period' | 'Quote' | 'Backquote' | 'Backslash' | 'Slash' | 'Equal' | 'Minus' | 'Plus'
    | 'Digit0' | 'Digit1' | 'Digit2' | 'Digit3' | 'Digit4' | 'Digit5' | 'Digit6' | 'Digit7' | 'Digit8' | 'Digit9'
    | 'KeyA' | 'KeyB' | 'KeyC' | 'KeyD' | 'KeyE' | 'KeyF' | 'KeyG' | 'KeyH' | 'KeyI' | 'KeyJ' | 'KeyK' | 'KeyL' | 'KeyM' | 'KeyN' | 'KeyO' | 'KeyP' | 'KeyQ' | 'KeyR' | 'KeyS' | 'KeyT' | 'KeyU' | 'KeyV' | 'KeyW' | 'KeyX' | 'KeyY' | 'KeyZ'
    | 'NumpadSubtract' | 'NumpadAdd' | 'NumpadDecimal' | 'NumpadEqual' | 'NumpadEnter' | 'NumpadDivide' | 'NumpadMultiply'
    | 'Numpad0' | 'Numpad1' | 'Numpad2' | 'Numpad3' | 'Numpad4' | 'Numpad5' | 'Numpad6' | 'Numpad7' | 'Numpad8' | 'Numpad9';

type MouseCode = 'MousePrimary' | 'MouseAuxilary' | 'MouseSecondary';
const MOUSE_CODES: MouseCode[] = ['MousePrimary', 'MouseAuxilary', 'MouseSecondary'];
function mapMouseCode(button: number): MouseCode | null {
    switch (button) {
        case 0:
            return 'MousePrimary';
        case 1:
            return 'MouseAuxilary';
        case 2:
            return 'MouseSecondary';
        default:
            return null;
    }
}

export type InputCode = KeyCode | MouseCode;

export class Input<const Input extends string> {
    private destroyed: boolean = false;

    private readonly elementEventHandler = new DOMListenerHandler();

    public readonly keyElement: HTMLElement | null;
    public readonly pointerElement: HTMLElement | null;

    public readonly map: Partial<Record<InputCode, Input>>;

    private readonly inputsJustPressedAcc: Set<InputCode> = new Set();
    private readonly inputsJustReleasedAcc: Set<InputCode> = new Set();

    private readonly inputsJustPressed: Set<InputCode> = new Set();
    private readonly inputs: Set<InputCode> = new Set();
    private readonly inputsJustReleased: Set<InputCode> = new Set();

    private checkSet(set: Set<InputCode>, input: Input): boolean {
        for (const _code in this.map) {
            const code = _code as InputCode;
            if (this.map[code] == input && set.has(code)) {
                return true;
            }
        }
        return false;
    }

    public isPressed(input: Input): boolean {
        return this.checkSet(this.inputs, input);
    }

    public justPressed(input: Input): boolean {
        return this.checkSet(this.inputsJustPressed, input);
    }

    public justReleased(input: Input): boolean {
        return this.checkSet(this.inputsJustReleased, input);
    }

    private justPointerLocked: boolean = false;

    public requestPointerLock(): void {
        if (!this.pointerElement) return;
        this.pointerElement.requestPointerLock();
        this.justPointerLocked = true;
    }

    public releasePointerLock(): void {
        if (!this.pointerElement) return;
        if (this.pointerElement.ownerDocument.pointerLockElement !== this.pointerElement) return;
        this.pointerElement.ownerDocument.exitPointerLock();
    }

    public isPointerLocked(): boolean {
        if (!this.pointerElement) return false;
        return this.pointerElement.ownerDocument.pointerLockElement === this.pointerElement;
    }

    private _hasPointer: boolean = false;
    public get hasPointer(): boolean {
        return this._hasPointer;
    }

    private _x: number = 0;
    private _y: number = 0;
    public get x(): number {
        return this._x;
    }
    public get y(): number {
        return this._y;
    }

    private dxAcc: number = 0;
    private dyAcc: number = 0;

    private _dx: number = 0;
    private _dy: number = 0;
    public get dx(): number {
        return this._dx;
    }
    public get dy(): number {
        return this._dy;
    }

    public update(): void {
        this.inputsJustPressed.clear();
        for (const input of this.inputsJustPressedAcc) {
            this.inputsJustPressed.add(input);
        }
        this.inputsJustPressedAcc.clear();
        this.inputsJustReleased.clear();
        for (const input of this.inputsJustReleasedAcc) {
            this.inputsJustReleased.add(input);
        }
        this.inputsJustReleasedAcc.clear();

        // Fix for a bug causing Dx/Dy being super weird on start of pointer lock.
        if (this.justPointerLocked) {
            if (this.isPointerLocked()) {
                this.justPointerLocked = false;
            }
            this.dxAcc = 0;
            this.dyAcc = 0;
        }
        this._dx = this.dxAcc;
        this._dy = this.dyAcc;
        this.dxAcc = 0;
        this.dyAcc = 0;
    }

    public constructor(
        opts: {
            keyElement?: HTMLElement;
            pointerElement?: HTMLElement;
            pointerElementAllowContextMenu?: boolean;
            autoRequestPointerLock?: boolean;
        },
        map: Partial<Record<InputCode, Input>>
    ) {
        // Using 'self' for event listeners because they overwrite 'this' to mean the HTMLElement.
        const self = this;

        this.map = map;

        this.keyElement = opts.keyElement ?? null;
        this.pointerElement = opts.pointerElement ?? null;

        this.elementEventHandler.add(this.keyElement, 'keydown', (ev) => {
            const code = ev.code as KeyCode;
            if (code.length == 0) return;
            if (code in this.map) {
                ev.preventDefault();
            }
            // No repeat keys
            if (!self.inputs.has(code)) {
                self.inputsJustPressedAcc.add(code);
            }
            self.inputs.add(code);
        });
        this.elementEventHandler.add(this.keyElement, 'keyup', (ev) => {
            const code = ev.code as KeyCode;
            if (self.inputs.delete(code)) {
                self.inputsJustReleasedAcc.add(code);
            }
        });

        const autoRequestPointerLock = opts.autoRequestPointerLock ?? false;

        this.elementEventHandler.add(this.pointerElement, 'mousedown', (ev) => {
            this._hasPointer = true;
            const code = mapMouseCode(ev.button);
            if (code === null) return;
            if (autoRequestPointerLock && code === 'MousePrimary' && !self.isPointerLocked()) {
                self.requestPointerLock();
            }
            self.inputsJustPressedAcc.add(code);
            self.inputs.add(code);
        });
        this.elementEventHandler.add(this.pointerElement, 'mouseup', (ev) => {
            const code = mapMouseCode(ev.button);
            if (code === null) return;
            if (self.inputs.delete(code)) {
                self.inputsJustReleasedAcc.add(code);
            }
        });
        self.elementEventHandler.add(this.pointerElement, 'mouseenter', () => {
            this._hasPointer = true;
        });
        this.elementEventHandler.add(this.pointerElement, 'mouseleave', () => {
            self._hasPointer = false;
            for (const code of MOUSE_CODES) {
                if (self.inputs.delete(code)) {
                    self.inputsJustReleasedAcc.add(code);
                }
            }
        });
        this.elementEventHandler.add(this.pointerElement, 'mousemove', (ev) => {
            self._hasPointer = true;
            // TODO: Is this position correct? It should be relative to this.pointerElement
            self._x = ev.offsetX;
            self._y = ev.offsetY;
            // FIXME: For some reason ev.movement is wayyy wrong if pointer locked or not.
            // I tried changing { unadjustedMovement } but that doesn't make a difference.
            // Only wrong on firefox too, chromium is just fine.
            self.dxAcc += ev.movementX;
            self.dyAcc += ev.movementY;
        });
        if (!(opts.pointerElementAllowContextMenu ?? false)) {
            this.elementEventHandler.add(this.pointerElement, 'contextmenu', (ev) => {
                ev.preventDefault();
            });
        }
    }

    public destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;
        this.elementEventHandler.removeAll();
    }

    /**
     * Display input info.
     * Will take up area a width of 1, and height depending on the amount of inputs.
     * @param autoPosition Automatically transforms ctx to display at bottom left of canvas.
     */
    public render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        autoPosition: boolean = true
    ): void {
        ctx.save();

        ctxCleanup(ctx, { transform: false });

        if (autoPosition) {
            const scale = Math.min(Math.min(ctx.canvas.width, ctx.canvas.height) / 4, 128);
            ctx.resetTransform();
            ctx.translate(0, ctx.canvas.height);
            ctx.scale(scale, scale);
        }

        const inputs = new Set(Object.values(this.map).flat().toReversed()) as Set<Input>;

        ctx.scale(0.01, 0.01);
        ctx.translate(0, -2);

        ctx.fillStyle = 'white';
        ctx.fillText(`dx: ${this.dx}`, 0, 0);
        ctx.fillText(`dy: ${this.dy}`, 50, 0);
        ctx.translate(0, -10);
        ctx.fillText(`x: ${this.x}`, 0, 0);
        ctx.fillText(`y: ${this.y}`, 50, 0);
        ctx.translate(0, -10);
        ctx.fillStyle = this.isPointerLocked() ? 'white' : 'gray';
        ctx.fillText('LOCKED', 0, 0);
        ctx.fillStyle = this.hasPointer ? 'white' : 'gray';
        ctx.fillText('POINTER', 50, 0);
        ctx.translate(0, -10);

        for (const input of inputs) {
            if (this.justPressed(input)) {
                ctx.fillStyle = 'green';
            } else if (this.justReleased(input)) {
                ctx.fillStyle = 'red';
            } else if (this.isPressed(input)) {
                ctx.fillStyle = 'white';
            } else {
                ctx.fillStyle = 'gray';
            }
            ctx.fillText(input, 0, 0);
            ctx.translate(0, -10);
        }

        ctx.restore();
    }
}
