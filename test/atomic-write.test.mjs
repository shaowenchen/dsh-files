import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
const client = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('local saves use same-directory hidden temp files instead of staging directories', () => {
  for (const snippet of [
    'async function writeLocalAtomic(fs, target, bytes, options, signal) {',
    'async function createAtomicTempFile(targetPath, mode) {',
    'const tempPath = join(directory, `.${name}.${suffix}.tmp`)',
    'const suffix = randomBytes(8).toString(\'hex\')',
    'await nodeOpen(tempPath, \'wx\', mode)',
    'await handle.writeFile(bytes, signal ? { signal } : undefined)',
    'await handle.sync()',
    'await handle.chmod(mode)',
    'await renameWithRetry(tempPath, localPath)',
    'await nodeLink(tempPath, localPath)',
    'await syncLocalDirectory(dirname(localPath))',
    'versionOfLocalStat(existing)',
    'await rm(tempPath, { force: true })',
  ]) {
    assert.ok(host.includes(snippet), `missing atomic temp file handling: ${snippet}`)
  }
  assert.equal(host.includes('winc-'), false)
  assert.ok(host.includes('writeLocalAtomic(fs, target, writtenBytes, { createIfAbsent: true }'))
  assert.ok(host.includes('writeLocalAtomic(fs, target, writtenBytes, { expectedVersion: info.version }'))
  assert.ok(host.includes('writeLocalAtomic(fs, target, new TextEncoder().encode(content)'))
})

test('atomic temp artifacts stay out of directory listings and file indexes', () => {
  for (const snippet of [
    'function isAtomicTempName(name) {',
    'entries = entries.filter(entry => !isAtomicTempName(entry.name))',
    'stdout.split(\'\\n\').filter(Boolean).filter(line => !isAtomicTempName(basename(line)))',
  ]) {
    assert.ok(host.includes(snippet), `missing host temp-file filter: ${snippet}`)
  }
  assert.ok(client.includes('function isAtomicTempName(name) {'))
  assert.ok(client.includes('entries = entries.filter(entry => !isAtomicTempName(entry.name))'))
})
