import { writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const result = await build({
  entryPoints: ['src/client.js'],
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: ['es2022'],
  external: ['react', '@deepseek-ai/dsh-client-ui-primitives/client'],
  write: false,
  minify: true,
  legalComments: 'none',
})

const code = result.outputFiles[0].text
const wrapped = `window.__ModuleLoader__.load({
  id: 'dsh-files',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
${code}
    return module.exports;
  }
});
`

writeFileSync('client.js', wrapped)
console.log(`built client.js (${wrapped.length} bytes)`)
