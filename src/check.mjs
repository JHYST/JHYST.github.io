import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const files = readdirSync('docs', { recursive: true }).filter(file => file.endsWith('.html'))
const site = 'https://jhyst.github.io'
for (const file of files) {
  const html = readFileSync('docs/' + file, 'utf8')
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1, file)
  assert(!html.includes('undefined') && !html.includes('fonts.googleapis'), file)
  assert(!html.includes('katex-error'), 'Invalid formula in ' + file)
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1])
  assert.equal(ids.length, new Set(ids).size, 'Duplicate ID in ' + file)
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = new URL(match[1], site + '/' + file)
    if (url.origin !== site) continue
    const dest = resolve('docs', '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''))
    assert(existsSync(dest), file + ' missing ' + match[1])
    if (url.hash) {
      const target = readFileSync(dest, 'utf8')
      assert(target.includes(' id="' + decodeURIComponent(url.hash.slice(1)) + '"'), file + ' missing anchor ' + match[1])
    }
  }
}
const entries = JSON.parse(readFileSync('docs/search.json', 'utf8'))
assert.equal(entries.length, readdirSync('content').filter(file => file.endsWith('.md')).length)
for (const post of entries) {
  assert(post.plain && post.title && post.tags.length)
  assert(readFileSync('docs/feed.xml', 'utf8').includes(site + post.url))
  assert(readFileSync('docs/sitemap.xml', 'utf8').includes(site + post.url))
}
console.log('Verified internal links and anchors on ' + files.length + ' pages, search, RSS, and sitemap.')
