import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { strFromU8, unzipSync } from 'fflate'

const url = process.env.TEST_URL || 'http://127.0.0.1:5173/'
const target = new URL(url)
assert.ok(['127.0.0.1','localhost'].includes(target.hostname))
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 970 },
  reducedMotion: 'reduce', acceptDownloads: true,
  permissions: ['clipboard-read', 'clipboard-write'],
})
page.setDefaultTimeout(7000)
const errors = []
page.on('console', message => {
  if (message.type() === 'warning' && message.text().startsWith('You have Reduced Motion enabled')) return
  if (['error','warning'].includes(message.type())) errors.push(message.text())
})
page.on('pageerror', error => errors.push(error.message))
page.on('request', request => {
  if (new URL(request.url()).protocol.startsWith('http') && new URL(request.url()).origin !== target.origin)
    errors.push('Unexpected external request')
})
const el = selector => page.locator(selector)
const click = selector => el(selector).click()
const name = text => page.getByRole('button',{name:text,exact:true})
const resize = width => page.setViewportSize({width,height:915})
const sleep = ms => page.waitForTimeout(ms)
const range = async index => {
  await click('.period-btn')
  await el('dialog .preset').nth(index).click()
}
const counters = () => el('.counter-exact').allTextContents()
const go = async index => {
  if (page.viewportSize().width <= 960) {
    await click('.mobile-bar button')
    await el('.mobile-nav nav button').nth(index).click()
  } else await el('aside nav button').nth(index).click()
  await page.waitForFunction(i => document.querySelectorAll('aside nav button')[i]?.getAttribute('aria-current') === 'page', index)
}
async function checkWidth(label) {
  await page.evaluate(() => document.fonts.ready)
  await sleep(80)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(overflow <= 1, label + ' horizontal overflow ' + overflow + ' at ' + page.viewportSize().width)
}

