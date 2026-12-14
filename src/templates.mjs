import MarkdownIt from "markdown-it"
const esc = new MarkdownIt().utils.escapeHtml

const github = 'https://github.com/JHYST'
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.2 2.2m11.2 11.2 2.2 2.2M4.2 19.8l2.2-2.2M17.6 6.4l2.2-2.2"/>',
  moon: '<path d="M21 13.1A9.2 9.2 0 1 1 10.9 3 7.3 7.3 0 0 0 21 13.1Z"/>',
  book: '<path d="M12 6c-3-2.5-6.5-3-10-2v15c3.5-1 7-.5 10 2 3-2.5 6.5-3 10-2V4c-3.5-1-7-.5-10 2v15"/>',
  notes: '<path d="M17 4H6a2 2 0 0 0-2 2v14h12l4-4V8M16 20v-4h4M10 10l9-9 3 3-9 9-4 1z"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  back: '<path d="M21 12H4m6-6-6 6 6 6"/>',
  external: '<path d="M5 19 19 5M6 5h13v13"/>',
  rss: '<path d="M4 4a16 16 0 0 1 16 16M4 10a10 10 0 0 1 10 10"/><circle fill="currentColor" cx="5" cy="19" r="1.5"/>',
  train: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14m-7 0V6M5 6h14M8 18l-3 4m11-4 3 4m-12-2h10M8.5 14.5h1m5 0h1"/>',
  close: '<path d="M5 5 19 19M19 5 5 19"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  up: '<path d="M12 21V4m-7 7 7-7 7 7"/>'
}
const icon = name => `<svg class="icon ${name}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
const ext = (url, name) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${name}${icon('external')}</a>`
const tagId = t => encodeURIComponent(t.replaceAll(' ', '-'))
const date = iso => {
  const [year, month, day] = iso.split('-')
  return `<time datetime="${iso}">${year}年${Number(month)}月${Number(day)}日</time>`
}
const tagLinks = p => p.tags.map(t => `<a href="/tags/#${tagId(t)}">#${esc(t)}</a>`).join(' ')

function groups(posts, current) {
  const list = items => items.map(p => `<li>
    <a href="${p.url}"${current === p.url ? ' aria-current="page"' : ''}>${esc(p.title)}</a>
    ${date(p.date)}</li>`).join('')
  return `<section><h2>${icon('book')}Selected Writing</h2>
    <ul>${list(posts.filter(p => p.featured).slice(0, 3))}</ul></section>
  <section><h2>${icon('notes')}Recent Notes</h2>
    <ul>${list(posts.filter(p => !p.featured).slice(0, 3))}</ul></section>
  <a class="all-posts" href="/blog/">全部文章与笔记${icon('arrow')}</a>`
}

function sidebar(posts, url) {
  return `<header class="site-header">
    <a href="/" class="wordmark" aria-label="JHYST 首页">JHYST</a>
    <button class="tool" id="open-search" aria-label="搜索文章" title="搜索文章 (⌘ / Ctrl + K)">${icon('search')}</button>
    <button class="tool" id="theme" aria-label="切换主题" title="切换主题">${icon('sun')}${icon('moon')}</button>
    <button class="tool" id="open-menu" aria-label="打开目录" aria-controls="menu">${icon('menu')}</button>
  </header>
  <nav class="listing" aria-label="文章目录">${groups(posts, url)}</nav>`
}

function board(item) {
  const here = item.url === '/' ? '首页' : item.url === '/blog/' ? '归档' : item.url === '/tags/' ? '标签' : item.url === '/404.html' ? '404' : '阅读'
  const destinations = [['/', '首页', 'HOME'], ['/blog/', '文章归档', 'BLOG'], ['/tags/', '标签索引', 'TAGS'], [github, 'GitHub', 'CODE']]
  return `<nav class="board" aria-label="站点导航">
    <div class="board-head">${icon('train')}<span>JHYST.GITHUB.IO</span><time id="clock" title="本地时间">--:--:--</time></div>
    <div class="board-body">
      <div class="section-label">ARRIVALS 到达</div>
      <div class="board-row arrival"><i></i>本站 · ${here}<span class="dots"></span><span id="arrived">ARR --:--</span></div>
    </div>
    <div class="board-body">
      <div class="section-label">DEPARTURES 出发</div>
      ${destinations.filter(([url]) => url !== item.url).map(([url, text, code]) =>
        `<a class="board-row" href="${url}"${url === github ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}<span class="dots"></span><span>${code}</span>${icon(url === github ? 'external' : 'arrow')}</a>`
      ).join('')}
    </div>
  </nav>`
}

