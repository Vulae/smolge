<script lang="ts">
    import { EditorView } from '@codemirror/view';
    import { onMount } from 'svelte';
    import ts from 'typescript';
    import prettier from 'prettier';
    import * as prettierPluginTypescript from 'prettier/plugins/typescript';
    import * as prettierPluginEstree from 'prettier/plugins/estree';
    import { type FromSandbox } from './sandbox/+page.svelte';
    import prettierConfig from '../../../../prettier.config.js';

    import RAW_LibEs2025Full from './declarations/lib.es2025.full.d.ts?raw';
    import RAW_Smolge from './declarations/smolge.d.mts?raw';

    import ExamplePlayerController from '../../../examples/PlayerController.ts?raw';
    import { createEditor } from './editor.js';
    import Console from './Console.svelte';

    const code = ExamplePlayerController;

    let element = $state<HTMLDivElement>();
    let frame = $state<HTMLIFrameElement>();
    let output = $state<string>('');
    let view = $state<EditorView>();
    let consoleElem = $state<Console>();

    const indexFile: { text: string; version: number } = {
        text: '',
        version: 1
    };

    const files: Map<string, { text: string; version: number }> = new Map([
        ['/lib.es2025.full.d.ts', { text: RAW_LibEs2025Full, version: 1 }],
        ['/smolge.d.ts', { text: RAW_Smolge, version: 1 }],
        ['/index.ts', indexFile]
    ]);

    const compilerOptions: ts.CompilerOptions = {
        target: ts.ScriptTarget.ESNext,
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

    const program = service.getProgram()!;
    const sf = program.getSourceFile('/lib.es2025.full.d.ts')!;

    const names = sf.statements
        .filter((s) => ts.isInterfaceDeclaration(s) || ts.isVariableStatement(s))
        .map((s) =>
            ts.isInterfaceDeclaration(s)
                ? s.name.text
                : s.declarationList.declarations.map((d) => d.name.getText()).join(',')
        );

    console.log({
        statementCount: sf.statements.length,
        isModule: ts.isExternalModule(sf), // must be false
        hasArrayInterface: names.includes('Array'),
        hasArrayVar: names.includes('Array'), // from the var declaration
        syntaxErrors: program
            .getSyntacticDiagnostics(sf)
            .slice(0, 5)
            .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
        firstStatementKinds: sf.statements.slice(0, 5).map((s) => ts.SyntaxKind[s.kind])
    });

    const transpile = (input: string): void => {
        indexFile.text = input;
        indexFile.version++;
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

    const diagnostics = (input: string): readonly ts.Diagnostic[] => {
        indexFile.text = input;
        indexFile.version++;
        return [
            ...service.getSyntacticDiagnostics('/index.ts'),
            ...service.getSemanticDiagnostics('/index.ts'),
            ...service.getSuggestionDiagnostics('/index.ts')
        ];
    };

    onMount(() => {
        transpile(code);
        view = createEditor({
            initialDoc: code,
            parent: element!,
            format: async (input) => {
                const formatted = await prettier.format(input, {
                    ...prettierConfig,
                    plugins: [prettierPluginTypescript, prettierPluginEstree],
                    parser: 'typescript'
                });
                transpile(formatted);
                return formatted;
            },
            lint: (input) => {
                return diagnostics(input).map((diag) => {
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
            autocomplete: (ctx) => {
                const currentCode = ctx.state.doc.toString();
                const entry = files.get('/index.ts')!;
                if (entry.text !== currentCode) {
                    entry.text = currentCode;
                    entry.version++;
                }

                const word = ctx.matchBefore(/\w*/);
                if (!word || (word.from == word.to && !ctx.explicit)) {
                    return null;
                }

                const completions = service.getCompletionsAtPosition('/index.ts', ctx.pos, {});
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
            {:else}
                <div></div>
            {/if}
        {/key}
        <Console bind:this={consoleElem} />
    </div>
</div>
