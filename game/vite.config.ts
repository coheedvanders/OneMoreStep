import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));

// The game: the only app that is published. The World Builder (world-builder/) is a
// separate app, so none of its code ends up here; its output is game/content.
export default defineConfig({
  // Relative URLs so the build works from any static host or a future native wrapper.
  base: './',
  // Art is imported straight from the repo's assets/ (src/content/content.ts); there is no public/ copy.
  publicDir: false,
  server: {
    // The game reads the shared code and the art from the repo root.
    fs: { allow: [resolve(root, '..')] },
  },
  build: {
    outDir: 'dist',
    // Phaser alone is ~1.2 MB minified; don't warn about it.
    chunkSizeWarningLimit: 1600,
  },
});
