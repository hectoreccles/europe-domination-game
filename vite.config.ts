import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the built site works from any folder (GitHub Pages serves it under /europe-domination-game/).
  base: './',
  plugins: [preact()],
});
