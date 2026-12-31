import { defineConfig } from 'vite';
/** In development the shared town runs beside the page: `pnpm town` in a second terminal. Without it the page goes on alone. */
/** Addresses are relative, so one build serves both the root of a site and a folder of it, as alexgolikov.space/stowbtsy/. */
export default defineConfig({ base: './', server: { watch: { ignored: ['**/src-tauri/**'] }, proxy: { '/ws': { target: 'http://localhost:5190', ws: true }, '/api': 'http://localhost:5190' } } });
