import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

function translationEntries() {
  const zhStart = source.indexOf('      zh: {')
  const enStart = source.indexOf('      en: {')
  assert.ok(zhStart !== -1 && enStart !== -1, 'missing translation dictionaries')
  const zh = source.slice(zhStart, enStart)
  const en = source.slice(enStart, source.indexOf('\n    }\n\n    const STYLES', enStart))
  return { zh, en }
}

const shortKeyNames = [
  'wysiwygShort',
  'discardChangesShort',
  'overwriteShort',
  'reloadFromDiskShort',
  'panel.addTodoShort',
  'panel.closeAllShort',
  'panel.closeOthersShort',
  'panel.closeRightShort',
  'panel.closeTabShort',
  'panel.collapseEverythingShort',
  'panel.collapseRecursiveShort',
  'panel.copyPathShort',
  'panel.copyRelativePathShort',
  'panel.downloadFolderShort',
  'panel.expandRecursiveShort',
  'panel.lineEndingShort',
  'panel.newFileShort',
  'panel.newFolderShort',
  'panel.newSessionHereShort',
  'panel.openInBrowserShort',
  'panel.openInFileManagerShort',
  'panel.openInTabShort',
  'panel.openSessionShort',
  'panel.reopenEncodingShort',
  'panel.replaceAllShort',
  'panel.replaceOneShort',
  'panel.replacingShort',
  'panel.searchIgnoredShort',
  'panel.searchWholeWordShort',
  'panel.selectAllShort',
  'panel.uploadFilesShort',
  'panel.uploadFolderShort',
  'panel.zoomFitShort',
]

test('clickable visible labels stay within one word in both locales', () => {
  const { zh, en } = translationEntries()
  for (const key of shortKeyNames) {
    const zhMatch = new RegExp(`['"]?${key.replace('.', '\\.')}['"]?:\\s*'([^']+)'`).exec(zh)
    const enMatch = new RegExp(`['"]?${key.replace('.', '\\.')}['"]?:\\s*'([^']+)'`).exec(en)
    assert.ok(zhMatch, `missing Chinese short label: ${key}`)
    assert.ok(enMatch, `missing English short label: ${key}`)
    const zhLabel = zhMatch[1]
    const enLabel = enMatch[1]
    const zhLength = Array.from(zhLabel).length
    assert.ok(zhLength >= 2 && zhLength <= 4, `Chinese label must be 2-4 characters: ${key} -> ${zhLabel}`)
    assert.ok(!/\s/.test(zhLabel), `Chinese label must not contain spaces: ${key} -> ${zhLabel}`)
    assert.ok(/^[A-Za-z]+$/.test(enLabel), `English label must be one word: ${key} -> ${enLabel}`)
  }
})

test('shortened controls expose the full wording on hover and to assistive tech', () => {
  for (const snippet of [
    "title: t('wysiwyg')",
    "title: t('panel.openInTab')",
    "title: t('panel.reopenWithEncoding')",
    "title: t('panel.openInBrowser')",
    "title: t('reloadFromDisk')",
    "title: t('overwrite')",
    "title: fullLabel",
    "title: searchReplacing ? t('panel.replacing') : t('panel.replaceAll')",
    "title: `${t('panel.replaceOne')} (Ctrl+Shift+1)`",
    "title: t('panel.searchCase')",
    "title: t('panel.sessionTabDescription')",
    "title: t('panel.sessionTabFullTitle')",
    "function SessionFilesGuideEntry({ title, useTabInfo, t })",
    "key: SESSION_TAB_ID,",
    "props => h(SessionFilesGuideEntry, { ...props, t })",
    "confirmTitle: options.confirmTitle || options.confirmLabel || t('confirm')",
    "'aria-label': fullLabel,",
    "'aria-label': t('panel.openInTab'),",
    "'aria-label': t('panel.searchCase'),",
  ]) {
    assert.ok(source.includes(snippet), `missing full hover/accessible label: ${snippet}`)
  }
  for (const snippet of [
    "}, t('wysiwyg'))",
    "}, t('panel.openInTab'))",
    "}, t('reloadFromDisk'))",
    "}, t('overwrite'))",
    "}, t('panel.newFile'))",
    "}, t('panel.newFolder'))",
    "}, t('panel.replaceAll'))",
  ]) {
    assert.equal(source.includes(snippet), false, `visible control text still uses full copy: ${snippet}`)
  }
})
