import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')

test('operation controls use visible text instead of icon-only tooltip wrappers', () => {
  assert.equal(source.includes('function enLabel'), false)
  assert.equal(source.includes("enLabel('"), false)
  const restoredTextControls = [
    "}, t('preview'))",
    "}, t('edit'))",
    "}, '−')",
    "}, '+')",
    "}, t('panel.zoomFit'))",
    "}, '1:1')",
    "text: t('panel.replaceOne')",
    "text: t('panel.replaceAll')",
    "}, 'Aa')",
    "}, t('panel.searchWholeWordShort'))",
    "}, '.*')",
    "}, t('panel.searchIgnoredShort'))",
    "}, searchReplacing ? t('panel.replacing') : t('panel.replaceAll'))",
  ]
  for (const snippet of restoredTextControls) {
    assert.ok(source.includes(snippet), `missing restored text control: ${snippet}`)
  }
})

test('new-entry text menu and later features remain present', () => {
  for (const snippet of [
    'const openNewMenu',
    "menu.kind === 'new'",
    "addItem('new-file', t('panel.newFile')",
    "addItem('new-folder', t('panel.newFolder')",
    'showSessionFiles',
    'sessionArchived',
    'forceRefreshAll',
  ]) {
    assert.ok(source.includes(snippet), `missing feature: ${snippet}`)
  }
  assert.ok(host.includes('recycleWorkspaceRoot'))
})
