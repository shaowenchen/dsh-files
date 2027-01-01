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
    "}, t('panel.zoomFitShort'))",
    "}, '1:1')",
    "text: t('panel.replaceOneShort')",
    "text: t('panel.replaceAllShort')",
    "}, 'Aa')",
    "}, t('panel.searchWholeWordShort'))",
    "}, '.*')",
    "}, t('panel.searchIgnoredShort'))",
    "}, searchReplacing ? t('panel.replacingShort') : t('panel.replaceAllShort'))",
  ]
  for (const snippet of restoredTextControls) {
    assert.ok(source.includes(snippet), `missing restored text control: ${snippet}`)
  }
})

test('new-entry text menu and later features remain present', () => {
  for (const snippet of [
    'const openNewMenu',
    "menu.kind === 'new'",
    "addItem('new-file', t('panel.newFileShort')",
    "addItem('new-folder', t('panel.newFolderShort')",
    'showSessionFiles',
    'sessionArchived',
    'forceRefreshAll',
  ]) {
    assert.ok(source.includes(snippet), `missing feature: ${snippet}`)
  }
  assert.ok(host.includes('recycleWorkspaceRoot'))
})

test('dense action areas share a clear hover highlight', () => {
  assert.ok(source.includes(
    '--dsh-files-action-hover: var(--dsw-alias-interactive-bg-hover-accent, var(--dsw-alias-interactive-bg-hover))',
  ))
  assert.ok(source.includes(
    '.dsh-files-menu-item:hover, .dsh-files-menu-item:focus-visible { background: var(--dsh-files-action-hover); outline: none; }',
  ))
  for (const selector of [
    '.dsh-files-tab:hover',
    '.dsh-files-icon-btn:hover:not(:disabled)',
    '.dsh-files-btn-ghost:hover',
    '.dsh-files-tree-row:hover',
    '.dsh-files-tab-item:hover',
    '.dsh-files-search-toggle:hover',
    '.dsh-files-quickopen-item:hover',
    '.dsh-files-search-item:hover',
    '.dsh-files-tree-status button:hover',
    '.dsh-files-mobile-sidebar-fab:hover',
    '.dsh-files-panel-select:hover',
  ]) {
    assert.ok(source.includes(selector), `missing hover rule: ${selector}`)
  }
})

test('dark theme selects text with a readable blue-tinted highlight', () => {
  assert.ok(source.includes(
    'body[data-ds-dark-theme] .dsh-files-root, body[data-ds-dark-theme] .dsh-files-panel { --dsh-files-selection-bg: #254375; }',
  ))
  assert.ok(source.includes(
    '.dsh-files-root ::selection, .dsh-files-panel ::selection { background: var(--dsh-files-selection-bg); color: inherit; }',
  ))
  assert.ok(source.includes(
    '.dsh-files-cm .cm-selectionBackground, .dsh-files-cm .cm-focused .cm-selectionBackground { background-color: var(--dsh-files-selection-bg) !important; }',
  ))
})

test('panel header matches the native Plugins page header height', () => {
  assert.ok(source.includes(
    '.dsh-files-panel-header { display: flex; align-items: center; gap: 8px; flex: none; min-width: 0; min-height: 52px; height: 52px; padding: 0 16px;',
  ))
  assert.ok(source.includes(
    '.dsh-files-panel-title { display: flex; align-items: center; margin: 0; height: 36px; font-size: 16px; font-weight: 500; line-height: 24px;',
  ))
  assert.ok(source.includes(
    '.dsh-files-panel[data-mobile="true"] .dsh-files-panel-header { height: 52px;',
  ))
})

test('header actions stay available without an open file', () => {
  assert.equal(source.includes("activeTab ? h('span', { key: 'spacer', className: 'dsh-files-spacer' }) : null"), false)
  assert.ok(source.includes("h('span', { key: 'spacer', className: 'dsh-files-spacer' }),"))
  assert.ok(source.includes(
    "          h(TooltipButton, {\n            key: 'fullscreen',\n            type: 'button',",
  ))
  assert.equal(source.includes(
    "          activeTab\n            ? h(TooltipButton, {\n              key: 'fullscreen',",
  ), false)
  assert.ok(source.includes('          locked && !immersive\n            ? h(TooltipButton, {'))
})

test('file panel has no back-to-conversation button', () => {
  assert.equal(source.includes("'panel.back'"), false)
  assert.equal(source.includes('function IconBack('), false)
  assert.equal(source.includes('const handleBack = async'), false)
  assert.equal(source.includes('onBack: canGoBack'), false)
})

test('mobile directory toggle has a visible text label', () => {
  assert.ok(source.includes("'panel.directory': '目录'"))
  assert.ok(source.includes("'panel.directory': 'Directory'"))
  assert.ok(source.includes(
    "className: 'dsh-files-icon-btn dsh-files-mobile-sidebar-toggle'",
  ))
  assert.ok(source.includes(
    "h('span', {\n                key: 'label',\n                className: 'dsh-files-mobile-sidebar-toggle-label',\n              }, t('panel.directory')),",
  ))
  assert.ok(source.includes(
    '.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-sidebar-toggle { width: auto; min-width: 40px; padding: 0 10px; gap: 4px; }',
  ))
})

test('mobile and tablet layouts cover 360-1024px without horizontal overflow', () => {
  assert.ok(source.includes(
    "window.matchMedia('(max-width: 1024px), (pointer: coarse), (max-height: 520px) and (orientation: landscape)').matches",
  ))
  assert.ok(source.includes(
    "const query = window.matchMedia('(max-width: 1024px), (pointer: coarse), (max-height: 520px) and (orientation: landscape)')",
  ))
  for (const snippet of [
    '.dsh-files-table-wrap { max-width: 100%; margin: .8em 0; overflow-x: auto;',
    'className: \'dsh-files-table-wrap\'',
    "h('td', { key: index, 'data-label': labels[index] || '' }, inlineMarkdown(cell, options))",
    '.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap table { display: block;',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-panel-header { height: auto; min-height: 52px; flex-wrap: wrap;',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-toolbar { flex-wrap: wrap;',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-icon-btn { width: 40px; height: 40px; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-input { height: 44px;',
    "className: 'dsh-files-dialog-layer dsh-files-dialog-layer-prompt'",
    "className: 'dsh-files-dialog dsh-files-dialog-prompt'",
    "enterKeyHint: 'done'",
    "event.nativeEvent?.isComposing",
    '.dsh-files-dialog-layer-prompt, .dsh-files-panel[data-mobile="true"] .dsh-files-dialog-layer-prompt { align-items: stretch;',
    '.dsh-files-quickopen, .dsh-files-panel[data-mobile="true"] .dsh-files-quickopen { width: 100%; height: 100%;',
    '.dsh-files-chat-compact .dsh-files-chat-status-row,',
    'width: min(calc(100% - 32px), 880px); height: auto; min-height: 30px; margin: 0 auto; padding: 4px 2px 2px;',
    '.dsh-files-chat-compact[data-running="true"] .dsh-files-chat-ticker { color: var(--dsw-alias-label-deep-diving, var(--dsw-alias-brand-primary)); }',
    '@media (max-width: 640px) {',
    'padding-bottom: env(safe-area-inset-bottom, 0px);',
  ]) {
    assert.ok(source.includes(snippet), `missing responsive rule: ${snippet}`)
  }
})
