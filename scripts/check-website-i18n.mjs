#!/usr/bin/env node
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const origin = 'https://opengym.ch'
const routes = [
  { file: 'website/index.html', url: '/', lang: 'en', translated: true },
  { file: 'website/docs.html', url: '/docs.html', lang: 'en', translated: true },
  { file: 'website/about.html', url: '/about.html', lang: 'en', translated: true },
  { file: 'website/api.html', url: '/api.html', lang: 'en', translated: false },
  { file: 'website/it/index.html', url: '/it/', lang: 'it', translated: true },
  { file: 'website/it/docs.html', url: '/it/docs.html', lang: 'it', translated: true },
  { file: 'website/it/about.html', url: '/it/about.html', lang: 'it', translated: true },
  { file: 'website/fr/index.html', url: '/fr/', lang: 'fr', translated: true },
  { file: 'website/fr/docs.html', url: '/fr/docs.html', lang: 'fr', translated: true },
  { file: 'website/fr/about.html', url: '/fr/about.html', lang: 'fr', translated: true },
]
const locales = ['it', 'fr']
// '/it/docs.html' -> '/docs.html', '/fr/' -> '/'
const baseUrl = route => route.lang === 'en' ? route.url : route.url.replace(new RegExp(`^/${route.lang}`), '') || '/'
const localUrl = (base, lang) => `/${lang}${base}`
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const tag = (html, pattern, label, file) => {
  const match = html.match(pattern)
  assert.ok(match?.[1]?.trim(), `${file}: missing ${label}`)
  return match[1]
}
for (const route of routes) {
  assert.ok(fs.existsSync(path.join(root, route.file)), `missing route ${route.url}`)
  const html = read(route.file)
  assert.equal(tag(html, /<html\s+lang="([^"]+)"/, 'html lang', route.file), route.lang)
  tag(html, /<title>([^<]+)<\/title>/, 'title', route.file)
  tag(html, /<meta name="description" content="([^"]+)"/, 'description', route.file)
  tag(html, /<meta property="og:title" content="([^"]+)"/, 'og:title', route.file)
  tag(html, /<meta property="og:description" content="([^"]+)"/, 'og:description', route.file)
  tag(html, /<meta property="og:image" content="([^"]+)"/, 'og:image', route.file)
  assert.equal(tag(html, /<meta property="og:url" content="([^"]+)"/, 'og:url', route.file), origin + route.url)
  assert.equal(tag(html, /<link rel="canonical" href="([^"]+)"/, 'canonical', route.file), origin + route.url)
  tag(html, /<meta name="twitter:title" content="([^"]+)"/, 'twitter:title', route.file)
  tag(html, /<meta name="twitter:description" content="([^"]+)"/, 'twitter:description', route.file)
  tag(html, /<meta name="twitter:image" content="([^"]+)"/, 'twitter:image', route.file)
  if (route.translated) {
    const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\s*\/?\s*>/g)]
      .map(([, lang, href]) => [lang, href])
    const base = baseUrl(route)
    for (const [lang, href] of [['en', origin + base], ['x-default', origin + base], ...locales.map(l => [l, origin + localUrl(base, l)])]) {
      assert.ok(alternates.some(item => item[0] === lang && item[1] === href), `${route.file}: missing ${lang} alternate ${href}`)
    }
  } else {
    for (const l of locales) assert.ok(!new RegExp(`hreflang="${l}"`).test(html), `${route.file}: API must not claim a ${l} translation`)
  }
}
const italianDocs = read('website/it/docs.html')
assert.match(italianDocs, /Documentazione non ancora tradotta/)
assert.match(italianDocs, /API.*solo in inglese/)
assert.match(italianDocs, /href="\/docs\.html" lang="en"/)
// Metadata links do not provide navigation. Match an actual anchor and its full URL.
const hasAnchor = (html, destination) => [...html.matchAll(/<a\b[^>]*>/gi)].some(([anchor]) => {
  const href = /\shref\s*=\s*(["'])(.*?)\1/i.exec(anchor)?.[2]
  return href === destination || href === origin + destination
})
const languageNames = { it: 'Italian', fr: 'French' }
for (const route of routes.filter(route => route.lang === 'en')) {
  for (const l of locales) {
    const destination = route.translated ? localUrl(route.url, l) : `/${l}/`
    assert.ok(hasAnchor(read(route.file), destination), `${route.file}: no ${languageNames[l]} navigation anchor to ${destination}`)
  }
}
for (const l of locales) {
  for (const file of ['index.html', 'docs.html', 'about.html'].map(f => `website/${l}/${f}`)) {
    for (const href of [`/${l}/`, `/${l}/docs.html`, `/${l}/about.html`, '/api.html']) {
      assert.ok(hasAnchor(read(file), href), `${file}: navigation missing ${href}`)
    }
  }
}
// Every translated page links the other translations of the same page.
for (const route of routes.filter(route => route.lang !== 'en' && route.translated)) {
  for (const l of locales.filter(l => l !== route.lang)) {
    const destination = localUrl(baseUrl(route), l)
    assert.ok(hasAnchor(read(route.file), destination), `${route.file}: no ${languageNames[l]} navigation anchor to ${destination}`)
  }
}
const localeFallbacks = locales.flatMap(l => [
  [`website/${l}/index.html`, '/'],
  [`website/${l}/docs.html`, '/docs.html'],
  [`website/${l}/about.html`, '/about.html'],
])
for (const [file, href] of localeFallbacks) {
  assert.match(read(file), new RegExp(`<a(?=[^>]*href=\"${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\")(?=[^>]*lang=\"en\")[^>]*>`), `${file}: missing English fallback ${href}`)
}
for (const l of locales) assert.match(read(`website/${l}/docs.html`), /<a(?=[^>]*href=\"\/api\.html\")(?=[^>]*lang=\"en\")[^>]*>/)
const frenchDocs = read('website/fr/docs.html')
assert.match(frenchDocs, /Documentation pas encore traduite/)
assert.match(frenchDocs, /API.*seulement en anglais/)
assert.match(frenchDocs, /href="\/docs\.html" lang="en"/)
const sitemap = read('website/sitemap.xml')
for (const route of routes) assert.ok(sitemap.includes(`<loc>${origin}${route.url}</loc>`), `sitemap missing ${route.url}`)
console.log(`Website i18n check passed for ${routes.length} public routes and locale metadata.`)
