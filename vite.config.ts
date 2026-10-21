import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs so the build works from any static host or a future native wrapper.
  base: './',
  // Art is imported straight from assets/ through src/game/assets.ts; there is no public/ copy.
  publicDir: false,
  build: {
    outDir: 'dist',
    // Phaser alone is ~1.2 MB minified; don't warn about it.
    chunkSizeWarningLimit: 1600,
  },
});
