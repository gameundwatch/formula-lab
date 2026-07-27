/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages project site is served under /formula-lab/. Dev stays at '/'.
  // `preview` must match `build`: it serves the built HTML, which asks for
  // '/formula-lab/assets/…' by absolute path.
  // When moving to a custom domain (served at root), change this to '/'.
  base: command === 'build' || isPreview ? '/formula-lab/' : '/',
  plugins: [tailwindcss(), svelte()],
  resolve: {
    // Component tests mount in jsdom, so Svelte must resolve to its client build.
    // Spread, never `: []` — an empty array REPLACES Vite's defaults (which include
    // 'browser') and would send dev/build to the server build too.
    ...(process.env.VITEST ? { conditions: ['browser'] } : {}),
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
