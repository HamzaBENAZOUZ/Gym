#!/usr/bin/env node
// Moves the static opengym.ch build (cloudflare/build.sh's dist/) under a sub-path, for a fork's
// GitHub Pages (https://<user>.github.io/<repo>/), and makes French the landing language.
//
// The site links its own pages from the root ("/docs.html", "https://opengym.ch/it/"). Under
// /<repo>/ those would leave the site, so every href/src/action that points at the site is
// rewritten onto the base. The demo (built with Vite's base './') is left alone.
//
// French first: the English home moves to en.html, and index.html sends visitors to fr/.
// Links to the English home ("/", "/#features") follow it to en.html.
//
// Usage: node scripts/pages/rebase-site.mjs <dist> <base>      e.g. dist /Gym/
import fs from 'node:fs'
import path from 'node:path'

const [dist, rawBase] = process.argv.slice(2)
if (!dist || !rawBase) { console.error('usage: rebase-site.mjs <dist> <base>'); process.exit(2) }
const base = ('/' + rawBase + '/').replace(/\/+/g, '/')
const ORIGIN = 'https://opengym.ch'

/** One site path ("/", "/#x", "/fr/docs.html") as its address under the base. */
export function rebasePath(p, b = base) {
  if (p.startsWith(b)) return p // already built for the base (routines/)
  if (p === '/' || p.startsWith('/#') || p.startsWith('/?')) return b + 'en.html' + p.slice(1)
  return b + p.slice(1)
}

export function rebaseHtml(html, b = base) {
  return html
    .replace(/\b(href|src|action)="https:\/\/opengym\.ch(\/[^"]*)?"/g, (_, attr, p) => `${attr}="${rebasePath(p || '/', b)}"`)
    .replace(/\b(href|src|action)="(\/(?!\/)[^"]*)"/g, (_, attr, p) => `${attr}="${rebasePath(p, b)}"`)
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) { if (path.relative(dist, p) !== 'demo') walk(p, out) } else if (e.name.endsWith('.html')) out.push(p)
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = walk(dist)
  for (const f of files) fs.writeFileSync(f, rebaseHtml(fs.readFileSync(f, 'utf8')))
  fs.renameSync(path.join(dist, 'index.html'), path.join(dist, 'en.html'))
  const fr = base + 'fr/'
  fs.writeFileSync(path.join(dist, 'index.html'), `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>openGym</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="0; url=${fr}"><link rel="canonical" href="${fr}">
<script>location.replace(${JSON.stringify(fr)} + location.hash)</script>
</head><body style="background:#000;color:#fff;font-family:sans-serif"><p><a href="${fr}" style="color:#a3e635">openGym en français</a> · <a href="${base}en.html" style="color:#a3e635">English</a></p></body></html>
`)
  // GitHub Pages runs Jekyll on uploaded artifacts only when asked; say no anyway.
  fs.writeFileSync(path.join(dist, '.nojekyll'), '')
  console.log(`rebased ${files.length} pages onto ${base}, French home at ${fr}`)
}
