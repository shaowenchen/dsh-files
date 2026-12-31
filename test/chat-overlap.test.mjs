import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('chat composer and floating chat button clear the fixed Tasks live button', () => {
  for (const snippet of [
    'body:has(.dskt-live-fab, .dskt-live) .dsh-files-chat-composer-area { padding-bottom: 60px; }',
    'body:has(.dskt-live-fab, .dskt-live) .dsh-files-chat-full [data-composer-seat] { padding-bottom: 60px; }',
    'body:has(.dskt-live-fab, .dskt-live) .dsh-files-chat-fab { bottom: 72px; }',
    'body:has(.dskt-live-fab, .dskt-live) .dsh-files-panel[data-mobile="true"] .dsh-files-chat-fab { bottom: calc(72px + env(safe-area-inset-bottom, 0px)); }',
  ]) {
    assert.ok(source.includes(snippet), `missing chat/FAB clearance: ${snippet}`)
  }
})
