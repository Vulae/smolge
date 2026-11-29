<script lang="ts">
    import { EditorView } from '@codemirror/view';
    import { onMount } from 'svelte';
    import ts from 'typescript';
    import prettier from 'prettier';
    import * as prettierPluginTypescript from 'prettier/plugins/typescript';
    import * as prettierPluginEstree from 'prettier/plugins/estree';
    import { type FromSandbox } from './sandbox/+page.svelte';
    import prettierConfig from '../../../../prettier.config.js';

    import ExamplePlayerController from '../../../examples/PlayerController.ts?raw';
    import { createEditor } from './editor.js';

    const code = ExamplePlayerController;

    let element = $state<HTMLDivElement>();
    let frame = $state<HTMLIFrameElement>();
    let output = $state<string>('');
    let view = $state<EditorView>();

    let logs: {
        level: 'error' | 'warn' | 'log' | 'debug' | 'info';
        values: any[];
        stack?: string;
    }[] = $state([]);

    function logAsText(values: any[]): string {
        let text = '';
        for (const value of values) {
            if (text.length > 0) {
                text += '\n';
            }
            text += String(value);
        }
        return text;
    }

    onMount(() => {
        view = createEditor({
            initialDoc: code,
            parent: element!,
            format: async (input) => {
                return await prettier.format(input, {
                    ...prettierConfig,
                    plugins: [prettierPluginTypescript, prettierPluginEstree],
                    parser: 'typescript'
                });
            },
            lint: (input) => {
                const transpiled = ts.transpileModule(input, {
                    compilerOptions: {
                        target: ts.ScriptTarget.ESNext,
                        module: ts.ModuleKind.CommonJS,
                        esModuleInterop: true,
                        inlineSourceMap: true,
                        inlineSources: true,
                        strict: true
                    },
                    reportDiagnostics: true
                });

                if (
                    (transpiled.diagnostics || []).every((diag) => {
                        diag.category != ts.DiagnosticCategory.Error;
                    })
                ) {
                    output = transpiled.outputText;
                }

                return (transpiled.diagnostics ?? []).map((diag) => {
                    return {
                        from: diag.start ?? 0,
                        to: (diag.start ?? 0) + (diag.length ?? 0),
                        severity: (
                            {
                                [ts.DiagnosticCategory.Warning]: 'warning',
                                [ts.DiagnosticCategory.Error]: 'error',
                                [ts.DiagnosticCategory.Suggestion]: 'hint',
                                [ts.DiagnosticCategory.Message]: 'info'
                            } as const
                        )[diag.category],
                        message: ts.flattenDiagnosticMessageText(diag.messageText, '\n')
                    };
                });
            }
        });
        return () => {
            view?.destroy();
        };
    });
</script>

<svelte:window
    onmessage={(ev) => {
        if (!frame || !frame.contentWindow) return;
        if (ev.source !== frame?.contentWindow) return;
        const data: FromSandbox = ev.data;
        if (data.type == 'ready') {
            if (output.length == 0) return;
            frame.contentWindow.postMessage({
                type: 'start_execution',
                code: output
            });
        } else if (data.type == 'console') {
            logs.push(data);
        }
    }}
/>

<div class="grid h-screen max-h-screen w-screen max-w-full grid-cols-2">
    <div class="max-h-full overflow-y-scroll" bind:this={element}></div>
    <div class="grid h-full max-h-screen grid-rows-2">
        {#key output}
            {#if output.length > 0}
                <iframe
                    title="sandbox"
                    class="h-full w-full"
                    bind:this={frame}
                    src="/smolge/examples/sandbox"
                ></iframe>
            {/if}
        {/key}
        <div class="max-h-full space-y-0.5 overflow-y-scroll bg-zinc-900 font-mono text-xs">
            <div
                class="border-b border-white bg-zinc-950 px-4 py-2 text-xl font-bold text-zinc-200"
            >
                CONSOLE
                <span class="float-right text-lg text-zinc-300">
                    {logs.length} logs
                </span>
            </div>
            {#each logs.toReversed() as log, i (i)}
                <div
                    class="border-t border-b p-2.5 text-zinc-200 {{
                        error: 'border-red-800',
                        warn: 'border-amber-800',
                        info: 'border-sky-800',
                        log: 'border-zinc-300',
                        debug: 'border-blue-800'
                    }[log.level]}"
                >
                    {logAsText(log.values)}
                    <span
                        class="float-right shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold {{
                            error: 'bg-red-900',
                            warn: 'bg-amber-900',
                            info: 'bg-sky-900',
                            log: 'bg-zinc-900',
                            debug: 'bg-blue-900'
                        }[log.level]}"
                    >
                        {log.level.toUpperCase()}
                    </span>
                </div>
            {/each}
        </div>
    </div>
</div>
