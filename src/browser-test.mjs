import { chromium } from 'playwright'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { serve } from './serve.mjs'

const site = serve(0)
await once(site, 'listening')
const baseURL = 'http://127.0.0.1:' + site.address().port
let browser
try {
  browser = await chromium.launch(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {})
  const page = await browser.newPage({ baseURL })
  const errors = []
  page.setDefaultTimeout(4500)
  page.on('pageerror', error => errors.push(error.message))
  // Chrome can cancel the pending favicon read on rapid navigations. Test its URL directly.
  assert.equal((await page.request.get('/assets/train.svg')).status(), 200)
  page.on('requestfailed', request => {
    const reason = request.failure()?.errorText
    if (request.url().endsWith('/assets/train.svg') && reason === 'net::ERR_ABORTED') return
    errors.push(request.url() + ' ' + reason)
  })
  page.on('response', res => { if (res.status() >= 400 && !res.url().endsWith('/missing/')) errors.push(res.url()) })
  const size = (width, height = 920) => page.setViewportSize({ width, height })
  async function screenshot(name, fullPage = false) {
    await page.evaluate(() => document.fonts.ready)
    const path = join(tmpdir(), 'jhyst-' + name + '.png')
    await page.screenshot({ path, fullPage })
    console.log(path)
  }
  async function checkWidth() {
    const [w, sw] = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
    assert(sw <= w, page.url() + ' overflows at ' + w + 'px (' + sw + ')')
  }
  await size(1440)
  await page.goto('/')
  const scene = page.locator('.landscape canvas')
  const frame = () => scene.evaluate(c => c.toDataURL())
  const background = () => page.locator('body').evaluate(body => getComputedStyle(body).backgroundColor)
  const checkDefault = async () => {
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    assert.equal(await background(), 'rgb(6, 24, 47)')
    const color = selector => page.locator(selector).first().evaluate(el => getComputedStyle(el).color)
    assert.equal(await color('.intro p'), 'rgb(202, 221, 244)')
    assert.equal(await color('.intro a'), 'rgb(143, 185, 222)')
    assert.equal(await color('.wordmark'), 'rgb(143, 185, 222)')
    assert.equal(await color('.poem blockquote'), 'rgb(238, 244, 252)')
  }
  await checkDefault()
  await page.evaluate(() => localStorage.setItem('theme', 'light'))
  await page.reload()
  await checkDefault()
  assert.equal(await scene.evaluate(c => c.height), 86)
  assert.deepEqual(await scene.boundingBox(), { x: 329, y: 100, width: 782, height: 172 })
  const first = await frame()
  await page.waitForFunction(initial => document.querySelector('canvas').toDataURL() !== initial, first)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(150)
  const still = await frame()
  await page.waitForTimeout(250)
  assert.equal(await frame(), still, 'Animation must stop with reduced motion')
  await screenshot('desktop', true)
  await page.locator('#theme').click()
  await page.waitForLoadState('networkidle')
  assert.equal(await background(), 'rgb(245, 238, 221)')
  assert.notEqual(await frame(), still, 'Switching theme should redraw the tree canopy')
  await screenshot('light')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  await page.locator('#theme').click()
  await page.waitForLoadState('networkidle')
  await checkDefault()
  await page.keyboard.press('Control+k')
  const input = page.locator('input')
  await input.fill('zznotfound')
  await page.waitForSelector('#results:empty', { state: 'attached' })
  await page.locator('#status').filter({ hasText: '没有找到' }).waitFor()
  await input.fill('GEPA')
  await page.waitForSelector('#results a')
  await screenshot('search')
  await input.press('Enter')
  await page.waitForURL('**/blog/gepa/')
  assert.equal(await page.locator('.diagram svg').count(), 3)
  await screenshot('article')
  await page.locator('.right .toc a').nth(3).click()
  await page.waitForURL('**/#part-4')
  await page.waitForTimeout(200)
  await screenshot('flowchart')
  await page.locator('#open-search').click()
  await input.fill('断点')
  await page.locator('#results a').first().waitFor()
  await input.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/blog/checkpoints/')
  await page.goto('/blog/agent-harness/')
  assert.equal(await page.locator('.diagram svg').count(), 3)
  await page.goto('/blog/playbook/')
  assert.equal(await page.locator('.diagram svg').count(), 2)
  assert.equal(await page.locator('math[display="block"]').count(), 3)
  assert.equal(await page.locator('.prose > ol:last-child > li').count(), 24)
  await screenshot('playbook')
  await page.locator('.katex-block').first().evaluate(el => el.scrollIntoView({ block: 'center' }))
  await screenshot('playbook-math')
  for (const [i, diagram] of (await page.locator('.diagram').all()).entries()) {
    await diagram.scrollIntoViewIfNeeded()
    await diagram.screenshot({ path: join(tmpdir(), 'jhyst-playbook-diagram-' + i + '.png') })
  }
  for (const width of [1280, 1199, 900, 768, 390, 320]) {
    await size(width, 840)
    await page.goto('/')
    await checkWidth()
    assert.equal(await page.locator('.landscape').evaluate(el => el.offsetHeight), 180)
    if ([1280, 900, 390].includes(width)) await screenshot('home-' + width, true)
    for (const url of ['/blog/', '/tags/', '/blog/gepa/', '/blog/agent-harness/', '/blog/prompt-tests/', '/blog/traces/', '/blog/playbook/']) {
      await page.goto(url)
      await checkWidth()
    }
    assert(await page.locator('.katex-block').evaluateAll(blocks =>
      blocks.every(el => el.scrollWidth <= el.clientWidth)), 'Formula clipped at ' + width + 'px')
    if (width === 390) {
      await page.locator('.katex-block').nth(1).evaluate(el => el.scrollIntoView({ block: 'center' }))
      await screenshot('playbook-mobile')
    }
  }
  await size(390, 840)
  await page.goto('/')
  await page.locator('#open-menu').click()
  await screenshot('menu')
  await page.locator('#menu .mobile-links a[href="/tags/"]').click()
  await page.waitForURL('**/tags/')
  await page.locator('.tags.index a').first().click()
  assert(page.url().includes('#'))
  await page.goto('/blog/gepa/')
  await page.locator('summary').click()
  await page.locator('.inline-toc .toc a').nth(1).click()
  await page.waitForURL('**/#part-2')
  await page.goto('/missing/')
  assert.match(await page.locator('h1').innerText(), /404/)
  assert.deepEqual(errors, [])
  console.log('Passed browser tests for 6 widths, themes, search, menus, topics, diagrams and 404.')
} finally {
  await browser?.close()
  site.close()
}
