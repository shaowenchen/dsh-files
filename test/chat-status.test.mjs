import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('compact chat shows the native-style whale status icon above the composer', () => {
  for (const snippet of [
    'function IconWhaleTail({ size = 14 }) {',
    "M8.844 13.742C8.967 12.328 8.45 10.4 8.45 9.65",
    "className: 'dsh-files-chat-status-whale'",
    '.dsh-files-chat-status-whale[data-running="true"] { color: var(--dsw-alias-label-deep-diving, var(--dsw-alias-brand-primary)); }',
    '@keyframes dsh-files-whale-bob',
  ]) {
    assert.ok(source.includes(snippet), `missing whale status icon: ${snippet}`)
  }
  assert.equal(source.includes('dsh-files-chat-status-dot'), false)
  assert.equal(source.includes('dsh-files-chat-status-label'), false)
})
