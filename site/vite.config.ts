import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { watchAndRun } from 'vite-plugin-watch-and-run';
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-static';
import * as tsdown from 'tsdown';
import path from 'path';
import fs from 'fs';

function bundleTsLib(libDir: string, rootName: string, output: string): void {
    const seen: Set<string> = new Set();
    const chunks: string[] = [];

    const visit = (name: string): void => {
        if (name == 'es2025.iterator') return;
        if (seen.has(name)) return;
        seen.add(name);

        const text = fs.readFileSync(path.join(libDir, `lib.${name}.d.ts`), 'utf-8');
        const body = [];

        for (const line of text.split(/\r?\n/)) {
            const ref = line.match(/^\/\/\/\s*<reference\s+lib="([^"]+)"\s*\/>/);
            if (ref) {
                visit(ref[1]);
            } else if (/^\/\/\/\s*<reference\s+no-default-lib/.test(line)) {
                continue;
            } else if (name == 'es2025.iterator' && line == 'export {};') {
                body.push('// export {};');
            } else {
                body.push(line);
            }
        }

        chunks.push(`// ----- lib.${name}.d.ts -----\n${body.join('\n')}`);
    };

    visit(rootName);

    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, `/// <reference no-default-lib="true" />\n\n` + chunks.join('\n\n'));
}

export default defineConfig({
    plugins: [
        tailwindcss(),
        sveltekit({
            adapter: adapter(),
            paths: { base: '/smolge' },
            compilerOptions: {
                // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
                runes: ({ filename }) =>
                    filename.split(/[/\\]/).includes('node_modules') ? undefined : true
            }
        }),
        {
            name: 'build examples declarations',
            buildStart: async () => {
                bundleTsLib(
                    './node_modules/typescript/lib/',
                    'es2025.full',
                    './src/routes/examples/declarations/lib.es2025.full.d.ts'
                );
                await tsdown.build({
                    entry: {
                        smolge: '../'
                    },
                    outDir: './src/routes/examples/declarations/',
                    dts: {
                        dtsOnly: true
                    },
                    clean: false
                });
            }
        },
        watchAndRun([
            {
                name: 'autobuild example declaration smolge.d.ts',
                watch: path.resolve('../src/**/*'),
                run: () => {
                    tsdown.build({
                        entry: {
                            smolge: '../'
                        },
                        outDir: './src/routes/examples/declarations/',
                        dts: {
                            dtsOnly: true
                        },
                        clean: false
                    });
                },
                delay: 1000,
                watchKind: ['add', 'change', 'unlink']
            }
        ])
    ]
});
