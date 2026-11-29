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
              level: 'error' | 'warn' | 'log' | 'debug' | 'info';
              values: any[];
              time: Date;
              stack?: string;
          };
</script>

<script lang="ts">
    import { onMount } from 'svelte';
    import * as smolge from 'smolge';

    let executing = $state(false);

    onMount(() => {
        parent.postMessage({ type: 'ready' }, '*');

        window.console = new Proxy(window.console, {
            get(target, prop, reciever) {
                const value = Reflect.get(target, prop, reciever);

                if (typeof value !== 'function') return value;

                // TODO: Proxy for console.assert
                // TODO: Proxy for console.clear
                // TODO: Proxy for console.count
                // TODO: Proxy for console.countReset
                // TODO: Proxy for console.dir
                // TODO: Proxy for console.dirxml
                // TODO: Proxy for console.group
                // TODO: Proxy for console.groupCollapsed
                // TODO: Proxy for console.groupEnd
                // TODO: Proxy for console.table
                // TODO: Proxy for console.time
                // TODO: Proxy for console.timeEnd
                // TODO: Proxy for console.timeLog
                // TODO: Proxy for console.timeStamp
                // TODO: Proxy for console.trace

                if (['error', 'warn', 'log', 'debug', 'info'].some((level) => prop === level)) {
                    return (...args: any[]): any => {
                        parent.postMessage({
                            type: 'console',
                            level: prop,
                            values: args,
                            time: new Date()
                        });

                        return value.apply(target, args);
                    };
                }

                return value;
            }
        });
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
