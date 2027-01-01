import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('Markdown preview supports a WYSIWYG editing mode', () => {
  for (const snippet of [
    "import { renderToStaticMarkup } from 'react-dom/server'",
    "wysiwyg: '所见即所得'",
    "wysiwyg: 'WYSIWYG'",
    "wysiwygShort: '直编'",
    "value === 'preview' || value === 'edit' || value === 'wysiwyg'",
    "const handleWysiwygInput = useCallback(() => {",
    'function markdownFromWysiwyg(root) {',
    'function markdownInlineFromNode(node, tableCell = false) {',
    'function markdownTableFromElement(table) {',
    'function markdownBlockFromElement(element) {',
    'renderToStaticMarkup(h(React.Fragment, null, renderMarkdown(text, { documentPath: absolutePath })))',
    "className: 'dsh-files-md dsh-files-md-editable'",
    'dangerouslySetInnerHTML: { __html: wysiwygHtml }',
    'onInput: handleWysiwygInput',
    "key: 'wysiwyg'",
    "title: t('wysiwyg')",
    '}, t(\'wysiwygShort\'))',
    '.dsh-files-md-editable { caret-color: var(--dsw-alias-label-primary); }',
  ]) {
    assert.ok(source.includes(snippet), `missing WYSIWYG editor support: ${snippet}`)
  }
})
