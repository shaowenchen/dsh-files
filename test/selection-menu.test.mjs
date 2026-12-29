import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('selected text opens a custom copy and ask context menu', () => {
  assert.ok(source.includes('const openSelectionMenu = useCallback((event) => {'))
  assert.ok(source.includes("if (element.closest('.dsh-files-md, .dsh-files-pre, .dsh-files-cm') === null) return"))
  assert.ok(source.includes("kind: 'selection'"))
  assert.ok(source.includes("if (menu.kind === 'selection') {"))
  assert.ok(source.includes("addItem('copy-selection', t('panel.copy')"))
  assert.ok(source.includes("addItem('ask-selection', t('panel.ask')"))
  assert.ok(source.includes('onContextMenu: openSelectionMenu'))
})

test('copying selected text uses the clipboard with a fallback', () => {
  assert.ok(source.includes('async function copyTextToClipboard(text) {'))
  assert.ok(source.includes('clipboard.writeText(value)'))
  assert.ok(source.includes("document.execCommand('copy')"))
  assert.ok(source.includes("showNotice(t('panel.selectionCopied'))"))
})

test('ask opens a reusable in-panel tab and inserts the selection as a quote', () => {
  for (const snippet of [
    'const [askTabOpen, setAskTabOpen] = useState(false)',
    'const [askTabActive, setAskTabActive] = useState(false)',
    'const [askSessionId, setAskSessionId] = useState(\'\')',
    'const [askPendingQuote, setAskPendingQuote] = useState(null)',
    'const ensureAskSession = useCallback(async (fresh = false) => {',
    'const recoverAskSession = useCallback(async (staleSessionId) => {',
    'const askAboutSelection = useCallback((selectionText) => {',
    "setAskPendingQuote(quote)",
    'openAskTab()',
    "className: 'dsh-files-tab-item dsh-files-ask-tab'",
    "const askPane = askTabOpen",
    'pendingQuote: askPendingQuote',
    'sessionTitle: askSessionTitle',
    'insertQuoteIntoSession({',
    'input.insertQuote(quote.text, quote.summary)',
    "resolver.requestDraftInitialization(binding, {",
  ]) {
    assert.ok(source.includes(snippet), `missing Ask integration: ${snippet}`)
  }
  assert.ok(source.includes("label: t('panel.askQuoteLabel')"))
  assert.ok(source.includes("'panel.ask': '询问'"))
  assert.ok(source.includes("'panel.ask': 'Ask'"))
})

test('ask sessions are kept per workspace and recovered when stale', () => {
  assert.ok(source.includes("const ASK_SESSIONS_STORAGE_KEY = 'dsh.files.askSessions.v1'"))
  assert.ok(source.includes('function loadStoredAskSessions() {'))
  assert.ok(source.includes('function saveStoredAskSessions(sessions) {'))
  assert.ok(source.includes('askSessionsRef.current.set(workspaceId, data.sessionId)'))
  assert.ok(source.includes('return ensureAskSession(true)'))
})
