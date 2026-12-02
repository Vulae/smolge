import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { watchAndRun } from 'vite-plugin-watch-and-run';
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-static';
import path from 'path';
import { execSync } from 'child_process';

const BUILD_SMOLGE_D_TS =
    'npx dts-bundle-generator --project ../tsconfig.json ../src/index.ts -o examples/smolge.d.ts';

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
            name: 'build smolge.d.ts',
            buildStart: () => {
                console.log('Building smolge.d.ts');
                execSync(BUILD_SMOLGE_D_TS);
            }
        },
        watchAndRun([
            {
                name: 'autobuild smolge.d.ts',
                watch: path.resolve('../src/**/*'),
                run: () => {
                    console.log('Autobuilding smolge.d.ts');
                    execSync(BUILD_SMOLGE_D_TS);
                },
                delay: 1000,
                watchKind: ['add', 'change', 'unlink']
            }
        ])
    ]
});
