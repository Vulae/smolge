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
    import * as ECS from 'smol-ecs-ts';

    onMount(() => {
        parent.postMessage({ type: 'init' }, '*');
    });
</script>

<svelte:window
    onmessage={(ev) => {
        const data: ToSandbox = ev.data;
        if (data.type != 'code') return;
        // @ts-ignore
        window.exports = {};
        // @ts-ignore
        window.ECS = ECS;
        try {
            // https://rolldown.rs/guide/troubleshooting#avoiding-direct-eval
            (0, eval)(data.code);
        } catch (err) {
            parent.postMessage({ type: 'error', error: err }, '*');
        }
    }}
/>

<canvas class="h-screen w-screen"></canvas>