function toc(item) {
  if (!item.toc?.length) return ''
  return `<nav aria-label="本页目录" class="toc"><h2>On this page</h2>
    ${item.toc.map(t => `<a href="#${t.id}">${esc(t.text)}</a>`).join('')}
    <a class="up-link" href="#top">${icon('up')}回到顶部</a></nav>`
}

function dialogs(posts, item) {
  return `<dialog id="search" aria-label="站内搜索">
    <div class="search-bar">
      ${icon('search')}<input type="search" autocomplete="off" aria-label="搜索文章、笔记和标签" placeholder="搜索文章、笔记和标签…" autofocus>
      <button class="tool" aria-label="关闭搜索" data-close>${icon('close')}</button>
    </div>
    <div id="status" role="status"></div>
    <div id="results"></div>
  </dialog>
  <dialog id="menu" aria-label="目录">
    <div class="menu-heading"><a href="/" class="wordmark">JHYST</a><button class="tool" aria-label="关闭目录" data-close>${icon('close')}</button></div>
    <nav class="mobile-links"><a href="/">首页</a><a href="/blog/">文章归档</a><a href="/tags/">标签索引</a>${ext(github, 'GitHub')}</nav>
    <nav class="listing" aria-label="移动端文章目录">${groups(posts, item.url)}</nav>
  </dialog>`
}

export function home(posts) {
  return `<article class="home">
    <h1 class="sr-only">JHYST 的个人主页</h1>
    <div class="landscape" role="img" aria-label="一列橙色小火车穿过群山之间的铁桥"></div>
    <figure class="poem">
      <blockquote>古人学问无遗力，少壮工夫老始成。<br>纸上得来终觉浅，绝知此事要躬行。</blockquote>
      <figcaption>—— 陆游《冬夜读书示子聿》</figcaption>
    </figure>
    <div class="intro">
      <p lang="en">Hi, I’m <strong>JHYST</strong>. I go by <strong>martini_vesper</strong> on ${ext(github, 'GitHub')}.</p>
      <p>你好，我是 <strong>JHYST</strong>。在 GitHub 上，我也用 <strong>martini_vesper</strong> 这个名字。</p>
      <p lang="en">I write about AI agents. Say you give one a hundred spreadsheets to process and it stops halfway through the 73rd. How does it know where to start again? And if it gets a total wrong, what can it learn from that mistake?</p>
      <p>这里记录我读论文、写代码时遇到的问题。比如，让一个 AI Agent 汇总一百份表格，第七十三份处理到一半，程序突然中断了。它怎么知道该从哪儿继续？要是算错了一笔账，它又能从这次错误里学到什么？</p>
      <p lang="en">My piece on <a href="/blog/agent-harness/">Agent Harness</a> looks at how tools and memory help an agent finish a job. My notes on <a href="/blog/gepa/">GEPA</a> explore how a failed attempt can lead to a better prompt.</p>
      <p>我在 <a href="/blog/agent-harness/">Agent Harness</a> 这篇文章里，拆解了工具和记忆怎样帮 Agent 把事情做完。在 <a href="/blog/gepa/">GEPA</a> 的论文笔记里，我聊了聊怎样从错题里找到改进提示词的线索。</p>
    </div>
    <nav class="mobile-notes" aria-label="近期笔记">
      <h2>Recent Notes</h2>
      ${posts.filter(p => !p.featured).slice(0,3).map(p => `<a href="${p.url}">${esc(p.title)}${icon('arrow')}</a>`).join('')}
    </nav>
    <nav class="elsewhere" aria-label="其他链接">
      <h2>Elsewhere <span>/ 在别处</span></h2>
      <div>${ext(github, 'GitHub')}${ext(github + '/AI-', '文章源稿')}<a href="/feed.xml">${icon('rss')}RSS 订阅</a></div>
    </nav>
  </article>`
}

