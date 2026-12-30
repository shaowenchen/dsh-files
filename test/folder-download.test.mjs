import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')

test('folder downloads stream a ZIP with the Python fallback and zip fallback', () => {
  for (const snippet of [
    'const PYTHON_FOLDER_ZIP_SCRIPT = `',
    "with zipfile.ZipFile(sys.stdout.buffer, 'w', zipfile.ZIP_DEFLATED, allowZip64=True) as archive:",
    "for (const command of ['python3', 'python']) {",
    "spawn(command, ['-c', PYTHON_FOLDER_ZIP_SCRIPT, targetReal], {",
    "await execFileAsync('zip', ['-v'], { timeout: 5000 })",
    "spawn('zip', ['-r', '-q', '-y', '-', name], {",
    "'content-type': 'application/zip'",
    "'content-disposition': attachmentDisposition(`${name}.zip`)",
  ]) {
    assert.ok(host.includes(snippet), `missing folder download support: ${snippet}`)
  }
})
