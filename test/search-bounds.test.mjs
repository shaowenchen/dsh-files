import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')

test('project search bounds ripgrep output by lines, columns, and bytes', () => {
  for (const snippet of [
    "args.push('--max-columns', '2000')",
    "args.push('--max-columns-preview')",
    'maxLineChars = 10000',
    'maxBytes = 8 * 1024 * 1024',
    'accumulatedBytes += line.length + 1',
    'lines.length >= maxLines || accumulatedBytes >= maxBytes',
    'accumulatedBytes + buffer.length > maxBytes',
    'truncated: clippedLines',
  ]) {
    assert.ok(host.includes(snippet), `missing search bound: ${snippet}`)
  }
})
