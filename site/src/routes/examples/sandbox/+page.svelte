<script lang="ts" module>
    export type ToSandbox = {
        type: 'code';
        code: string;
    };
    export type FromSandbox =
        | {
              type: 'init';
          }
        | {
              type: 'error';
              error: any;
          };
</script>

<script lang="ts">
    import { onMount } from 'svelte';
    import * as smolge from 'smolge';

    onMount(() => {
        parent.postMessage({ type: 'init' }, '*');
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
    onmessage={(ev) => {
        const data: ToSandbox = ev.data;
        if (data.type != 'code') return;
        const fn = new Function('exports', 'require', data.code);
        try {
            fn({}, require);
        } catch (err) {
            parent.postMessage({ type: 'error', error: err }, '*');
        }
    }}
/>

<canvas class="h-screen w-screen"></canvas>
