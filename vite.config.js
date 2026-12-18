import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  base: "/website-gender-gap-project/",
  build: {
    outDir: "docs",
  },
});
