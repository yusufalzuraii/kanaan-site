/* Kanaan POS on the phone lives inside this site, under /pos/ (public/pos is its built app). The site's own rules
   for browsers (public/_headers) are strict — no camera, only the page's own scripts — and once (11 Dec 2026) a
   new site-wide rule took the camera away from /pos/ and the shop's barcode scanner with it.

   This check runs at the end of every build (vite.config.js) and can be run by hand:
       node scripts/check-pos-rules.mjs dist
   If /pos/ lost what it needs, the build fails — the site that is live stays as it is. */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** _headers as { '/path': [ 'Header: value' | '! Header', … ] } */
export function readRules(text) {
  const rules = {}
  let at = null
  for (const raw of String(text).split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue
    if (/^\s/.test(raw)) { if (at) rules[at].push(raw.trim()) } else { at = raw.trim(); rules[at] = rules[at] || [] }
  }
  return rules
}

/** What is wrong for /pos/ — an empty list when all is well. */
export function posProblems(headersText, distDir = null) {
  const problems = []
  const rules = readRules(headersText)
  const has = (lines, re) => (lines || []).some((l) => re.test(l))
  const value = (lines, name) => { const l = (lines || []).find((x) => x.toLowerCase().startsWith(`${name.toLowerCase()}:`)); return l ? l.slice(name.length + 1).trim() : null }

  const pos = rules['/pos/*']
  if (!pos) problems.push('the /pos/* block is missing: Kanaan POS would get the site\'s own rules (no camera, no database engine)')
  else {
    // the camera (the barcode scanner)
    if (!has(pos, /^!\s*Permissions-Policy$/i)) problems.push('/pos/* must take the site-wide Permissions-Policy off first ("! Permissions-Policy")')
    const pp = value(pos, 'Permissions-Policy')
    if (!pp || !/camera=\(\s*self\s*\)/.test(pp)) problems.push('/pos/* must allow its own camera: Permissions-Policy with camera=(self) (the barcode scanner)')
    // the app's own scripts: its database engine is WebAssembly in a worker, which the shop pages' rule would stop
    if (!has(pos, /^!\s*Content-Security-Policy$/i)) problems.push('/pos/* must take the site-wide Content-Security-Policy off first ("! Content-Security-Policy")')
    const csp = value(pos, 'Content-Security-Policy')
    if (csp) {
      const part = (name) => { const m = csp.split(';').map((x) => x.trim()).find((x) => x.startsWith(`${name} `) || x === name); return m || null }
      const scripts = part('script-src') || part('default-src')
      if (scripts && !/'wasm-unsafe-eval'|'unsafe-eval'/.test(scripts)) problems.push('/pos/* limits scripts without \'wasm-unsafe-eval\': the POS database (WebAssembly) would not start')
      const workers = part('worker-src') || part('child-src') || scripts
      if (workers && !/'self'/.test(workers)) problems.push('/pos/* must let the POS start its own workers (worker-src \'self\')')
      const connect = part('connect-src') || part('default-src')
      if (connect && !/'self'/.test(connect)) problems.push('/pos/* must let the POS talk to this site (connect-src \'self\'): Kanaan Cloud')
    }
  }
  // the app's service worker: its reach is /pos/, and it is never kept from an older build
  const sw = rules['/pos/sw.js']
  if (!sw || value(sw, 'Service-Worker-Allowed') !== '/pos/') problems.push('/pos/sw.js must carry "Service-Worker-Allowed: /pos/"')
  if (!sw || !/no-cache|no-store|max-age=0/.test(value(sw, 'Cache-Control') || '')) problems.push('/pos/sw.js must not be cached (Cache-Control: no-cache): phones would stay on an old version')

  // the app itself is in the build
  if (distDir) for (const f of ['pos/index.html', 'pos/sw.js', 'pos/manifest.webmanifest']) if (!existsSync(resolve(distDir, f))) problems.push(`${f} is not in the build: Kanaan POS on the phones would be gone (public/pos)`)
  return problems
}

export function checkPosRules(distDir) {
  const file = resolve(distDir, '_headers')
  if (!existsSync(file)) throw new Error('Kanaan POS check: the build has no _headers')
  const problems = posProblems(readFileSync(file, 'utf8'), distDir)
  if (problems.length) throw new Error(`Kanaan POS (/pos/) would break with this build:\n  - ${problems.join('\n  - ')}\nSee public/_headers and scripts/check-pos-rules.mjs.`)
  return true
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try { checkPosRules(resolve(process.cwd(), process.argv[2] || 'dist')); console.log('Kanaan POS (/pos/): the rules are right') } catch (e) { console.error(e.message); process.exit(1) }
}
