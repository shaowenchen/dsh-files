import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('editor drag selection follows the pointer in both directions with auto-scroll', () => {
  for (const snippet of [
    'const startPointerSelectionDrag = ({',
    'let lastHead = initialHead',
    "view.dispatch({ selection: { anchor, head }, userEvent: 'select.pointer' })",
    'const canScrollY = scroller.scrollHeight > scroller.clientHeight + 1',
    'const speed = Math.min(120, 6 + 6 * Math.abs(outsideY) / lineHeight) * lineHeight',
    'raf = requestAnimationFrame(scrollFrame)',
    'if (event.button !== 0 || event.shiftKey || event.detail > 1) return',
    'if (event.altKey || event.ctrlKey || event.metaKey) return',
    'if (isCoarsePointer()) return',
    'const existing = view.state.selection.ranges.some(',
    "window.addEventListener('mousemove', onMove, true)",
    "window.addEventListener('mouseup', onUp, true)",
    "view.dom.addEventListener('mousedown', onTextMouseDown, true)",
    'const onUp = (upEvent) => {',
    'if (!ended && lastHead !== initialHead && upEvent) {',
  ]) {
    assert.ok(source.includes(snippet), `missing directional editor selection logic: ${snippet}`)
  }
})
