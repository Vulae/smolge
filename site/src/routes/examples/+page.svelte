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

    $effect(() => {
        output;
        frame?.contentWindow?.location.reload();
    });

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
        if (data.type == 'init') {
            if (output.length == 0) return;
            frame.contentWindow.postMessage({
                type: 'code',
                code: output
            });
        } else if (data.type == 'error') {
            console.error(data.error);
        }
    }}
/>

<div class="grid h-screen max-h-screen w-screen max-w-full grid-cols-2">
    <div class="max-h-full overflow-y-scroll" bind:this={element}></div>
    <!-- svelte-ignore a11y_missing_attribute -->
    <iframe class="h-full w-full" bind:this={frame} src="/smolge/examples/sandbox"></iframe>
</div>
