// Optional integration test in default-workspace. Uses a temporary DSH profile and a loopback model.
import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { clickControl, composer, openPackage, packageDetail, prepare, q, sendMessage, withEnvironment } from '../../../packages/dsh-plugin-shots/dist/index.js'
import { open, type Page } from '../../../tools/dsh-web-drive/lib/page.mts'

const pluginDir = resolve(import.meta.dirname, '..')
const name = '@miorin/dsh-reduce-motion'
const running = q('[data-chat-running]')
const style = 'style[data-dsh-reduce-motion]'
const desktop = { width: 1150, height: 750, mobile: false, deviceScaleFactor: 1 }

async function drawFrames(page: Page) {
  const { session } = page
  const start = session.events.length
  await session.send('Tracing.start', {
    categories: '-*,disabled-by-default-devtools.timeline.frame', transferMode: 'ReportEvents',
  })
  await wait(2500)
  await session.send('Tracing.end')
  const complete = () => session.events.slice(start).some(e => e.method === 'Tracing.tracingComplete')
  for (let step = 0; !complete() && step < 100; step++) await wait(20)
  assert.ok(complete(), 'incomplete trace')
  return session.events.slice(start).filter(e => e.method === 'Tracing.dataCollected')
    .flatMap(e => e.params.value).filter(event => event.name === 'DrawFrame').length
}

async function observe(page: Page, enabled: boolean) {
  await page.waitFor(`Boolean(${running}?.querySelector('[data-shimmer]'))`)
  await wait(600)
  const label = await page.eval(`${running}.innerText`)
  const snapshot = await page.eval(`(() => {
    const row = ${running}
    const visible = selector => Boolean(row.querySelector(selector)?.getClientRects().length)
    const loops = document.getAnimations().filter(a => a.effect.getTiming().iterations === Infinity)
    return [document.querySelectorAll('${style}').length, visible('span[class$="_runningWhaleAnimated"]'),
      visible('svg[class$="_runningWhaleStill"]'), visible('[data-shimmer] > [inert]'),
      Boolean(row.querySelector('[role=status]')?.innerText),
      loops.some(a => a.animationName?.includes('shimmer')),
      loops.some(a => a.animationName?.includes('state-dot')),
      Boolean(document.querySelector('[data-state=ongoing] [data-side]'))]
  })()`)
  assert.deepEqual(snapshot, [Number(enabled), !enabled, enabled, !enabled, true, !enabled, !enabled, true])
  const frames = await drawFrames(page)
  assert.notEqual(await page.eval(`${running}.innerText`), label, 'elapsed time must advance')
  return frames
}

async function exercise(page: Page, locale: 'zh' | 'en') {
  await page.waitFor(`Boolean(${q(composer)})`)
  await wait(700)
  const proceed = `[...document.querySelectorAll('button')].find(b => /^(继续|Continue)$/.test(b.innerText))`
  if (await page.eval(`Boolean(${proceed})`)) {
    await page.click(proceed)
    await wait(450)
  }
  await sendMessage(page, 'Check the loading indicators', locale)
  async function toggle(enable: boolean) {
    await openPackage(page, name, locale)
    const detail = q(packageDetail(name))
    const switches = `${detail}.querySelectorAll('button[role="switch"]')`
    await page.waitFor(`${switches}.length === 2 && !${switches}[1].disabled`)
    const control = `${switches}[1]`
    assert.equal(await page.eval(`${control}.getAttribute('aria-checked')`), String(!enable))
    const hint = locale === 'zh' ? '在下方「包含的组件」' : 'in the component list below'
    await page.waitFor(`${detail}.innerText.includes('${hint}')`)
    if (enable) await clickControl(page, control, 'enable the component')
    else {
      await page.eval(`${control}.focus()`)
      await page.key('Enter')
    }
    await page.waitFor(`${control}?.getAttribute('aria-checked') === '${enable}' &&
      document.querySelectorAll('${style}').length === ${Number(enable)}`)
    await clickControl(page, q('[data-row-key^="session:"]'), 'return to the running session')
  }
  const before = await observe(page, false)
  await toggle(true)
  const enabled = await observe(page, true)
  await page.session.send('Emulation.setDeviceMetricsOverride', { ...desktop, width: 390 })
  await page.waitFor(`${running}?.querySelector('svg')?.getClientRects().length && ${running}.getBoundingClientRect().right <= innerWidth`)
  await page.session.send('Emulation.setDeviceMetricsOverride', desktop)
  await wait(500)
  await toggle(false)
  const restored = await observe(page, false)
  console.log({ locale, before, enabled, restored })
  assert.ok(enabled < Math.min(before, restored), 'expected fewer DrawFrame events')
  assert.deepEqual(page.errors(), { consoleErrors: [], exceptions: [], logErrors: [] })
}

for (const locale of ['zh', 'en'] as const) {
  const theme = locale === 'zh' ? 'light' : 'dark'
  const parent = await realpath(tmpdir())
  const root = await mkdtemp(join(parent, 'dsh-reduce-motion-'))
  const home = join(root, 'home'), workspace = join(root, 'workspace')
  try {
    await prepare(home, workspace, pluginDir, false)
    await withEnvironment({ home, workspace }, { model: { replyDelayMs: 23000 } }, theme, locale, async url => {
      const page = await open(url, { scheme: theme, viewport: desktop })
      try { await exercise(page, locale) } finally { await page.close() }
    })
  } finally {
    assert.equal(dirname(root), parent)
    assert.equal(await realpath(root), root)
    await rm(root, { recursive: true, force: true })
  }
}
