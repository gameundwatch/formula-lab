/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages project site is served under /formula-lab/. Dev stays at '/'.
  // `preview` must match the build, or it serves dist at '/' while the built
  // HTML asks for '/formula-lab/assets/…' — every asset 404s into the SPA
  // fallback and the app never boots.
  // When moving to a custom domain (served at root), change this to '/'.
  base: command === 'build' || isPreview ? '/formula-lab/' : '/',
  plugins: [tailwindcss(), svelte()],
  resolve: {
    alias: {
      // $lib alias (shadcn-svelte compat; SvelteKit-style path in a plain Vite+Svelte app)
      $lib: fileURLToPath(new URL('./src/lib', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.{test,spec}.ts'],
  },
}))
