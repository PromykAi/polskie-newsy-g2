import { defineConfig } from 'vite'

// The .ehpk package loads files by relative path.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
})