try {
  await mkdir('test-results',{recursive:true})
  await page.goto(url)
  await el('.intro').waitFor()
  assert.equal(await el('.coin').evaluate(node => getComputedStyle(node).animationName),'none')
  for (const id of ['product','how','security']) {
    await click('header nav a[href="#' + id + '"]')
    await sleep(600)
    assert.equal(new URL(page.url()).hash, '#' + id)
    assert.ok(await el('#' + id).evaluate(node => node.getBoundingClientRect().top < innerHeight))
  }
  await click('header .logo')
  await click('header .nav-tools .icon-btn:first-of-type')
  await page.waitForSelector('html[data-theme="dark"]')
  for (const language of ['kk','ru','en']) {
    await el('header select').selectOption(language)
    await page.waitForSelector('html[lang="' + language + '"]')
    assert.ok(!(await el('.rate-row').first().innerText()).match(/M\d\d/))
    for (const width of [375,768,1024,1440,1920]) {
      await resize(width)
      await checkWidth(language + ' landing')
    }
  }
  await click('header .nav-tools .icon-btn:first-of-type')
  await click('.actions a')
  assert.ok(await el('form button.ink-btn').isDisabled())
  await range(1)
  const dummy = 'not-a-viewing-key'
  await el('#view-key').fill(dummy)
  await click('.key-input button')
  assert.equal(await el('#view-key').getAttribute('type'),'text')
  await click('form .text-link')
  assert.equal(await el('#view-key').inputValue(),'')
  await el('#view-key').fill(dummy)
  await click('.connect .gold-btn')
  assert.ok(!page.url().includes(dummy))
  await el('.summary').waitFor()
  assert.equal((await counters())[2],'6')
  await range(2)
  assert.deepEqual(await counters(), ['1,396,930','13.37','18'])
  await click('aside .side-logo button')
  await el('.workspace.collapsed').waitFor()
  await click('aside .side-logo button')
  await range(0)
  assert.deepEqual(await counters(), ['129,600','1.20','2'])
  await range(1)
  assert.equal((await counters())[2],'6')
  await range(3)
  assert.ok(Number((await counters())[2]) > 0)
  await range(4)
  const fields = el('.range-fields input')
  await fields.first().fill('2010-01-02')
  await fields.last().fill('2010-01-01')
  assert.ok(await el('dialog .ink-btn').isDisabled())
  await fields.first().fill('2010-01-01')
  await click('dialog .ink-btn')
  assert.equal((await counters())[2],'0')
  assert.ok(await el('.export-btn').isDisabled())
  await range(2)
  await click('.table-header button')
  const search = el('input[type=search]')
  assert.ok(await search.evaluate(input => parseFloat(getComputedStyle(input).paddingLeft) > 30))
  await search.fill('studio')
  assert.equal(await el('tbody tr').count(),2)
  await search.fill('xxx-no-match')
  await el('.empty').waitFor()
  await search.fill('')
  await click('th:nth-child(3) button')
  assert.equal(await el('td.amount_zec').first().textContent(),'0.20')
  await click('th:nth-child(3) button')
  assert.equal(await el('td.amount_zec').first().textContent(),'1.60')
  await click('.pagination button:last-child')
  assert.match(await el('.pagination span').textContent(),/9–16/)
  await el('td.memo button').first().click()
  await click('dialog .ink-btn')
  await name('Copied').waitFor()
  await page.keyboard.press('Escape')
  await go(2)
  for (const status of ['paid','partial','unpaid','overpaid','unmatched']) assert.ok(await el('.status.'+status).count())
  const unmatched = el('.matches tbody tr').filter({hasText:'Order #020 / #021'})
  await unmatched.locator('button').click()
  await el('dialog select').selectOption('020')
  await click('dialog .gold-btn')
  await unmatched.locator('.paid').waitFor()
  await go(3)
  await range(0)
  const download = page.waitForEvent('download')
  await click('.export-btn')
  const report = await download
  await report.saveAs('test-results/report.xlsx')
  const files = unzipSync(await readFile('test-results/report.xlsx'))
  const sheet = strFromU8(files['xl/worksheets/sheet1.xml'])
  assert.equal((sheet.match(/<row /g) || []).length,8)
  assert.match(sheet,/<v>129600<\/v>/)
  assert.ok(!sheet.includes('Studio Alatau'))
  await range(2)
  const fullDownload = page.waitForEvent('download')
  await click('.export-btn')
  await (await fullDownload).saveAs('test-results/period.xlsx')
  await page.emulateMedia({media:'print'})
  assert.ok(await el('aside').isHidden())
  assert.equal(await el('tbody tr').count(),18)
  await page.pdf({path:'test-results/report.pdf', format:'A4'})
  await page.emulateMedia({media:'screen'})
  await go(4)
  await name('Reset demo').click()
  await el('.summary').waitFor()
  await go(2)
  assert.ok(await unmatched.locator('.unmatched').count())
  for (const lang of ['en','ru','kk']) {
    await resize(1440)
    await el('aside select').selectOption(lang)
    for (const width of [375,768,1024,1440,1920]) {
      await resize(width)
      for (const tab of [0,1,2,3,4]) {
        await go(tab)
        await checkWidth(lang + ' page ' + tab)
      }
    }
  }
  await click('aside .clear-session')
  await el('#view-key').waitFor()
  assert.equal(await el('#view-key').inputValue(),'')
  const storage = await page.evaluate(() => [Object.keys(localStorage),Object.keys(sessionStorage)])
  assert.deepEqual(storage[0].sort(),['zledger-language','zledger-theme'])
  assert.deepEqual(storage[1],[])
  await page.goBack()
  assert.ok(await el('.payments').count() === 0)
  assert.deepEqual([...new Set(errors)],[])
  console.log('PASS navigation, language, theme, reduced motion, connection, demo, date filters, search, sorting, details, copy, reconciliation, print, XLSX, reset, clear session')
  console.log('PASS landing and 5 workspace pages × 3 locales × 5 widths. No browser errors, unexpected warnings or external requests.')
} catch (error) {
  await page.screenshot({ path:'test-results/failure.png' })
  console.error([...new Set(errors)].slice(0,5))
  throw error
} finally {
  await browser.close()
}
