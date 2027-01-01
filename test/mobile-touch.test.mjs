import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('mobile layouts keep drawers, menus, dialogs, and wide content contained', () => {
  for (const snippet of [
    '.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tools { position: fixed; left: calc(12px + env(safe-area-inset-left, 0px)); right: calc(12px + env(safe-area-inset-right, 0px)); top: auto; bottom: calc(12px + env(safe-area-inset-bottom, 0px));',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tools .dsh-files-btn-ghost { width: 100%; justify-content: center; box-sizing: border-box; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-toolbar { flex-wrap: wrap;',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap thead { display: none; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-md pre.dsh-files-codeblock { max-width: 100%;',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-dialog { max-height: calc(100dvh - 32px); overflow-y: auto; gap: 14px; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen { width: 100%; height: 100%; max-height: 100%;',
    'maxHeight: `calc(100dvh - ${menu.y}px - 8px)`',
    'maxHeight: `calc(100dvh - ${tabMenu.y}px - 8px)`',
    'maxHeight: `calc(100dvh - ${selectionMenu.y}px - 8px)`',
  ]) {
    assert.ok(source.includes(snippet), `missing mobile containment rule: ${snippet}`)
  }
})

test('mobile touch targets and safe areas are covered without changing desktop hover controls', () => {
  for (const snippet of [
    '.dsh-files-panel[data-mobile="true"] .dsh-files-tree-action { display: inline-flex; width: 40px; height: 40px; }',
    '.dsh-files-tree-row:hover .dsh-files-tree-action, .dsh-files-tree-row:focus-within .dsh-files-tree-action { display: inline-flex; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-input { min-width: 110px; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-chat [data-composer-card] [contenteditable="true"],',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-chat [data-composer-card] button { min-width: 40px; min-height: 40px; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-md-editable { font-size: 16px; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-left { position: absolute; top: 0; left: 0; bottom: 0; width: min(var(--dsh-files-sidebar-width, 240px), 88vw); max-width: 88vw; height: 100%; z-index: 60; padding-top: env(safe-area-inset-top, 0px);',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-panel-header { height: auto; min-height: 52px; flex-wrap: wrap; row-gap: 4px; box-sizing: border-box; padding-top: calc(4px + env(safe-area-inset-top, 0px));',
    "'aria-expanded': mobileSidebarOpen ? 'true' : 'false',",
    '.dsh-files-panel[data-mobile="true"] .dsh-files-tab { min-width: 40px; }',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-banner button,',
    '.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-more > button { min-width: 40px; }',
  ]) {
    assert.ok(source.includes(snippet), `missing mobile touch/safe-area rule: ${snippet}`)
  }
})

test('mobile plugin settings keep compact switches with an expanded hit area', () => {
  for (const snippet of [
    "className: 'dsh-files-setting-switch',",
    '.dsh-files-setting-switch { position: relative; }',
    ".dsh-files-setting-switch::after { content: ''; position: absolute; inset: -12px -8px; }",
  ]) {
    assert.ok(source.includes(snippet), `missing mobile settings hit-area support: ${snippet}`)
  }
})
