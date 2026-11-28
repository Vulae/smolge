import { type Config } from 'prettier';
import baseConfig from '../prettier.config.ts';
import prettierPluginSvelte from 'prettier-plugin-svelte';
import * as prettierPluginTailwindcss from 'prettier-plugin-tailwindcss';

const config: Config = {
    ...baseConfig,
    plugins: [prettierPluginSvelte, prettierPluginTailwindcss],
    overrides: [{ files: '*.svelte', options: { parser: 'svelte' } }],
    tailwindStylesheet: './src/routes/layout.css'
};

export default config;
