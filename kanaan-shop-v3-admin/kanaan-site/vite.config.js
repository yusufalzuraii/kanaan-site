import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { checkPosRules } from './scripts/check-pos-rules.mjs'

/* An address the shop doesn't have (an old link, a typo) answers "not
   found" (404) — still with the shop itself on the page, so the shopper can
   carry on — instead of a copy of the homepage that search engines would
   file as one more page of the site. Cloudflare Pages serves 404.html for
   any address nothing else answers; it's the app's own page. */
const notFoundPage = () => ({
  name: 'kanaan-404',
  apply: 'build',
  closeBundle() {
    const dist = resolve(process.cwd(), 'dist')
    if (existsSync(resolve(dist, 'index.html'))) copyFileSync(resolve(dist, 'index.html'), resolve(dist, '404.html'))
  },
})

/* The built name of the 3D shop's file (assets/StoreStage-<hash>.js), written into the code where it says
   __KANAAN_STAGE_FILE__ (src/home/HomeLab.jsx): when that file fails to arrive, the browser remembers the failure
   under its address, so the second try asks for it under a new one (?try=…). */
const stageFile = () => ({
  name: 'kanaan-stage-file',
  apply: 'build',
  generateBundle(_, bundle) {
    const stage = Object.values(bundle).find((c) => c.type === 'chunk' && c.facadeModuleId && /StoreStage\.jsx$/.test(c.facadeModuleId))
    if (!stage) return
    for (const c of Object.values(bundle)) {
      if (c.type === 'chunk' && c.code.includes('__KANAAN_STAGE_FILE__')) c.code = c.code.split('__KANAAN_STAGE_FILE__').join(stage.fileName)
    }
  },
})

/* The engine that draws the shop (since 9 Nov 2026, the owner's choice): Preact, which reads the same React code
   through preact/compat — the same site, about 50 KB less for every phone to download and start (166 → 115 KB).
   Back to React = 'react' here (nothing else changes). The dev server keeps React (its instant reload needs it). */
const ENGINE = 'preact'
const preact = [
  { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
  { find: /^react-dom$/, replacement: 'preact/compat' },
  { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' },
  { find: /^react\/jsx-dev-runtime$/, replacement: 'preact/jsx-dev-runtime' },
  { find: /^react$/, replacement: 'preact/compat' },
]

/* What a browser receives carries no notes: the comments of the page shell and those written inside the styles
   (they sit in strings, so the minifier leaves them) are taken out when the site is built. */
const NOTE = /\/\*[ \-][^*`{}]{2,600}?[ \-]\*\//g
const noNotes = () => ({
  name: 'kanaan-no-notes',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n') },
  generateBundle(_, bundle) {
    for (const c of Object.values(bundle)) {
      if (c.type === 'chunk') c.code = c.code.replace(NOTE, '')
      else if (c.type === 'asset' && /\.css$/.test(c.fileName) && typeof c.source === 'string') c.source = c.source.replace(/\/\*[\s\S]*?\*\//g, '')
    }
  },
})

/* A page of the shop runs its own scripts and nothing else (the rule is in public/_headers). The two pieces of
   script written inside pages are named there by their fingerprints, worked out here so they can't drift apart:
   the one in the page shell (it sets the saved theme before the first paint) and the one line on the photos the
   server writes (functions/_shared/ssr.js: the full photo when the small one fails). Anything else written into a
   page — by a hole nobody found yet, an extension, a network in the middle — does not run. */
const pageRules = () => {
  let out = ''
  return {
  name: 'kanaan-page-rules',
  apply: 'build',
  configResolved(config) { out = resolve(config.root, config.build.outDir) },
  closeBundle() {
    const dist = out || resolve(process.cwd(), 'dist')
    const page = resolve(dist, 'index.html')
    const rules = resolve(dist, '_headers')
    if (!existsSync(page) || !existsSync(rules)) return
    const print = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`
    const own = [...readFileSync(page, 'utf8').matchAll(/<script(?![^>]*\bsrc=)(?![^>]*\btype="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g)].map((m) => print(m[1]))
    const ssr = resolve(process.cwd(), 'functions/_shared/ssr.js')
    const lines = existsSync(ssr) ? [...new Set([...readFileSync(ssr, 'utf8').matchAll(/ onerror="([^"]+)"/g)].map((m) => m[1]))].map(print) : []
    const named = [...own, ...(lines.length ? ["'unsafe-hashes'", ...lines] : [])].join(' ')
    const text = readFileSync(rules, 'utf8')
    if (!text.includes('__PAGE_SCRIPTS__')) throw new Error('public/_headers: __PAGE_SCRIPTS__ is missing')
    writeFileSync(rules, text.split('__PAGE_SCRIPTS__').join(named))
  },
  }
}

/* Kanaan POS on the phone is served from this site (/pos/). A change to the site's rules must never take away
   what it needs (its camera for the scanner, its own scripts and workers): checked at the end of every build —
   a build that would break it fails, and the live site stays (scripts/check-pos-rules.mjs). */
const posRules = () => {
  let out = ''
  return {
    name: 'kanaan-pos-rules',
    apply: 'build',
    configResolved(config) { out = resolve(config.root, config.build.outDir) },
    closeBundle() { checkPosRules(out || resolve(process.cwd(), 'dist')) },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), noNotes(), notFoundPage(), stageFile(), pageRules(), posRules()],
  resolve: { alias: command === 'build' && ENGINE === 'preact' ? preact : [] },
}))
