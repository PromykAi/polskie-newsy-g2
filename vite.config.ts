import { defineConfig } from 'vite'

// The .ehpk package loads files by relative path. feed.json is only for local
// development; the packaged app reads the published one.
export default defineConfig(({ command }) => ({
  base: './',
  publicDir: command === 'build' ? false : 'public',
  build: { target: 'es2022' },
}))
