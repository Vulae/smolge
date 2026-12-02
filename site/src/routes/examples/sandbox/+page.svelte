<script lang="ts" module>
    export type ToSandbox = {
        type: 'start_execution';
        code: string;
    };
    export type FromSandbox =
        | {
              type: 'ready';
          }
        | {
              type: 'console';
              id: number;
              message: ConsoleMessage;
              time: Date;
          };
</script>

<script lang="ts">
    import { onMount } from 'svelte';
    import * as smolge from 'smolge';
    import { createConsoleProxy, type ConsoleMessage } from './consoleProxy';

    let executing = $state(false);

    /** Clone & sanitize for sending */
    function clone(value: any, seen: WeakSet<any> = new WeakSet(), depth: number = 0): any {
        const MAX_DEPTH: number = 100;
        if (depth > MAX_DEPTH) {
            return '<max depth exceeded>';
        }

        if (
            value === null ||
            typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean' ||
            typeof value === 'undefined' ||
            typeof value === 'bigint' ||
            value instanceof Date ||
            value instanceof ArrayBuffer ||
            ArrayBuffer.isView(value)
        ) {
            return value;
        }

        if (typeof value === 'symbol') {
            return value.description ? `<symbol: ${value.description}>` : '<symbol>';
        }

        if (typeof value === 'function') {
            return value.name ? `<function: ${value.name}>` : '<anonymous function>';
        }

        if (value instanceof Promise || value instanceof WeakMap || value instanceof WeakSet) {
            const name = value.constructor?.name;
            return name ? `<object: ${name}>` : `<object>`;
        }

        if(value instanceof Event) {
            // TODO: Display data!
            return `<event: ${value.type}>`;
        }

        if (value instanceof Element) {
            return `<element: ${value.tagName}>`;
        }
        if (value instanceof Node) {
            return `<element: ${value.nodeType}>`;
        }
        if (value instanceof Window) {
            return `<window>`;
        }

        if (typeof value === 'object') {
            if (seen.has(value)) {
                return '<circular reference>';
            }
            seen.add(value);
        }

        if (Array.isArray(value)) {
            return value.map((item) => clone(item, seen, depth + 1));
        }

        if (value instanceof Map) {
            const cloned = new Map();
            for (const [k, v] of value.entries()) {
                cloned.set(clone(k, seen, depth + 1), clone(v, seen, depth + 1));
            }
            return cloned;
        }

        if (value instanceof Set) {
            const cloned = new Set();
            for (const item of value) {
                cloned.add(clone(item, seen, depth + 1));
            }
            return cloned;
        }

        const cloned: { [key: string]: any } = {};
        for (const _key of Reflect.ownKeys(value)) {
            const key = clone(_key, seen, depth + 1);
            try {
                cloned[key] = clone(value[key], seen, depth + 1);
            } catch (_err) {
                const err = _err as Error;
                cloned[key] = `<unreadable: ${err.message}>`;
            }
        }
        return cloned;
    }

    onMount(() => {
        parent.postMessage({ type: 'ready' }, '*');

        // @ts-ignore
        if (window.__rawConsole === undefined) {
            // @ts-ignore
            window.__rawConsole = window.console;
        }

        // // TODO: Do something with WeakRef to remove unused messages.
        // const updateMessages: Set<{
        //     message: ConsoleMessage;
        //     time: Date;
        //     id: number;
        // }> = new Set();

        // const updateMessagesInterval = setInterval(() => {
        //     for (const message of updateMessages) {
        //         parent.postMessage({
        //             type: 'console',
        //             id: message.id,
        //             message: clone(message.message),
        //             time: message.time
        //         });
        //     }
        // }, 1000);

        let consoleMessageIdCounter: number = 0;
        // @ts-ignore
        window.console = createConsoleProxy(window.__rawConsole, (message) => {
            const id = consoleMessageIdCounter++;
            const time = new Date();
            // if (
            //     message.type == 'log' ||
            //     message.type == 'info' ||
            //     message.type == 'debug' ||
            //     message.type == 'warn' ||
            //     message.type == 'error'
            // ) {
            //     if (message.data.some((v) => typeof v === 'object')) {
            //         updateMessages.add({
            //             message,
            //             time: new Date(),
            //             id: consoleMessageIdCounter
            //         });
            //     }
            // }
            parent.postMessage({
                type: 'console',
                id,
                message: clone(message),
                time
            });
        });

        // return () => {
        //     clearInterval(updateMessagesInterval);
        // };
    });

    function require(module: string) {
        if (module == 'smolge') {
            return smolge;
        } else {
            throw new Error(`Module does not exist "${module}"`);
        }
    }
</script>

<svelte:window
    onerror={(ev) => {
        // @ts-ignore
        const error = ev.error as Error;
        parent.postMessage(
            { type: 'console', level: 'error', values: [error], time: new Date() },
            '*'
        );
    }}
    onmessage={(ev) => {
        const data: ToSandbox = ev.data;
        if (data.type != 'start_execution') return;
        if (executing) {
            throw new Error('Execution has already started');
        }
        executing = true;
        const fn = new Function('exports', 'require', data.code);
        fn({}, require);
    }}
/>

<canvas class="h-screen w-screen"></canvas>
