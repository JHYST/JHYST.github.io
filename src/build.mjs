import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import MarkdownIt from 'markdown-it'
import markdownItKatex from '@vscode/markdown-it-katex'
import { renderMermaidSVG } from 'beautiful-mermaid'
import { home, page, reading, archive, tags, missing } from './templates.mjs'

const base = 'https://jhyst.github.io'
// Render TeX to native MathML at build time, with no client scripts or CDN.
const md = new MarkdownIt().use(markdownItKatex.default, { output: 'mathml', throwOnError: true })
const esc = md.utils.escapeHtml
const save = (file, str) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, str)
}

// Fonts and diagrams are served locally, with no calls to a CDN in the reader.
for (const [pkg, name, weight] of [
  ['@fontsource', 'dm-serif-display', '400'],
  ['@fontsource', 'ibm-plex-mono', '400'],
  ['@fontsource-variable', 'bricolage-grotesque', 'wght']
]) {
  const from = 'node_modules/' + pkg + '/' + name
  const to = 'docs/assets/fonts/' + name
  copyFileSync(from + '/files/' + name + '-latin-' + weight + '-normal.woff2', to + '.woff2')
  copyFileSync(from + '/LICENSE', to + '-LICENSE.txt')
}

md.renderer.rules.table_open = () => '<div class="scroll-table" tabindex="0"><table>'
md.renderer.rules.table_close = () => '</table></div>'
const fence = md.renderer.rules.fence
md.renderer.rules.fence = (tokens, i, options, env, self) => {
  const token = tokens[i]
  if (token.info.trim() !== 'mermaid') return fence(tokens, i, options, env, self)
  const id = 'diagram-' + ++env.diagramCount
  const svg = renderMermaidSVG(token.content, {
    font: 'system-ui', bg: 'var(--paper)', fg: 'var(--ink)', transparent: true, padding: 16
  }).replace(/ * @import url\(.*\);/g, '')
    .replaceAll('arrowhead', id + '-arrow')
    .replace('  svg {', '  .diagram svg {')
    .replace('  text {', '  .diagram text {')
  return '<figure class="diagram" tabindex="0" aria-label="' +
    esc((env.toc.at(-1)?.text || '文章') + '流程图') + '">' + svg + '</figure>'
}
md.renderer.rules.heading_open = (tokens, i, options, env, self) => {
  if (tokens[i].tag === 'h2') {
    const id = 'part-' + (env.toc.length + 1)
    env.toc.push({ id, text: tokens[i + 1].content })
    tokens[i].attrSet('id', id)
  }
  return self.renderToken(tokens, i, options)
}

function post(file) {
  const slug = file.slice(0, -3)
  const src = readFileSync(join('content', file), 'utf8').replaceAll('\r\n', '\n')
  const match = src.match(/^---\n([\s\S]*?)\n---\n# (.+)\n([\s\S]*)$/)
  if (!match || !/^[a-z0-9-]+$/.test(slug)) throw Error('Invalid content file ' + file)
  const [, header, title, body] = match
  const fields = Object.fromEntries(header.split('\n').map(line => {
    const k = line.indexOf(':')
    return [line.slice(0, k), line.slice(k + 1).trim()]
  }))
  if (!/^\d{4}-\d\d-\d\d$/.test(fields.date) || !fields.description || !fields.tags) {
    throw Error('Missing metadata in ' + file)
  }
  const env = { toc: [], diagramCount: 0 }
  const html = md.render(body, env)
  const plain = html.replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/<annotation\b[\s\S]*?<\/annotation>/g, '').replace(/<[^>]+>/g, ' ')
    .replaceAll('&quot;', '"').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim()
  return {
    ...fields, title, url: '/blog/' + slug + '/', html, plain,
    tags: fields.tags.split(',').map(s => s.trim()), featured: fields.featured === 'true',
    toc: env.toc, minutes: Math.max(1, Math.round(plain.length / 420))
  }
}

const posts = readdirSync('content').filter(f => f.endsWith('.md')).sort().map(post)
  .sort((a, b) => b.date.localeCompare(a.date))
const pages = [
  { url: '/', title: 'JHYST', description: 'JHYST 的个人主页。关于 AI Agent、论文阅读和工程实践的文章与笔记。', content: home(posts) },
  { url: '/blog/', title: '文章归档', description: '所有文章与笔记，按时间排列。', content: archive(posts) },
  { url: '/tags/', title: '标签索引', description: '按主题浏览文章与笔记。', content: tags(posts) },
  ...posts.map(p => ({ ...p, content: reading(p, posts) }))
]
for (const item of pages) {
  save(join('docs', item.url, 'index.html'), page(item, posts, base))
}
save('docs/404.html', page({
  url: '/404.html', title: '页面未找到', description: '页面未找到', content: missing()
}, posts, base))
save('docs/search.json', JSON.stringify(posts.map(({ url, title, description, tags, plain }) =>
  ({ url, title, description, tags, plain }))))
save('docs/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map(p => '  <url><loc>' + base + p.url + '</loc></url>').join('\n') + '\n</urlset>\n')
save('docs/feed.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>' +
  '<title>JHYST</title><link>' + base + '/</link><description>' + pages[0].description +
  '</description><language>zh-CN</language><atom:link href="' + base + '/feed.xml" rel="self" type="application/rss+xml"/>\n' +
  posts.map(p => '<item><title>' + esc(p.title) + '</title><link>' + base + p.url + '</link><guid>' + base + p.url +
    '</guid><pubDate>' + new Date(p.date + 'T10:00:00+08:00').toUTCString() + '</pubDate><description>' +
    esc(p.description) + '</description></item>').join('\n') + '\n</channel></rss>\n')
console.log('Built ' + pages.length + ' pages, 404, RSS and search index in docs/')
