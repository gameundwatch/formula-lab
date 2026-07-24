/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // GitHub Pages project site is served under /formula-lab/. Dev stays at '/'.
  // When moving to a custom domain (served at root), change the build base to '/'.
  base: command === 'build' ? '/formula-lab/' : '/',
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
