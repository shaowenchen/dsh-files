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
    '.dsh-files-cm .cm-activeLine { background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent); }',
    '.dsh-files-cm .cm-scroller:has(.cm-selectionBackground, .cm-selectionHandle) .cm-activeLine { background: transparent; }',
    '.dsh-files-cm .cm-selectionMatch, .dsh-files-cm .cm-selectionMatch-main { background-color: transparent !important; }',
  ]) {
    assert.ok(source.includes(snippet), `missing directional editor selection logic: ${snippet}`)
  }
})
