import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('minimap stays visually quiet until hover, focus, or drag', () => {
  for (const snippet of [
    '.dsh-files-minimap { position: relative; display: flex; flex-direction: column; flex: none; width: 64px;',
    'background: transparent; cursor: pointer;',
    '.dsh-files-minimap:hover .dsh-files-minimap-viewport, .dsh-files-minimap:focus-visible .dsh-files-minimap-viewport, .dsh-files-minimap[data-dragging="true"] .dsh-files-minimap-viewport { opacity: 1; }',
    '.dsh-files-minimap-viewport { position: absolute; left: 0; right: 0; border-radius: 4px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);',
    "const [dragging, setDragging] = useState(false)",
    "'data-dragging': dragging ? 'true' : undefined",
    'onLostPointerCapture: onPointerEnd',
    'viewport.overflow',
  ]) {
    assert.ok(source.includes(snippet), `missing minimap refinement: ${snippet}`)
  }
  assert.equal(source.includes('.dsh-files-minimap-viewport { position: absolute; left: -4px; right: -4px;'), false)
})
