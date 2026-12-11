<script lang="ts">
    import {
        drawSelection,
        EditorView,
        highlightActiveLine,
        highlightActiveLineGutter,
        highlightTrailingWhitespace,
        keymap,
        lineNumbers,
        tooltips
    } from '@codemirror/view';
    import { onMount } from 'svelte';
    import ts from 'typescript';
    import prettier from 'prettier';
    import * as prettierPluginTypescript from 'prettier/plugins/typescript';
    import * as prettierPluginEstree from 'prettier/plugins/estree';
    import prettierConfig from '../../../../prettier.config.js';
    import { oneDark } from '@codemirror/theme-one-dark';
    import { bracketMatching, codeFolding, foldGutter, foldKeymap } from '@codemirror/language';
    import {
        autocompletion,
        closeBrackets,
        closeBracketsKeymap,
        CompletionContext,
        type CompletionResult
    } from '@codemirror/autocomplete';
    import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
    import { search, searchKeymap } from '@codemirror/search';
    import { linter, lintGutter } from '@codemirror/lint';
    import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
    import type { ChangeSpec } from '@codemirror/state';
    import { type FromSandbox } from './sandbox/+page.svelte';
    import Console from './Console.svelte';

    import RAW_LibEs2025Full from './declarations/lib.es2025.full.d.ts?raw';
    import RAW_Smolge from './declarations/smolge.d.mts?raw';

    import ExamplePlayerControllerEcs from '../../../examples/PlayerControllerEcs.ts?raw';
    import ExamplePlayerController from '../../../examples/PlayerController.ts?raw';
    import ExamplePhysics from '../../../examples/Physics.ts?raw';
    import ExampleSuika from "../../../examples/Suika.ts?raw";

    const examples = {
        'Player Controller': ExamplePlayerController,
        'Player Controller - ECS': ExamplePlayerControllerEcs,
        Physics: ExamplePhysics,
        Suika: ExampleSuika,
        empty: "console.log('Hello, World!');\n"
    };
    let selectedExample: keyof typeof examples = $state('Physics');

    let element = $state<HTMLDivElement>();
    let frame = $state<HTMLIFrameElement>();
    let output = $state<string>('');
    let view = $state<EditorView>();
    let consoleElem = $state<Console>();

    const indexFile: { text: string; version: number } = {
        text: '',
        version: 1
    };
    const updateIndexFile = (text: string): void => {
        if (text == indexFile.text) return;
        indexFile.text = text;
        indexFile.version++;
    };

    const files: Map<string, { text: string; version: number }> = new Map([
        ['/lib.es2025.full.d.ts', { text: RAW_LibEs2025Full, version: 1 }],
        ['/smolge.d.ts', { text: RAW_Smolge, version: 1 }],
        ['/index.ts', indexFile]
    ]);

    const compilerOptions: ts.CompilerOptions = {
        target: ts.ScriptTarget.ES2025,
        module: ts.ModuleKind.CommonJS,
        baseUrl: '/',
        lib: ['lib.es2025.full.d.ts'],
        paths: {
            smolge: ['/smolge.d.ts']
        },
        strict: true,
        removeComments: true
        // inlineSourceMap: true,
        // inlineSources: true,
    };

    const host: ts.LanguageServiceHost = {
        getScriptFileNames: () => Array.from(files.keys()),
        getScriptVersion: (filename) => String(files.get(filename)?.version ?? 0),
        getScriptSnapshot: (filename) => {
            const file = files.get(filename);
            return file ? ts.ScriptSnapshot.fromString(file.text) : undefined;
        },
        getCurrentDirectory: () => '/',
        getCompilationSettings: () => compilerOptions,
        getDefaultLibFileName: () => '/lib.es2025.full.d.ts',
        fileExists: (filename) => files.has(filename),
        readFile: (filename) => files.get(filename)?.text
    };

    const service = ts.createLanguageService(host, ts.createDocumentRegistry());

    const transpile = (): void => {
        const emit = service.getEmitOutput('/index.ts');

        for (const file of emit.outputFiles) {
            if (file.name == '/index.js') {
                if (
                    emit.diagnostics.every((diag) => {
                        diag.category != ts.DiagnosticCategory.Error;
                    })
                ) {
                    if (output != file.text) {
                        output = file.text;
                    }
                }
            }
        }
    };

    const diagnostics = (): readonly ts.Diagnostic[] => {
        return [
            ...service.getSyntacticDiagnostics('/index.ts'),
            ...service.getSemanticDiagnostics('/index.ts'),
            ...service.getSuggestionDiagnostics('/index.ts')
        ];
    };

    // TODO: Actual diffing.
    function minimalChange(prev: string, next: string): ChangeSpec[] {
        if (prev === next) return [];

        let start = 0;
        const minLen = Math.min(prev.length, next.length);
        while (start < minLen && prev.charCodeAt(start) == next.charCodeAt(start)) {
            start++;
        }

        let endPrev = prev.length;
        let endNext = next.length;
        while (
            endPrev > start &&
            endNext > start &&
            prev.charCodeAt(endPrev - 1) == next.charCodeAt(endNext - 1)
        ) {
            endPrev--;
            endNext--;
        }

        return [
            {
                from: start,
                to: endPrev,
                insert: next.slice(start, endNext)
            }
        ];
    }

    onMount(() => {
        const code = examples[selectedExample];
        updateIndexFile(code);
        transpile();
        view = new EditorView({
            doc: code,
            parent: element!,
            extensions: [
                keymap.of([
                    ...defaultKeymap,
                    indentWithTab,
                    ...historyKeymap,
                    ...closeBracketsKeymap,
                    ...foldKeymap,
                    ...searchKeymap,
                    {
                        key: 'Mod-s',
                        preventDefault: true,
                        run: ({ state, dispatch }) => {
                            if (state.readOnly) return false;

                            const unformatted = state.doc.toString();

                            (async () => {
                                const formatted = await prettier.format(unformatted, {
                                    ...prettierConfig,
                                    plugins: [prettierPluginTypescript, prettierPluginEstree],
                                    parser: 'typescript'
                                });

                                const changes = minimalChange(unformatted, formatted);
                                if (changes.length > 0) {
                                    dispatch({
                                        changes,
                                        scrollIntoView: false
                                    });
                                }

                                updateIndexFile(formatted);
                                transpile();
                            })();

                            return true;
                        }
                    }
                ]),
                oneDark,
                EditorView.baseTheme({
                    '&.cm-editor': {
                        height: '100%'
                    }
                }),
                drawSelection(),
                lineNumbers(),
                highlightActiveLine(),
                highlightActiveLineGutter(),
                highlightTrailingWhitespace(),
                bracketMatching(),
                closeBrackets(),
                codeFolding(),
                foldGutter(),
                tooltips(),
                history(),
                search(),
                autocompletion(),
                lintGutter(),
                linter(
                    ({ state }) => {
                        updateIndexFile(state.doc.toString());
                        return diagnostics().map((diag) => {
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
                    },
                    {
                        delay: 250
                    }
                ),
                javascript({ typescript: true }),
                javascriptLanguage.data.of({
                    autocomplete: (ctx: CompletionContext): CompletionResult | null => {
                        const currentCode = ctx.state.doc.toString();
                        updateIndexFile(currentCode);

                        const word = ctx.matchBefore(/\w*/);
                        if (!word || (word.from == word.to && !ctx.explicit)) {
                            return null;
                        }

                        const completions = service.getCompletionsAtPosition(
                            '/index.ts',
                            ctx.pos,
                            {}
                        );
                        if (!completions) return null;

                        function mapTsKindToCodemirrorType(kind: ts.ScriptElementKind): string {
                            switch (kind) {
                                case ts.ScriptElementKind.memberFunctionElement:
                                case ts.ScriptElementKind.functionElement:
                                    return 'function';
                                case ts.ScriptElementKind.memberVariableElement:
                                case ts.ScriptElementKind.variableElement:
                                case ts.ScriptElementKind.constElement:
                                    return 'variable';
                                case ts.ScriptElementKind.interfaceElement:
                                case ts.ScriptElementKind.typeElement:
                                    return 'interface';
                                case ts.ScriptElementKind.classElement:
                                    return 'class';
                                case ts.ScriptElementKind.keyword:
                                    return 'keyword';
                                default:
                                    return 'property';
                            }
                        }

                        return {
                            from: word.from,
                            options: completions.entries.map((item) => ({
                                label: item.name,
                                type: mapTsKindToCodemirrorType(item.kind),
                                boost: item.sortText ? -Number(item.sortText) : 0
                            }))
                        };
                    }
                })
            ]
        });
        return () => {
            view?.destroy();
        };
    });
</script>

<svelte:head>
    <title>Smolge Examples</title>
</svelte:head>

<svelte:window
    onmessage={(ev) => {
        if (!frame || !frame.contentWindow) return;
        if (ev.source !== frame?.contentWindow) return;
        const data: FromSandbox = ev.data;
        if (data.type == 'ready') {
            frame.contentWindow.postMessage({
                type: 'start_execution',
                code: output
            });
        } else if (data.type == 'console') {
            consoleElem?.push(data.message);
        }
    }}
/>

<div class="grid h-screen max-h-screen w-screen max-w-full grid-cols-2">
    <div class="grid h-full max-h-screen grid-rows-[auto_1fr]">
        <div
            class="flex items-center gap-2 border-b border-mist-700 bg-mist-800 px-2 py-1 text-zinc-200"
        >
            {#snippet dot()}
                <span class="size-1.5 rounded-full bg-zinc-200"></span>
            {/snippet}
            <select
                name="keybinds"
                class="cursor-pointer rounded-sm border border-slate-950 bg-slate-900 px-2 py-1"
                onchange={(ev) => (ev.currentTarget.value = 'init')}
            >
                <option selected hidden value="init">Keybinds</option>
                <option>Ctrl + S : Run</option>
            </select>
            {@render dot()}
            <label>
                Example:
                <select
                    name="example"
                    bind:value={selectedExample}
                    onchange={() => {
                        const code = examples[selectedExample];
                        updateIndexFile(code);
                        transpile();
                        view?.dispatch({
                            changes: {
                                from: 0,
                                to: view.state.doc.length,
                                insert: code
                            }
                        });
                    }}
                    class="cursor-pointer rounded-sm border border-slate-950 bg-slate-900 px-2 py-1"
                >
                    {#each Object.keys(examples) as key (key)}
                        <option value={key}>{key}</option>
                    {/each}
                </select>
            </label>
        </div>
        <div class="overflow-hidden" bind:this={element}></div>
    </div>
    <div class="grid h-full max-h-screen grid-rows-2">
        {#key output}
            {#if output.length > 0}
                <iframe
                    title="sandbox"
                    class="h-full w-full"
                    bind:this={frame}
                    src="/smolge/examples/sandbox"
                ></iframe>
            {:else}
                <div></div>
            {/if}
        {/key}
        <Console bind:this={consoleElem} />
    </div>
</div>

<style>
    @reference "../layout.css";

    * {
        @apply scrollbar-thin scrollbar-thumb-mist-700 scrollbar-track-mist-950;
    }

    *::-webkit-scrollbar {
        @apply size-2;
    }

    *::-webkit-scrollbar-track {
        @apply bg-mist-950;
    }

    *::-webkit-scrollbar-thumb {
        @apply rounded-full border-2 border-mist-950 bg-mist-700;
    }

    *::-webkit-scrollbar-thumb:hover {
        @apply bg-mist-600;
    }
</style>
