import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('selected text opens a custom copy and ask context menu', () => {
  assert.ok(source.includes('const openTextSelectionMenu = (event) => {'))
  assert.ok(source.includes("if (element.closest('.dsh-files-md, .dsh-files-pre, .dsh-files-cm') === null) return"))
  assert.ok(source.includes("const [selectionMenu, setSelectionMenu] = useState(null)"))
  assert.ok(source.includes("'data-action': 'copy-selection'"))
  assert.ok(source.includes("'data-action': 'ask-selection'"))
  assert.ok(source.includes('onContextMenu: openTextSelectionMenu'))
  assert.ok(source.includes('onAskSelection({'))
})

test('copying selected text uses the clipboard with a fallback', () => {
  assert.ok(source.includes('async function copyTextToClipboard(text) {'))
  assert.ok(source.includes('clipboard.writeText(value)'))
  assert.ok(source.includes("document.execCommand('copy')"))
  assert.ok(source.includes("showSelectionNotice(t(ok ? 'panel.selectionCopied' : 'panel.copyFailed'))"))
})

test('ask opens a reusable in-panel tab and inserts the selection as a quote', () => {
  for (const snippet of [
    'const [askTabOpen, setAskTabOpen] = useState(false)',
    'const [askTabActive, setAskTabActive] = useState(false)',
    'const [askSessionId, setAskSessionId] = useState(\'\')',
    'const [askPendingQuote, setAskPendingQuote] = useState(null)',
    'const ensureAskSession = useCallback(async (fresh = false) => {',
    'const recoverAskSession = useCallback(async (staleSessionId) => {',
    'const askAboutSelection = useCallback((payload) => {',
    "setAskPendingQuote(quote)",
    'openAskTab()',
    "className: 'dsh-files-tab-item dsh-files-ask-tab'",
    "const askPane = askTabOpen",
    'pendingQuote: askPendingQuote',
    'sessionTitle: askSessionTitle',
    'insertQuoteIntoSession({',
    'input.insertQuote(quote.text, quote.summary)',
    "resolver.requestDraftInitialization(binding, {",
    "onAskSelection: locked ? askFromEditor : askAboutSelection",
  ]) {
    assert.ok(source.includes(snippet), `missing Ask integration: ${snippet}`)
  }
  assert.ok(source.includes("label: t('panel.askQuoteLabel')"))
  assert.ok(source.includes("'panel.ask': '洞察'"))
  assert.ok(source.includes("'panel.ask': 'Insights'"))
})

test('standalone editor selections use the same menu and route Ask to the files panel', () => {
  for (const snippet of [
    'const EditorBody = createBody(FileEditor, { onAskSelection: askFromEditor })',
    'const askFromEditor = (payload) => {',
    'dispatchSelectionAsk({',
    'const [pendingExternalAsk, setPendingExternalAsk] = useState(null)',
    'const dispose = registerSelectionAskListener(accept)',
    'const queued = takePendingSelectionAsks()',
    "if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PLUGIN_ID)",
    'if (tabsWorkspaceId !== workspaceId) return',
    'setChatDir(parentDirOf(request.path))',
  ]) {
    assert.ok(source.includes(snippet), `missing standalone editor selection flow: ${snippet}`)
  }
})

test('ask sessions are kept per workspace and recovered when stale', () => {
  assert.ok(source.includes("const ASK_SESSIONS_STORAGE_KEY = 'dsh.files.askSessions.v1'"))
  assert.ok(source.includes('function loadStoredAskSessions() {'))
  assert.ok(source.includes('function saveStoredAskSessions(sessions) {'))
  assert.ok(source.includes('askSessionsRef.current.set(workspaceId, data.sessionId)'))
  assert.ok(source.includes('return ensureAskSession(true)'))
})
