import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('Markdown preview opens rendered HTML in a browser tab', () => {
  for (const snippet of [
    'function standaloneMarkdownHtml(preview, title) {',
    'function openHtmlInBrowser(html) {',
    "const blob = new Blob([html], { type: 'text/html;charset=utf-8' })",
    '<article class="dsh-files-md">',
    'const body = preview && typeof preview.innerHTML === \'string\' ? preview.innerHTML : \'\'',
    "'data-file-path': path,",
    'markdownPreviewRef.current = element',
    'if (!isMarkdown || (mode !== \'preview\' && mode !== \'wysiwyg\') || markdownPreviewRef.current === null) return',
    'if (!openHtmlInBrowser(standaloneMarkdownHtml(markdownPreviewRef.current, path))) {',
    'if (!openHtmlInBrowser(standaloneMarkdownHtml(preview, relativePath))) {',
  ]) {
    assert.ok(source.includes(snippet), `missing rendered Markdown browser opening: ${snippet}`)
  }
})