const back = `<a class="back-link" href="/">${icon('back')}返回首页</a>`
const listRow = p => `<li class="archive-row"><div>${date(p.date)}<span>约 ${p.minutes} 分钟</span></div>
  <h3><a href="${p.url}">${esc(p.title)}</a></h3><p>${esc(p.description)}</p>
  <div class="tags">${tagLinks(p)}</div></li>`
export function archive(posts) {
  const years = [...new Set(posts.map(p => p.date.slice(0, 4)))]
  return back + `<h1>文章归档</h1><p>共 ${posts.length} 篇文章与笔记，或<a href="/tags/">按标签浏览</a>。</p>` +
    years.map(y => `<h2 class="year">${y}</h2><ul class="archive">${posts.filter(p => p.date.startsWith(y)).map(listRow).join('')}</ul>`).join('')
}

export function tags(posts) {
  const names = [...new Set(posts.flatMap(p => p.tags))]
  return back + `<h1>标签索引</h1><div class="tags index">${names.map(t => `<a href="#${tagId(t)}">#${esc(t)}</a>`).join('')}</div>` +
    names.map(t => `<section class="topic" id="${esc(decodeURIComponent(tagId(t)))}"><h2>${esc(t)}</h2>
      <ul>${posts.filter(p => p.tags.includes(t)).map(p =>
        `<li><a href="${p.url}">${esc(p.title)}</a>${date(p.date)}</li>`).join('')}</ul></section>`).join('')
}

export function reading(p, posts) {
  const related = posts.filter(x => x !== p && x.tags.some(t => p.tags.includes(t))).slice(0, 2)
  return `<article class="reading">
    <a class="back-link" href="/blog/">${icon('back')}文章归档</a>
    <h1>${esc(p.title)}</h1>
    <div class="byline">${date(p.date)} · 约 ${p.minutes} 分钟${p.source ? ' · ' + ext(p.source, '原稿') : ''}</div>
    <div class="tags">${tagLinks(p)}</div>
${p.toc.length > 1 ? `<details class="inline-toc"><summary>本页目录</summary>${toc(p)}</details>` : ''}
    <div class="prose">${p.html}</div>
    <a class="up-link" href="#top">${icon('up')}回到顶部</a>
    ${related.length ? `<aside class="related"><h2>继续阅读</h2>${related.map(x => `<a href="${x.url}">${esc(x.title)}${icon('arrow')}</a>`).join('')}</aside>` : ''}
  </article>`
}
export function missing() {
  return `<div class="landscape"></div><h1>404 · 站点未找到</h1><p>这个地址没有对应的页面。可以回到首页，或去<a href="/blog/">文章归档</a>找一找。</p>` + back
}

export function page(item, posts, base) {
  const title = esc(item.title) + (item.url === '/' ? '' : ' · JHYST')
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${esc(item.description)}">
  <meta name="author" content="JHYST">
  <link rel="canonical" href="${base}${item.url}">
  <meta property="og:url" content="${base}${item.url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${esc(item.description)}">
  <meta property="og:image" content="${base}/assets/day.webp">
  <meta property="og:type" content="${item.date ? 'article' : 'website'}">
  <link rel="icon" href="/assets/train.svg" type="image/svg+xml">
  <link rel="alternate" type="application/rss+xml" href="/feed.xml" title="JHYST">
  <script>try{document.documentElement.dataset.theme=localStorage.getItem('theme')||'light'}catch{}</script>
  <link rel="stylesheet" href="/assets/style.css">
  <script src="/assets/site.js" defer></script>
</head>
<body id="top">
  <a class="skip" href="#main">跳到正文</a>
  <div class="layout">
    <aside class="left">${sidebar(posts, item.url)}</aside>
    <main id="main">${item.content}</main>
    <aside class="right">${board(item)}${toc(item)}</aside>
    <footer><span>© ${new Date().getFullYear()} JHYST</span><a href="/">首页</a><a href="/blog/">文章</a><a href="/tags/">标签</a><a href="/feed.xml">RSS</a></footer>
  </div>
  ${dialogs(posts, item)}
</body>
</html>
`
}
