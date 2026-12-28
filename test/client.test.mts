import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DSH_LOCALES, createTestContext, loadClientBundle } from '@miorin/dsh-plugin-test-kit'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const manifest = JSON.parse(read('package.json'))
const bundle = loadClientBundle(new URL('../client.js', import.meta.url), {
  expectedId: manifest.name,
})

test('the only plugin entry is opt-in and ships localized instructions', () => {
  const patch = read(manifest.dsh.bundle.patch)
  assert.match(patch, /- id: dsh-reduce-motion\s+name: '@miorin\/dsh-reduce-motion'\s+disabled: true\s*$/)
  assert.equal(patch.match(/- id:/g)?.length, 1)
  for (const locale of DSH_LOCALES) {
    const { meta } = JSON.parse(read(`locale/${locale}.json`))
    assert.ok(meta.title && meta.description)
    const detail = locale === 'en' ? 'docs/DETAIL.md' : locale === 'zh' ? 'docs/DETAIL.zh.md' : undefined
    assert.equal(meta.detail, detail, locale)
    if (detail !== undefined) assert.ok(read(detail).trim(), locale)
  }
})

function load(after: (cleanup: () => void) => void) {
  const sheets = new Set<{ dataset: Record<string, string>; textContent: string; remove(): void }>()
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    value: {
      head: { append(node: { dataset: Record<string, string>; textContent: string; remove(): void }) { sheets.add(node) } },
      createElement(tag: string) {
        assert.equal(tag, 'style')
        return { dataset: {}, textContent: '', remove() { sheets.delete(this) } }
      },
    },
    configurable: true,
    writable: true,
  })
  after(() => {
    if (previousDocument !== undefined) Object.defineProperty(globalThis, 'document', previousDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  assert.equal(sheets.size, 0)
  function mount() {
    const ctx = createTestContext({ includeClientServices: false })
    bundle.plugin.apply(ctx)
    assert.equal(ctx.activeEffectCount, 1)
    return () => {
      ctx.disposeSync()
      ctx.assertClean()
    }
  }
  return { sheets, mount }
}

test('shares a single refcounted sheet across activations and cleans up when the last disposes', (t) => {
  const { mount, sheets } = load(fn => t.after(fn))
  const removeFirst = mount()
  assert.equal(sheets.size, 1)
  const first = [...sheets][0]
  assert.equal(first.dataset.plugin, 'dsh-reduce-motion')
  assert.equal(first.dataset.dshReduceMotion, '')
  const removeSecond = mount()
  assert.equal(sheets.size, 1)
  assert.equal([...sheets][0], first)
  removeFirst()
  removeFirst()
  assert.equal(sheets.has(first), true)
  assert.equal(sheets.size, 1)
  removeSecond()
  assert.equal(sheets.size, 0)
  mount()()
  assert.equal(sheets.size, 0)
})

test('limits overrides to known decorations and leaves interactions alone', (t) => {
  const { mount, sheets } = load(fn => t.after(fn))
  const dispose = mount()
  const [{ textContent: css }] = sheets
  assert.match(css, /_runningWhaleAnimated"\]:has\(\+ svg\[class\$="_runningWhaleStill"\]\)/)
  assert.match(css, /mask-image: none/)
  assert.match(css, /\[data-shimmer\] > span\[inert\]\[aria-hidden="true"\]/)
  for (const part of ['spinnerRotor', 'spinnerArc', 'markBusy::before', 'skeletonFill', 'secondDot', 'sendingSpinner', 'progressBar:not([style])']) {
    assert.ok(css.includes(`_${part}`), part)
  }
  assert.doesNotMatch(css, /transition:|scroll-behavior|:hover|:focus|\btransform:|\bwidth:|\[class\*=/)
  assert.doesNotMatch(css.replace(/\/\*.*?\*\//gs, ''), /\*|:root|\bbody\b|\bhtml\b/)
  dispose()
})
