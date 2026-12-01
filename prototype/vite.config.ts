import { defineConfig } from 'vite';

// proto-0.24: the prototype reads its numbers from the project's data/ folder (data/runes.json), one level above this
// folder, so the dev server may serve files from there
export default defineConfig({ server: { fs: { allow: ['..'] } } });
