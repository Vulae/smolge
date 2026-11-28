<script lang="ts">
    import {
        EditorView,
        keymap,
        drawSelection,
        lineNumbers,
        highlightActiveLine,
        highlightActiveLineGutter,
        highlightTrailingWhitespace,
        tooltips
    } from '@codemirror/view';
    import {
        defaultKeymap,
        history,
        historyKeymap,
        indentWithTab,
        lineComment
    } from '@codemirror/commands';
    import { bracketMatching, codeFolding, foldGutter, foldKeymap } from '@codemirror/language';
    import { javascript } from '@codemirror/lang-javascript';
    import { oneDark } from '@codemirror/theme-one-dark';
    import { onMount } from 'svelte';
    import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
    import { search, searchKeymap } from '@codemirror/search';
    import { linter, lintGutter } from '@codemirror/lint';
    import ts from 'typescript';
    import { type FromSandbox } from './sandbox/+page.svelte';

    import ExamplePlayerController from '../../../examples/PlayerController.ts?raw';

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
        view = new EditorView({
            doc: code,
            parent: element,
            extensions: [
                keymap.of([
                    ...defaultKeymap,
                    indentWithTab,
                    ...historyKeymap,
                    ...closeBracketsKeymap,
                    ...foldKeymap,
                    ...searchKeymap
                ]),
                oneDark,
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
                    (editor) => {
                        const text = editor.state.doc.toString();

                        const transpiled = ts.transpileModule(text, {
                            compilerOptions: {
                                target: ts.ScriptTarget.ESNext,
                                module: ts.ModuleKind.CommonJS,
                                esModuleInterop: true,
                                inlineSourceMap: true,
                                inlineSources: true
                            },
                            reportDiagnostics: true,
                            transformers: {
                                before: [
                                    (context) => (sourceFile) => {
                                        const visitor: ts.Visitor = (node) => {
                                            if (
                                                ts.isImportDeclaration(node) &&
                                                ts.isStringLiteral(node.moduleSpecifier) &&
                                                node.moduleSpecifier.text == 'smol-ecs-ts'
                                            ) {
                                                return undefined;
                                            }
                                            return ts.visitEachChild(node, visitor, context);
                                        };
                                        return ts.visitNode(sourceFile, visitor) as ts.SourceFile;
                                    }
                                ]
                            }
                        });

                        if ((transpiled.diagnostics || []).length == 0) {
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
                    },
                    {
                        delay: 1000
                    }
                ),
                javascript({ typescript: true })
            ]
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
    <iframe class="h-full w-full" bind:this={frame} src="/smol-ecs-ts/examples/sandbox"></iframe>
</div>
