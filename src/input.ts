// prettier-ignore
export type KeyCode =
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

export class Input<const Input extends string> {
    private destroyed: boolean = false;

    public readonly map: Partial<Record<KeyCode, Input>>;

    private readonly keysJustPressed: Set<KeyCode> = new Set();
    private readonly keys: Set<KeyCode> = new Set();
    private readonly keysJustReleased: Set<KeyCode> = new Set();

    private checkSet(set: Set<KeyCode>, input: Input): boolean {
        for (const _code in this.map) {
            const code = _code as KeyCode;
            if (this.map[code] == input && set.has(code)) {
                return true;
            }
        }
        return false;
    }

    public isPressed(input: Input): boolean {
        return this.checkSet(this.keys, input);
    }

    public justPressed(input: Input): boolean {
        return this.checkSet(this.keysJustPressed, input);
    }

    public justReleased(input: Input): boolean {
        return this.checkSet(this.keysJustReleased, input);
    }

    public update(): void {
        this.keysJustPressed.clear();
        this.keysJustReleased.clear();
    }

    public readonly keyElement: HTMLElement | null;
    private readonly keyDownEventListener?: (ev: KeyboardEvent) => void;
    private readonly keyUpEventListener?: (ev: KeyboardEvent) => void;

    public constructor(
        opts: {
            keyElement?: HTMLElement;
        },
        map: Partial<Record<KeyCode, Input>>
    ) {
        // Using 'self' for event listeners because they overwrite 'this' to mean the HTMLElement.
        const self = this;

        this.map = map;

        this.keyElement = opts.keyElement ?? null;

        if (this.keyElement) {
            this.keyDownEventListener = (ev) => {
                const code = ev.code as KeyCode;
                if (code.length == 0) return;
                // No repeat keys
                if (!self.keys.has(code)) {
                    self.keysJustPressed.add(code);
                }
                self.keys.add(code);
            };

            this.keyUpEventListener = (ev) => {
                const code = ev.code as KeyCode;
                self.keys.delete(code);
                self.keysJustReleased.add(code);
            };

            this.keyElement.addEventListener('keydown', this.keyDownEventListener);
            this.keyElement.addEventListener('keyup', this.keyUpEventListener);
        }
    }

    public destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;

        if (this.keyElement) {
            if (this.keyDownEventListener) {
                this.keyElement.removeEventListener('keydown', this.keyDownEventListener);
            }
            if (this.keyUpEventListener) {
                this.keyElement.removeEventListener('keyup', this.keyUpEventListener);
            }
        }
    }
}
