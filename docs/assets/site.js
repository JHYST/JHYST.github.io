const root = document.documentElement
const themeButton = document.querySelector('#theme')
function applyTheme(theme) {
  root.dataset.theme = theme
  const label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'
  themeButton.title = label
  themeButton.setAttribute('aria-label', label)
}
applyTheme(root.dataset.theme || 'dark')
themeButton.addEventListener('click', () => {
  applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark')
  try { localStorage.setItem('jhyst:theme', root.dataset.theme) } catch {}
})

// This timetable reflects local time and the current page visit only.
const clock = document.querySelector('#clock')
const now = () => new Date().toTimeString().slice(0, 8)
document.querySelector('#arrived').textContent = 'ARR ' + now().slice(0, 5)
const tick = () => { clock.textContent = now() }
tick()
setInterval(tick, 1000)

const menu = document.querySelector('#menu')
const search = document.querySelector('#search')
const input = search.querySelector('input')
const results = document.querySelector('#results')
const statusLine = document.querySelector('#status')
document.querySelector('#open-menu').addEventListener('click', () => menu.showModal())
for (const dialog of [menu, search]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target.closest('a')) dialog.close()
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
  })
}

let entries
async function openSearch() {
  menu.close()
  search.showModal()
  input.value = ''
  input.focus()
  search.scrollTop = 0
  if (!entries) {
    statusLine.textContent = '正在读取文章…'
    try {
      const response = await fetch('/search.json')
      if (!response.ok) throw Error('Index unavailable')
      entries = await response.json()
    } catch {
      statusLine.textContent = '暂时无法读取索引，请稍后重试。'
      return
    }
  }
  renderResults()
}

function highlight(node, value, term) {
  if (!term) { node.textContent = value; return }
  const i = value.toLowerCase().indexOf(term)
  if (i < 0) { node.textContent = value; return }
  const mark = document.createElement('mark')
  mark.textContent = value.slice(i, i + term.length)
  node.append(value.slice(0, i), mark, value.slice(i + term.length))
}

function renderResults() {
  if (!entries) return
  const query = input.value.trim().toLowerCase().replace(/^#/, '')
  const terms = query.split(/\s+/)
  const hits = entries.map(post => {
    const title = post.title.toLowerCase()
    const tags = post.tags.join(' ').toLowerCase()
    const text = (post.description + ' ' + post.plain).toLowerCase()
    const weights = terms.map(t => title.includes(t) ? 5 : tags.includes(t) ? 3 : text.includes(t) ? 1 : 0)
    return { post, score: weights.every(Boolean) ? weights.reduce((a, b) => a + b) : 0 }
  }).filter(hit => hit.score).sort((a, b) => b.score - a.score)
  results.replaceChildren()
  statusLine.textContent = !query ? '全部文章与笔记' : hits.length ? '找到 ' + hits.length + ' 篇' : '没有找到相关文章，换个关键词试试。'
  for (const { post } of hits) {
    const a = document.createElement('a')
    a.href = post.url
    const title = document.createElement('strong')
    const preview = document.createElement('p')
    const term = terms[0]
    const i = post.plain.toLowerCase().indexOf(term)
    const excerpt = query && i >= 0 && !post.title.toLowerCase().includes(term)
      ? (i > 24 ? '…' : '') + post.plain.slice(Math.max(0, i - 24), i + 54) + (i + 54 < post.plain.length ? '…' : '')
      : post.description
    highlight(title, post.title, term)
    highlight(preview, excerpt, term)
    a.append(title, preview)
    results.append(a)
  }
  search.scrollTop = 0
}

document.querySelector('#open-search').addEventListener('click', openSearch)
input.addEventListener('input', renderResults)
document.addEventListener('keydown', event => {
  if (((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') ||
    (event.key === '/' && !event.metaKey && !event.ctrlKey && !search.open)) {
    event.preventDefault()
    if (search.open) search.close()
    else openSearch()
  }
  if (!search.open || event.isComposing) return
  if (event.key === 'Enter' && document.activeElement === input) {
    event.preventDefault()
    results.querySelector('a')?.click()
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    const rows = [input, ...results.children]
    const index = rows.indexOf(document.activeElement)
    if (index < 0) return
    event.preventDefault()
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
    rows[next].focus()
    if (next === 0) search.scrollTop = 0
  }
})

const headings = [...document.querySelectorAll('.prose h2[id]')]
const toc = document.querySelector('.right .toc')
if (toc) {
  let active
  function markSection() {
    const section = headings.findLast(h => h.getBoundingClientRect().top < 140)
    if (section === active) return
    active = section
    toc.querySelector('[aria-current]')?.removeAttribute('aria-current')
    if (!active) { toc.scrollTop = 0; return }
    const anchor = toc.querySelector('a[href="#' + active.id + '"]')
    anchor.setAttribute('aria-current', 'location')
    const offset = anchor.getBoundingClientRect().top - toc.getBoundingClientRect().top
    if (offset < 0 || offset + anchor.offsetHeight > toc.clientHeight) {
      toc.scrollTop += offset - toc.clientHeight / 3
    }
  }
  window.addEventListener('scroll', markSection, { passive: true })
  markSection()
}
document.querySelectorAll('.inline-toc a').forEach(link => {
  link.addEventListener('click', () => { link.closest('details').open = false })
})
