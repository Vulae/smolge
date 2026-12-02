import type { Diagnostic, LintSource } from '@codemirror/lint';
import {
    EditorView,
    keymap,
    drawSelection,
    lineNumbers,
    highlightActiveLine,
    highlightActiveLineGutter,
    highlightTrailingWhitespace,
    tooltips,
    type Command
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, codeFolding, foldGutter, foldKeymap } from '@codemirror/language';
import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import {
    autocompletion,
    closeBrackets,
    closeBracketsKeymap,
    CompletionContext,
    type CompletionResult
} from '@codemirror/autocomplete';
import { search, searchKeymap } from '@codemirror/search';
import { linter, lintGutter } from '@codemirror/lint';
import { Text, type ChangeSpec } from '@codemirror/state';

// TODO: Actual diffing.
function minimalChange(prev: string, next: string): ChangeSpec[] {
    if (prev === next) return [];

    let start = 0;
    const minLen = Math.min(prev.length, next.length);
    while (start < minLen && prev[start] === next[start]) {
        start++;
    }

    let endPrev = prev.length;
    let endNext = next.length;
    while (endPrev > start && endNext > start && prev[endPrev - 1] === next[endNext - 1]) {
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

export function createEditor(opts: {
    parent: HTMLElement;
    initialDoc?: string | Text;
    format?: (input: string) => string | null | Promise<string | null>;
    lint?: (input: string) => readonly Diagnostic[] | null | Promise<readonly Diagnostic[] | null>;
    autocomplete?: (ctx: CompletionContext) => CompletionResult | null;
}): EditorView {
    const format = opts.format ?? (() => null);
    const formatWrapper: Command = ({ state, dispatch }) => {
        if (state.readOnly) return false;

        const unformatted = state.doc.toString();

        (async () => {
            const formatted = await format(unformatted);
            if (formatted === null) return;
            const changes = minimalChange(unformatted, formatted);
            if (changes.length == 0) return;
            dispatch({
                changes,
                scrollIntoView: false
            });
        })();

        return false;
    };

    const lint = opts.lint ?? (() => null);
    const lintWrapper: LintSource = async ({ state }) => {
        const text = state.doc.toString();
        return (await lint(text)) ?? [];
    };

    const autocomplete = opts.autocomplete ?? (() => null);

    return new EditorView({
        doc: opts.initialDoc,
        parent: opts.parent,
        extensions: [
            keymap.of([
                ...defaultKeymap,
                indentWithTab,
                ...historyKeymap,
                ...closeBracketsKeymap,
                ...foldKeymap,
                ...searchKeymap,
                {
                    key: 'Mod-Shift-i',
                    preventDefault: true,
                    run: formatWrapper
                },
                {
                    key: 'Mod-s',
                    preventDefault: true,
                    run: formatWrapper
                }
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
            linter(lintWrapper, {
                delay: 1000
            }),
            javascript({ typescript: true }),
            javascriptLanguage.data.of({
                autocomplete
            })
        ]
    });
}
