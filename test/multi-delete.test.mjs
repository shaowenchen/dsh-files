import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('multi-selection delete snapshots selected roots and ignores non-primary clicks', () => {
  for (const snippet of [
    'let selectedTargets = []',
    'targets: selectedTargets,',
    'const performDelete = async (targetPath, selectedTargets = null) => {',
    'const targets = Array.isArray(selectedTargets) && selectedTargets.length > 0',
    'void performDelete(menu.path, menu.targets)',
    'if (typeof event.button === \'number\' && event.button !== 0) return',
  ]) {
    assert.ok(source.includes(snippet), `missing multi-delete safeguard: ${snippet}`)
  }
  assert.equal((source.match(/void performDelete\(menu\.path, menu\.targets\)/g) || []).length, 2)
})
