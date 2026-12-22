import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const manifest = JSON.parse(read('package.json'))

test('the only plugin entry is opt-in and ships localized instructions', () => {
  const patch = read(manifest.dsh.bundle.patch)
  assert.match(patch, /- id: dsh-reduce-motion\s+name: '@miorin\/dsh-reduce-motion'\s+disabled: true\s*$/)
  assert.equal(patch.match(/- id:/g)?.length, 1)
  for (const locale of ['en', 'zh', 'ja', 'de', 'es', 'fr', 'pt', 'ru']) {
    const { meta } = JSON.parse(read(`locale/${locale}.json`))
    assert.ok(meta.title && meta.description)
    const detail = locale === 'en' ? 'docs/DETAIL.md' : locale === 'zh' ? 'docs/DETAIL.zh.md' : undefined
    assert.equal(meta.detail, detail, locale)
    if (detail !== undefined) assert.ok(read(detail).trim(), locale)
  }
})

function load() {
  const sheets = new Set()
  let plugin
  const window = { __ModuleLoader__: { load(entry) {
    assert.equal(entry.id, manifest.name)
    plugin = entry.factory()
  } } }
  const document = {
    head: { append(node) { sheets.add(node) } },
    createElement(tag) {
      assert.equal(tag, 'style')
      return { dataset: {}, textContent: '', remove() { sheets.delete(this) } }
    },
  }
  runInNewContext(read('client.js'), { window, document })
  assert.equal(sheets.size, 0)
  function mount() {
    let dispose
    plugin.apply({ effect(install) { assert.equal(dispose, undefined); dispose = install() } })
    assert.equal(typeof dispose, 'function')
    return dispose
  }
  return { sheets, mount }
}

test('each activation owns a single sheet and cleans up only its own changes', () => {
  const { mount, sheets } = load()
  const removeFirst = mount()
  assert.equal(sheets.size, 1)
  const first = [...sheets][0]
  const removeSecond = mount()
  assert.equal(sheets.size, 2)
  removeFirst()
  removeFirst()
  assert.equal(sheets.has(first), false)
  assert.equal(sheets.size, 1)
  removeSecond()
  assert.equal(sheets.size, 0)
  mount()()
  assert.equal(sheets.size, 0)
})

test('limits overrides to known decorations and leaves interactions alone', () => {
  const { mount, sheets } = load()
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
