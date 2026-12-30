import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('switching file tabs updates the chat directory used by @ file mentions', () => {
  for (const snippet of [
    'setChatDir(parentDirOf(tab.path))',
    'setChatLabel(tab.path)',
    "if (removedKeys.has(activeTabKey)) {\n            const nextIndex = activeIndex === -1 ? 0 : activeIndex\n            const next = remaining[Math.min(nextIndex, remaining.length - 1)]\n            setActiveTabKey(next ? next.key : '')\n            if (next) {\n              setChatDir(parentDirOf(next.path))\n              setChatLabel(next.path)\n            }\n          }",
    "onClick: () => {\n                setChatTabActive(false)\n                setAskTabActive(false)\n                setActiveTabKey(tab.key)\n                setChatDir(parentDirOf(tab.path))\n                setChatLabel(tab.path)\n              },",
  ]) {
    assert.ok(source.includes(snippet), `missing active-tab chat directory sync: ${snippet}`)
  }
})

test('Chat sessions use Insights-style titles with the active directory', () => {
  assert.ok(source.includes(
    "const chatSessionTitle = `${t('panel.askTab')} · ${chatDir !== '' ? chatDir : (askWorkspaceLabel || t('panel.chatWorkspaceRoot'))}`",
  ))
  assert.equal((source.match(/sessionTitle: chatSessionTitle/g) || []).length, 2)
  assert.ok(source.includes('          chatSessionTitle,\n          chatSessionId,'))
})

test('Chat tab label uses Insights', () => {
  assert.ok(source.includes("'panel.chatTitle': '洞察'"))
  assert.ok(source.includes("'panel.chatTitle': 'Insights'"))
  assert.ok(source.includes("'panel.closeChatTab': '关闭洞察标签页'"))
  assert.ok(source.includes("'panel.closeChatTab': 'Close Insights tab'"))
})
