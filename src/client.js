import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FileTypeIcon, Switch, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { basicSetup } from 'codemirror'
import { Compartment, EditorState, Prec } from '@codemirror/state'
import { EditorView, keymap, runScopeHandlers } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import {
  SearchQuery,
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  search,
  searchPanelOpen,
  selectMatches,
  setSearchQuery,
} from '@codemirror/search'
import { tags } from '@lezer/highlight'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { rust } from '@codemirror/lang-rust'
import { java } from '@codemirror/lang-java'
import { cpp } from '@codemirror/lang-cpp'
import { sql } from '@codemirror/lang-sql'
import { xml } from '@codemirror/lang-xml'
import { yaml } from '@codemirror/lang-yaml'
import { go } from '@codemirror/lang-go'
    const h = React.createElement
    const { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useDeferredValue } = React

    function tipLabel(title, tip, fallback) {
      if (typeof tip === 'string' && tip !== '') return tip
      if (typeof title === 'string' && title !== '') return title
      return typeof fallback === 'string' ? fallback : ''
    }

    function withTooltip(label, child) {
      if (typeof label !== 'string' || label === '' || typeof Tooltip !== 'function') return child
      return h(Tooltip, {
        label,
        side: 'bottom',
        delayMs: 250,
        portal: true,
        maxWidth: 320,
      }, child)
    }

    function TooltipButton({ title, tip, children, ...props }) {
      const label = tipLabel(title, tip, props['aria-label'])
      const buttonProps = {
        ...props,
        'aria-label': props['aria-label'] || label || undefined,
      }
      if (label !== '' && typeof Tooltip !== 'function') buttonProps.title = label
      const button = h('button', buttonProps, children)
      return withTooltip(label, button)
    }

    function TooltipLink({ title, tip, children, ...props }) {
      const label = tipLabel(title, tip, props['aria-label'])
      const linkProps = {
        ...props,
        'aria-label': props['aria-label'] || label || undefined,
      }
      if (label !== '' && typeof Tooltip !== 'function') linkProps.title = label
      const link = h('a', linkProps, children)
      return withTooltip(label, link)
    }

    const PLUGIN_ID = 'dsh-files'
    const NS = 'dshFiles'
    const ADDRESS_PREFIX = 'dsh-resource://file/session/'
    const READ_ENDPOINT = '/api/dsh-files/read'
    const STAT_ENDPOINT = '/api/dsh-files/stat'
    const WRITE_ENDPOINT = '/api/dsh-files/write'
    const LIST_ENDPOINT = '/api/dsh-files/list'
    const RENAME_ENDPOINT = '/api/dsh-files/rename'
    const DELETE_ENDPOINT = '/api/dsh-files/delete'
    const CREATE_ENDPOINT = '/api/dsh-files/create'
    const PDF_ENDPOINT = '/api/dsh-files/pdf'
    const PDF_META_ENDPOINT = '/api/dsh-files/pdf-meta'
    const PDF_PAGE_ENDPOINT = '/api/dsh-files/pdf-page'
    const MKDIR_ENDPOINT = '/api/dsh-files/mkdir'
    const COPY_ENDPOINT = '/api/dsh-files/copy'
    const FILES_ENDPOINT = '/api/dsh-files/files'
    const REVEAL_ENDPOINT = '/api/dsh-files/reveal'
    const SEARCH_ENDPOINT = '/api/dsh-files/search'
    const REPLACE_ENDPOINT = '/api/dsh-files/replace'
    const SESSION_ENDPOINT = '/api/dsh-files/session'
    const OFFICE_ENDPOINT = '/api/dsh-files/office'
    const WATCH_ENDPOINT = '/api/dsh-files/watch'
    const UPLOAD_ENDPOINT = '/api/dsh-files/upload'
    const DOWNLOAD_ENDPOINT = '/api/dsh-files/download'
    const ENCODING_CHOICES = [
      { value: 'utf8', label: 'UTF-8' },
      { value: 'utf8bom', label: 'UTF-8 BOM' },
      { value: 'utf16le', label: 'UTF-16 LE' },
      { value: 'utf16be', label: 'UTF-16 BE' },
      { value: 'gb18030', label: 'GB18030' },
      { value: 'gbk', label: 'GBK' },
      { value: 'big5', label: 'Big5' },
      { value: 'shift_jis', label: 'Shift JIS' },
      { value: 'euc-jp', label: 'EUC-JP' },
      { value: 'euc-kr', label: 'EUC-KR' },
      { value: 'windows-1252', label: 'Windows-1252' },
    ]
    const WORKSPACE_STORAGE_KEY = 'dsh.files.workspaceId'
    const CHAT_HEIGHT_STORAGE_KEY = 'dsh.files.chatHeight'
    const CHAT_MINIMIZED_STORAGE_KEY = 'dsh.files.chatMinimized'
    const OUTLINE_HEIGHT_STORAGE_KEY = 'dsh.files.outlineHeight'
    const OUTLINE_COLLAPSED_STORAGE_KEY = 'dsh.files.outlineCollapsed'
    const SIDEBAR_COLLAPSED_STORAGE_KEY = 'dsh.files.sidebarCollapsed'
    const SIDEBAR_WIDTH_STORAGE_KEY = 'dsh.files.sidebarWidth'
    const SIDEBAR_WIDTH_MOBILE_STORAGE_KEY = 'dsh.files.sidebarWidth.mobile'
    const IMMERSIVE_STORAGE_KEY = 'dsh.files.immersive'
    const ASK_SESSIONS_STORAGE_KEY = 'dsh.files.askSessions.v1'
    const MAX_ASK_QUOTE_CHARS = 20000
    const SIDEBAR_MIN_WIDTH = 220
    const SIDEBAR_MAX_WIDTH = 560

    const EDITOR_EXTENSIONS = [
      'md', 'markdown', 'txt', 'text', 'log',
      'json', 'jsonc', 'yaml', 'yml', 'toml', 'ini', 'conf', 'cfg', 'env',
      'js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'cts', 'tsx',
      'css', 'scss', 'less', 'xml',
      'py', 'rb', 'go', 'rs', 'java', 'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'lua',
      'sh', 'bash', 'zsh', 'fish', 'sql',
      'vue', 'svelte', 'astro', 'gitignore',
    ]

    function isBrowserViewablePath(filePath) {
      return /\.(png|jpe?g|gif|webp|bmp|ico|svg|pdf|md|markdown|txt|text|log|json|jsonc|ya?ml|toml|ini|conf|cfg|env|js|mjs|cjs|jsx|ts|mts|cts|tsx|css|scss|less|html?|xml|py|rb|go|rs|java|c|h|cc|cpp|cxx|hpp|hh|cs|php|lua|sh|bash|zsh|fish|sql|vue|svelte|astro|gitignore|csv|tsv)$/i.test(filePath)
    }

    function isIosTouchDevice() {
      if (typeof navigator === 'undefined') return false
      const ua = typeof navigator.userAgent === 'string' ? navigator.userAgent : ''
      if (/iPad|iPhone|iPod/i.test(ua)) return true
      const touchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0
      return touchPoints > 1 && (/Macintosh/i.test(ua) || navigator.platform === 'MacIntel')
    }

    const TRANSLATIONS = {
      zh: {
        title: '编辑器',
        'panel.sessionTabTitle': '编辑',
        'panel.sessionTabFullTitle': '文件编辑器',
        'panel.sessionTabDescription': '浏览并预览当前会话目录中的文件',
        'panel.sessionViewTitle': '文件',
        'panel.currentDirectory': '当前目录',
        preview: '预览',
        edit: '编辑',
        wysiwyg: '所见即所得',
        wysiwygShort: '直编',
        save: '保存',
        saving: '正在保存…',
        saved: '已保存',
        unsaved: '有未保存的修改',
        loading: '正在读取文件…',
        mode: '视图模式',
        readonly: '只读：',
        confirmDiscard: '有未保存的修改，继续操作会丢弃这些修改。继续吗？',
        unsavedChangesTitle: '未保存的修改',
        discardChanges: '放弃修改',
        discardChangesShort: '放弃',
        reload: '重新载入',
        reloadFromDisk: '从磁盘重新载入',
        reloadFromDiskShort: '重载',
        overwrite: '覆盖保存',
        overwriteShort: '覆盖',
        staleExternal: '文件已在磁盘上变化。此时保存会发生冲突。',
        staleConflict: '文件已在磁盘上变化，本次保存未写入。',
        retry: '重试',
        'error.notFound': '文件不存在，可能已被移动或删除。',
        'panel.fileDeleted': '文件已被删除，内容保留在当前标签页中；保存可重新创建文件。',
        'error.notText': '该文件不是可读取的 UTF-8 文本。',
        'error.tooLarge': '文件超过编辑器的 4 MiB 上限。',
        'error.outsideWorkspace': '文件不在当前会话工作区内，不能通过编辑器保存。',
        'error.readOnly': '当前会话是只读模式，无法保存修改。',
        'error.sessionNotLive': '当前会话未处于活动状态，请重新打开后再保存。',
        'error.sessionNotFound': '找不到对应的会话。',
        'error.notRegularFile': '只能编辑普通文件。',
        'error.stale': '文件已在磁盘上变化，请先重新载入再保存。',
        'error.network': '无法连接到 DSH Host。',
        'error.badAddress': '无法解析这个文件地址。',
        'error.unknown': '操作失败。',
        'error.fileManagerUnavailable': '无法打开系统文件管理器。',
        'panel.title': '文件',
        'panel.directory': '目录',
        'panel.workspace': '工作区',
        'panel.selectFile': '从左侧目录选择文件',
        'panel.noWorkspace': '还没有工作区，请先在左侧添加工作区。',
        'panel.noSession': '该工作区没有可用会话，无法浏览文件。',
        'panel.loadingDir': '正在读取目录…',
        'panel.emptyDir': '没有可见条目',
        'panel.dirError': '目录读取失败',
        'panel.refresh': '刷新',
        'panel.addWorkspace': '新增工作区',
        'panel.addingWorkspace': '选择目录…',
        'panel.addWorkspaceFailed': '新增工作区失败',
        'panel.noWorkspacePlaceholder': '暂无工作区',
        'panel.selectFileHint': '选择文件后可在此编辑；Markdown 文件支持预览',
        'panel.open': '打开',
        cancel: '取消',
        confirm: '确定',
        'panel.rename': '重命名',
        'panel.delete': '删除',
        'panel.showRecycleBin': '显示回收站',
        'panel.showRecycleBinHint': '删除的文件和文件夹会移入当前 Workspace 根目录下的 .recycle，并可在目录列表中显示或隐藏。',
        'panel.showSessionFiles': '在会话中显示文件',
        'panel.showSessionFilesHint': '控制 Session 标签栏中的“文件”标签页是否显示；不影响独立的文件面板和右侧栏文件编辑器。',
        'panel.settingSaveFailed': '保存设置失败。',
        'panel.addTodo': '添加到待办',
        'panel.addTodoShort': '待办',
        'panel.addTodoAdded': '已添加到待办',
        'panel.addTodoAddedMany': '已添加 {count} 个待办',
        'panel.addTodoFailed': '添加待办失败：{message}',
        'panel.copyPath': '复制路径',
        'panel.copyPathShort': '路径',
        'panel.copyRelativePath': '复制相对路径',
        'panel.copyRelativePathShort': '相对',
        'panel.newFile': '新建文件',
        'panel.newFileShort': '文件',
        'panel.newFolder': '新建文件夹',
        'panel.newFolderShort': '文件夹',
        'panel.newFileOrFolder': '新建文件或文件夹',
        'panel.copy': '复制',
        'panel.ask': '洞察',
        'panel.cut': '剪切',
        'panel.paste': '粘贴',
        'panel.closeTab': '关闭标签页',
        'panel.closeTabShort': '关闭',
        'panel.closeChatTab': '关闭洞察标签页',
        'panel.closeAskTab': '关闭洞察标签页',
        'panel.reloadTab': '重新载入标签页',
        'panel.closeOthers': '关闭其他标签页',
        'panel.closeOthersShort': '其他',
        'panel.closeRight': '关闭右侧标签页',
        'panel.closeRightShort': '右侧',
        'panel.closeAll': '关闭全部标签页',
        'panel.closeAllShort': '全部',
        'panel.newFolderPrompt': '文件夹名称',
        'panel.invalidPaste': '不能粘贴到自身或其子目录中',
        'panel.quickOpen': '快速打开文件',
        'panel.minimap': '缩略图',
        'panel.minimapHint': '点击或拖动缩略图快速滚动',
        'panel.quickOpenPlaceholder': '输入文件名或路径…',
        'panel.quickOpenLoading': '正在读取文件列表…',
        'panel.quickOpenEmpty': '没有匹配的文件',
        'panel.searchInFiles': '在文件中搜索',
        'panel.searchPlaceholder': '在文件中搜索…',
        'panel.searchLoading': '正在搜索…',
        'panel.searchEmpty': '没有匹配结果',
        'panel.searchCase': '区分大小写',
        'panel.searchWholeWord': '全词匹配',
        'panel.searchWholeWordShort': '全词',
        'panel.searchRegex': '正则表达式',
        'panel.searchInclude': '包含文件',
        'panel.searchIncludePlaceholder': '包含：src, *.rs',
        'panel.searchExclude': '排除文件',
        'panel.searchExcludePlaceholder': '排除：dist, *.min.js',
        'panel.searchIncludeIgnored': '包含被忽略的文件',
        'panel.searchIgnoredShort': '忽略',
        'panel.searchReplace': '替换为…',
        'panel.replaceAll': '全部替换',
        'panel.replaceAllShort': '全部',
        'panel.replaceAllConfirm': '确定替换所有匹配项吗？此操作会直接修改文件。',
        'panel.replacing': '正在替换…',
        'panel.replacingShort': '替换中',
        'panel.replaced': '已替换',
        'panel.replaceSkipped': '跳过',
        'panel.filterTree': '筛选文件…',
        'panel.clearFilter': '清除筛选',
        'panel.noMatches': '没有匹配项',
        'panel.expandRecursive': '展开全部子目录',
        'panel.expandRecursiveShort': '展开',
        'panel.collapseRecursive': '折叠全部子目录',
        'panel.collapseRecursiveShort': '折叠',
        'panel.collapseEverything': '折叠全部',
        'panel.collapseEverythingShort': '折叠',
        'panel.selectAll': '全选可见项',
        'panel.selectAllShort': '全选',
        'panel.encoding': '编码',
        'panel.lineEnding': '换行符',
        'panel.lineEndingShort': '换行',
        'panel.reopenWithEncoding': '按当前编码解析',
        'panel.reopenEncodingShort': '解析',
        'panel.moreTools': '更多',
        'panel.chatTitle': '洞察',
        'panel.askTab': '洞察',
        'panel.chatMinimize': '收起为悬浮图标',
        'panel.chatRestore': '展开对话',
        'panel.chatWorkspaceRoot': '工作区根目录',
        'panel.chatPlaceholder': '在当前目录开始对话…',
        'panel.chatRunning': '运行中…',
        'panel.chatReady': '就绪',
        'panel.chatIdle': '空闲',
        'panel.chatStatusError': '连接异常',
        'panel.chatLoading': '正在加载对话…',
        'panel.chatExpand': '展开完整对话',
        'panel.openSessionDetail': '跳转到会话详情',
        'panel.find': '查找',
        'panel.replace': '替换',
        'panel.findNext': '下一个匹配',
        'panel.findPrevious': '上一个匹配',
        'panel.replaceOne': '替换当前',
        'panel.replaceOneShort': '替换',
        'panel.matchCase': '区分大小写',
        'panel.wholeWord': '全词匹配',
        'panel.useRegex': '正则表达式',
        'panel.toggleReplace': '展开/收起替换',
        'panel.closeFind': '关闭查找',
        'panel.findNoResults': '无结果',
        'panel.findInvalidRegex': '正则表达式无效',
        'panel.selectAllMatches': '选中全部匹配',
        'panel.chatUnavailable': '会话服务不可用',
        'panel.draftRecovered': '已恢复上次未保存的草稿',
        'panel.newSessionHere': '在此新建会话',
        'panel.newSessionHereShort': '会话',
        'panel.outline': '标题',
        'panel.fullscreen': '全屏编辑',
        'panel.exitFullscreen': '退出全屏',
        'panel.collapseSidebar': '折叠侧边栏',
        'panel.expandSidebar': '展开侧边栏',
        'panel.resizeSidebar': '调整文件树宽度',
        'panel.outlineResize': '调整大纲高度',
        'panel.collapseOutline': '折叠标题大纲',
        'panel.expandOutline': '展开标题大纲',
        'panel.openSession': '打开会话',
        'panel.openSessionShort': '会话',
        'panel.uploadFiles': '上传文件',
        'panel.uploadFilesShort': '上传',
        'panel.uploadFolder': '上传文件夹',
        'panel.uploadFolderShort': '目录',
        'panel.uploading': '正在上传…',
        'panel.uploaded': '已上传',
        'panel.download': '下载',
        'panel.downloadFolder': '下载文件夹',
        'panel.downloadFolderShort': '下载',
        'error.uploadTooLarge': '文件超过上传大小限制。',
        'panel.openInFileManager': '在文件管理器中打开',
        'panel.openInFileManagerShort': '定位',
        'panel.sessionCreated': '已创建会话',
        'panel.sessionReused': '已复用已有会话',
        'panel.officeLoading': '正在转换 Office 文档…',
        'error.officeUnavailable': 'Office 预览服务不可用。',
        'error.officeTooLarge': 'Office 文件过大，无法预览。',
        'error.officeInvalid': '无法解析该 Office 文件。',
        'error.officeTimeout': 'Office 转换超时。',
        'error.officeBusy': 'Office 转换队列繁忙，请稍后重试。',
        'error.officeFailed': 'Office 预览失败。',
        'error.searchInvalid': '搜索表达式无效。',
        'error.badEncoding': '文件编码不支持或无法保存该文本。',
        'panel.refreshDir': '刷新目录',
        'panel.renamePrompt': '新文件名',
        'panel.newFilePrompt': '文件名',
        'panel.deleteConfirmOne': '确定删除 {name}？',
        'panel.deleteConfirmMany': '确定删除选中的 {count} 项？',
        'panel.movedToTrash': '已移到回收站',
        'panel.deleted': '已删除',
        'panel.invalidName': '名称不能为空，也不能包含 / 或 \\',
        'panel.copied': '已复制路径',
        'panel.copiedAs': '已复制为',
        'panel.movedAs': '已移动到',
        'panel.selectionCopied': '已复制',
        'panel.copyFailed': '复制失败',
        'panel.askQuoteLabel': '选中文本',
        'panel.selectionMenu': '文本选区操作',
        'panel.openInTab': '新标签页打开',
        'panel.openInTabShort': '标签页',
        'panel.openInBrowser': '浏览器打开',
        'panel.openInBrowserShort': '浏览器',
        'panel.charCountTitle': '字符数',
        'panel.charCountCjk': '中文',
        'panel.charCountLatin': '英文',
        'panel.zoomIn': '放大',
        'panel.zoomOut': '缩小',
        'panel.zoomFit': '适应窗口',
        'panel.zoomFitShort': '适应',
        'panel.zoomActual': '原始比例',
        'error.alreadyExists': '已存在同名文件或目录。',
        'error.unsupported': '暂不支持对目录或该类型文件执行此操作。',
        'error.samePath': '源路径和目标路径相同。',
        'error.notPdf': '该文件不是有效的 PDF。',
        'error.moveIncomplete': '文件已复制，但源文件未能删除。',
      },
      en: {
        title: 'Editor',
        'panel.sessionTabTitle': 'Editor',
        'panel.sessionTabFullTitle': 'File editor',
        'panel.sessionTabDescription': 'Browse and preview files in the current session directory',
        'panel.sessionViewTitle': 'Files',
        'panel.currentDirectory': 'Current folder',
        preview: 'Preview',
        edit: 'Edit',
        wysiwyg: 'WYSIWYG',
        wysiwygShort: 'WYSIWYG',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved',
        unsaved: 'Unsaved changes',
        loading: 'Loading file…',
        mode: 'View mode',
        readonly: 'Read-only: ',
        confirmDiscard: 'You have unsaved changes. Continuing discards them. Continue?',
        unsavedChangesTitle: 'Unsaved changes',
        discardChanges: 'Discard changes',
        discardChangesShort: 'Discard',
        reload: 'Reload',
        reloadFromDisk: 'Reload from disk',
        reloadFromDiskShort: 'Reload',
        overwrite: 'Overwrite',
        overwriteShort: 'Overwrite',
        staleExternal: 'The file changed on disk. Saving will conflict.',
        staleConflict: 'The file changed on disk. Your save was not applied.',
        retry: 'Retry',
        'error.notFound': 'The file does not exist or was moved.',
        'panel.fileDeleted': 'This file was deleted. Its content remains in this tab; saving recreates it.',
        'error.notText': 'This file is not readable UTF-8 text.',
        'error.tooLarge': 'The file exceeds the 4 MiB editor limit.',
        'error.outsideWorkspace': 'The file is outside the Session workspace and cannot be saved from the editor.',
        'error.readOnly': 'The Session is read-only, so changes cannot be saved.',
        'error.sessionNotLive': 'The Session is not live. Reopen it before saving.',
        'error.sessionNotFound': 'The Session is not available.',
        'error.notRegularFile': 'Only regular files can be edited.',
        'error.stale': 'The file changed on disk. Reload it before saving.',
        'error.network': 'Could not reach the DSH Host.',
        'error.badAddress': 'The editor could not resolve this file address.',
        'error.unknown': 'The operation failed.',
        'error.fileManagerUnavailable': 'Unable to open the system file manager.',
        'panel.title': 'Files',
        'panel.directory': 'Directory',
        'panel.workspace': 'Workspace',
        'panel.selectFile': 'Select a file from the tree on the left',
        'panel.noWorkspace': 'No workspaces yet. Add a workspace from the left sidebar first.',
        'panel.noSession': 'This workspace has no available Session, so its files cannot be browsed.',
        'panel.loadingDir': 'Reading directory…',
        'panel.emptyDir': 'No visible entries',
        'panel.dirError': 'Could not read the directory',
        'panel.refresh': 'Refresh',
        'panel.addWorkspace': 'Add workspace',
        'panel.addingWorkspace': 'Choosing folder…',
        'panel.addWorkspaceFailed': 'Could not add the workspace',
        'panel.noWorkspacePlaceholder': 'No workspace',
        'panel.selectFileHint': 'Choose a file to edit it here; Markdown files also have a preview',
        'panel.open': 'Open',
        cancel: 'Cancel',
        confirm: 'Confirm',
        'panel.rename': 'Rename',
        'panel.delete': 'Delete',
        'panel.showRecycleBin': 'Show recycle bin',
        'panel.showRecycleBinHint': 'Move deleted files and folders into .recycle under the workspace root and show or hide it in the tree.',
        'panel.showSessionFiles': 'Show Files in sessions',
        'panel.showSessionFilesHint': 'Show the Files tab in Session view tabs; the standalone Files panel and right-sidebar File editor stay available.',
        'panel.settingSaveFailed': 'Could not save the setting.',
        'panel.addTodo': 'Add to Tasks',
        'panel.addTodoShort': 'Tasks',
        'panel.addTodoAdded': 'Added to Tasks',
        'panel.addTodoAddedMany': 'Added {count} tasks',
        'panel.addTodoFailed': 'Could not add task: {message}',
        'panel.copyPath': 'Copy path',
        'panel.copyPathShort': 'Path',
        'panel.copyRelativePath': 'Copy relative path',
        'panel.copyRelativePathShort': 'Relative',
        'panel.newFile': 'New file',
        'panel.newFileShort': 'File',
        'panel.newFolder': 'New folder',
        'panel.newFolderShort': 'Folder',
        'panel.newFileOrFolder': 'New file or folder',
        'panel.copy': 'Copy',
        'panel.ask': 'Insights',
        'panel.cut': 'Cut',
        'panel.paste': 'Paste',
        'panel.closeTab': 'Close tab',
        'panel.closeTabShort': 'Close',
        'panel.closeChatTab': 'Close Insights tab',
        'panel.closeAskTab': 'Close Insights tab',
        'panel.reloadTab': 'Reload tab',
        'panel.closeOthers': 'Close other tabs',
        'panel.closeOthersShort': 'Others',
        'panel.closeRight': 'Close tabs to the right',
        'panel.closeRightShort': 'Right',
        'panel.closeAll': 'Close all tabs',
        'panel.closeAllShort': 'All',
        'panel.newFolderPrompt': 'Folder name',
        'panel.invalidPaste': 'Cannot paste a folder into itself or a subfolder',
        'panel.quickOpen': 'Quick open',
        'panel.minimap': 'Minimap',
        'panel.minimapHint': 'Click or drag the minimap to scroll',
        'panel.quickOpenPlaceholder': 'Type a file name or path…',
        'panel.quickOpenLoading': 'Loading files…',
        'panel.quickOpenEmpty': 'No matching files',
        'panel.searchInFiles': 'Search in files',
        'panel.searchPlaceholder': 'Search in files…',
        'panel.searchLoading': 'Searching…',
        'panel.searchEmpty': 'No matches',
        'panel.searchCase': 'Match case',
        'panel.searchWholeWord': 'Whole word',
        'panel.searchWholeWordShort': 'Word',
        'panel.searchRegex': 'Regular expression',
        'panel.searchInclude': 'Include files',
        'panel.searchIncludePlaceholder': 'Include: src, *.rs',
        'panel.searchExclude': 'Exclude files',
        'panel.searchExcludePlaceholder': 'Exclude: dist, *.min.js',
        'panel.searchIncludeIgnored': 'Include ignored files',
        'panel.searchIgnoredShort': 'Ignored',
        'panel.searchReplace': 'Replace with…',
        'panel.replaceAll': 'Replace all',
        'panel.replaceAllShort': 'All',
        'panel.replaceAllConfirm': 'Replace all matches? This modifies files directly.',
        'panel.replacing': 'Replacing…',
        'panel.replacingShort': 'Replacing',
        'panel.replaced': 'Replaced',
        'panel.replaceSkipped': 'skipped',
        'panel.filterTree': 'Filter files…',
        'panel.clearFilter': 'Clear filter',
        'panel.noMatches': 'No matching items',
        'panel.expandRecursive': 'Expand all folders',
        'panel.expandRecursiveShort': 'Expand',
        'panel.collapseRecursive': 'Collapse all folders',
        'panel.collapseRecursiveShort': 'Collapse',
        'panel.collapseEverything': 'Collapse everything',
        'panel.collapseEverythingShort': 'Collapse',
        'panel.selectAll': 'Select all visible items',
        'panel.selectAllShort': 'Select',
        'panel.encoding': 'Encoding',
        'panel.lineEnding': 'Line ending',
        'panel.lineEndingShort': 'Newline',
        'panel.reopenWithEncoding': 'Decode with encoding',
        'panel.reopenEncodingShort': 'Decode',
        'panel.moreTools': 'More',
        'panel.chatTitle': 'Insights',
        'panel.askTab': 'Insights',
        'panel.chatMinimize': 'Minimize to floating icon',
        'panel.chatRestore': 'Open chat',
        'panel.chatWorkspaceRoot': 'Workspace root',
        'panel.chatPlaceholder': 'Start a conversation in this folder…',
        'panel.chatRunning': 'Running…',
        'panel.chatReady': 'Ready',
        'panel.chatIdle': 'Idle',
        'panel.chatStatusError': 'Connection error',
        'panel.chatLoading': 'Loading conversation…',
        'panel.chatExpand': 'Open full chat',
        'panel.openSessionDetail': 'Open session details',
        'panel.find': 'Find',
        'panel.replace': 'Replace',
        'panel.findNext': 'Next match',
        'panel.findPrevious': 'Previous match',
        'panel.replaceOne': 'Replace',
        'panel.replaceOneShort': 'Replace',
        'panel.matchCase': 'Match case',
        'panel.wholeWord': 'Whole word',
        'panel.useRegex': 'Regular expression',
        'panel.toggleReplace': 'Toggle replace',
        'panel.closeFind': 'Close find',
        'panel.findNoResults': 'No results',
        'panel.findInvalidRegex': 'Invalid regular expression',
        'panel.selectAllMatches': 'Select all matches',
        'panel.chatUnavailable': 'Session service unavailable',
        'panel.draftRecovered': 'Recovered the last unsaved draft',
        'panel.newSessionHere': 'New session here',
        'panel.newSessionHereShort': 'Session',
        'panel.outline': 'Outline',
        'panel.fullscreen': 'Fullscreen editor',
        'panel.exitFullscreen': 'Exit fullscreen',
        'panel.collapseSidebar': 'Collapse sidebar',
        'panel.expandSidebar': 'Expand sidebar',
        'panel.resizeSidebar': 'Resize file tree',
        'panel.outlineResize': 'Resize outline',
        'panel.collapseOutline': 'Collapse outline',
        'panel.expandOutline': 'Expand outline',
        'panel.openSession': 'Open session',
        'panel.openSessionShort': 'Session',
        'panel.uploadFiles': 'Upload files',
        'panel.uploadFilesShort': 'Upload',
        'panel.uploadFolder': 'Upload folder',
        'panel.uploadFolderShort': 'Directory',
        'panel.uploading': 'Uploading…',
        'panel.uploaded': 'Uploaded',
        'panel.download': 'Download',
        'panel.downloadFolder': 'Download folder',
        'panel.downloadFolderShort': 'Download',
        'error.uploadTooLarge': 'The file exceeds the upload size limit.',
        'panel.openInFileManager': 'Open in file manager',
        'panel.openInFileManagerShort': 'Reveal',
        'panel.sessionCreated': 'Session created',
        'panel.sessionReused': 'Reused existing session',
        'panel.officeLoading': 'Converting Office document…',
        'error.officeUnavailable': 'Office preview service is unavailable.',
        'error.officeTooLarge': 'The Office file is too large to preview.',
        'error.officeInvalid': 'The Office file could not be parsed.',
        'error.officeTimeout': 'Office conversion timed out.',
        'error.officeBusy': 'The Office converter is busy. Try again shortly.',
        'error.officeFailed': 'Office preview failed.',
        'error.searchInvalid': 'The search expression is invalid.',
        'error.badEncoding': 'The file encoding is unsupported or cannot represent this text.',
        'panel.refreshDir': 'Refresh folder',
        'panel.renamePrompt': 'New file name',
        'panel.newFilePrompt': 'File name',
        'panel.deleteConfirmOne': 'Delete {name}?',
        'panel.deleteConfirmMany': 'Delete {count} selected items?',
        'panel.movedToTrash': 'Moved to Trash',
        'panel.deleted': 'Deleted',
        'panel.invalidName': 'A name cannot be empty or contain / or \\',
        'panel.copied': 'Path copied',
        'panel.copiedAs': 'Copied as',
        'panel.movedAs': 'Moved to',
        'panel.selectionCopied': 'Copied',
        'panel.copyFailed': 'Copy failed',
        'panel.askQuoteLabel': 'Selected text',
        'panel.selectionMenu': 'Selection actions',
        'panel.openInTab': 'Open in new tab',
        'panel.openInTabShort': 'Tab',
        'panel.openInBrowser': 'Open in browser',
        'panel.openInBrowserShort': 'Browser',
        'panel.charCountTitle': 'Character count',
        'panel.charCountCjk': 'CJK',
        'panel.charCountLatin': 'EN',
        'panel.zoomIn': 'Zoom in',
        'panel.zoomOut': 'Zoom out',
        'panel.zoomFit': 'Fit to window',
        'panel.zoomFitShort': 'Fit',
        'panel.zoomActual': 'Actual size',
        'error.alreadyExists': 'A file or folder with that name already exists.',
        'error.unsupported': 'This operation is not supported for that folder or file type yet.',
        'error.samePath': 'The source and destination are the same file.',
        'error.notPdf': 'This file is not a valid PDF.',
        'error.moveIncomplete': 'The file was copied but the source could not be removed.',
      },
    }

    const STYLES = `
.dsh-files-root { display: flex; flex-direction: column; flex: 1; width: 100%; min-width: 0; height: 100%; min-height: 0; box-sizing: border-box; overflow: hidden; outline: none; color: var(--dsw-alias-label-primary); background: transparent; font-family: var(--dsw-font-family, inherit); }
.dsh-files-root { -webkit-user-select: text !important; user-select: text !important; }
.dsh-files-panel { -webkit-user-select: text !important; user-select: text !important; }
.dsh-files-root, .dsh-files-panel { --dsh-files-selection-bg: rgba(59, 130, 246, .55); --dsh-files-action-hover: var(--dsw-alias-interactive-bg-hover-accent, var(--dsw-alias-interactive-bg-hover)); }
.dsh-files-root ::selection, .dsh-files-panel ::selection { background: var(--dsh-files-selection-bg); color: inherit; }
.dsh-files-pre, .dsh-files-md, .dsh-files-cm .cm-content, .dsh-files-chat-ticker, .dsh-files-chat-tab-pane, .dsh-files-chat-composer-area { -webkit-user-select: text !important; user-select: text !important; }
.dsh-files-toolbar { display: flex; align-items: center; gap: 8px; flex: none; min-height: 38px; padding: 6px 10px; border-bottom: .5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); }
.dsh-files-group { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-2); }
.dsh-files-tab { appearance: none; border: none; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 18px; padding: 4px 10px; border-radius: calc(var(--dsw-radius-sm) - 2px); cursor: pointer; transition: background .12s ease, color .12s ease; }
.dsh-files-tab:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-tab[aria-pressed="true"] { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); box-shadow: 0 0 0 .5px var(--dsw-alias-border-l1); }
.dsh-files-spacer { flex: 1; }
.dsh-files-status { color: var(--dsw-alias-label-secondary); font-size: 11.5px; white-space: nowrap; }
.dsh-files-char-count { display: inline-flex; align-items: baseline; gap: 0; flex: 0 1 auto; min-width: 0; overflow: hidden; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; text-overflow: ellipsis; }
.dsh-files-panel[data-mobile="true"] .dsh-files-char-count { font-size: 10px; }
.dsh-files-format-select { height: 24px; max-width: 120px; padding: 0 4px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11.5px; cursor: pointer; }
.dsh-files-format-select:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-icon-select-wrap { position: relative; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 28px; height: 28px; border-radius: var(--dsw-radius-sm); color: var(--dsw-alias-label-secondary); }
.dsh-files-icon-select-wrap:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-icon-select-wrap:focus-within { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: -2px; }
.dsh-files-icon-select-wrap .dsh-files-format-select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.dsh-files-icon-select-icon { display: inline-flex; pointer-events: none; }
.dsh-files-chat { position: relative; flex: none; display: flex; flex-direction: column; gap: 6px; max-height: 42%; box-sizing: border-box; padding: 8px 12px 10px; border-top: .5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); }
.dsh-files-chat-compact { height: auto; min-height: 0; max-height: 70%; padding: 0; gap: 0; overflow: hidden; }
.dsh-files-chat-full { flex: 1; width: 100%; height: 100%; max-height: none; padding: 0; gap: 0; border-top: 0; background: var(--dsw-alias-bg-base); }
.dsh-files-chat-status-row { display: flex; align-items: center; gap: 8px; flex: none; height: 30px; margin-top: auto; padding: 0 10px; border-bottom: .5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); box-sizing: border-box; }
.dsh-files-chat-status-left { display: inline-flex; align-items: center; gap: 6px; flex: none; min-width: 0; }
.dsh-files-chat-status-whale { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 14px; height: 14px; color: var(--dsw-alias-label-tertiary); }
.dsh-files-chat-status-whale svg { display: block; }
.dsh-files-chat-status-whale[data-running="true"] { color: var(--dsw-alias-label-deep-diving, var(--dsw-alias-brand-primary)); }
.dsh-files-chat-status-whale[data-loading="true"] { color: var(--dsw-alias-state-warn-primary); }
.dsh-files-chat-status-whale[data-error="true"] { color: var(--dsw-alias-state-error-primary); }
@media (prefers-reduced-motion: no-preference) {
  .dsh-files-chat-status-whale[data-running="true"] { animation: dsh-files-whale-bob 1.6s ease-in-out infinite; }
}
@keyframes dsh-files-whale-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.5px); } }
.dsh-files-chat-ticker { flex: 1; min-width: 0; overflow-x: auto; overflow-y: hidden; white-space: nowrap; scrollbar-width: none; scroll-behavior: smooth; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 16px; }
.dsh-files-chat-ticker::-webkit-scrollbar { display: none; }
.dsh-files-chat-expand { appearance: none; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsh-files-chat-expand:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-chat-composer-area { display: flex; flex: none; flex-direction: column; min-height: 0; border-top: .5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
.dsh-files-chat-composer-native { display: flex; flex: none; flex-direction: column; width: 100%; min-width: 0; min-height: 0; }
.dsh-files-chat-composer-native [data-composer-seat] div:has(> [class*="_dock"]) { padding-bottom: 0 !important; }
.dsh-files-chat-composer-native [data-composer-seat] [class*="_dock"] { display: none !important; }
.dsh-files-chat-composer-placeholder { padding: 8px 12px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.dsh-files-chat-tab-pane { flex-direction: column; }
.dsh-files-tab-item[data-kind="chat"] .dsh-files-tab-icon { color: var(--dsw-alias-brand-primary); }
@keyframes dsh-files-chat-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
.dsh-files-chat-minimize { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer; }
.dsh-files-chat-minimize:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-chat-fab { position: absolute; right: 16px; bottom: 16px; z-index: 20; display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; padding: 0; border: .5px solid var(--dsw-alias-border-l2); border-radius: 50%; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-panel); cursor: pointer; }
.dsh-files-chat-fab:hover { background: var(--dsh-files-action-hover); }
.dsh-files-chat-fab-dot { position: absolute; top: 7px; right: 7px; width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px var(--dsw-alias-bg-layer-1); }
/* Keep chat controls clear of the fixed bottom-right Tasks live FAB. */
body:has(.dskt-live-fab, .dskt-live) .dsh-files-chat-composer-area { padding-bottom: 60px; }
body:has(.dskt-live-fab, .dskt-live) .dsh-files-chat-full [data-composer-seat] { padding-bottom: 60px; }
body:has(.dskt-live-fab, .dskt-live) .dsh-files-chat-fab { bottom: 72px; }
body:has(.dskt-live-fab, .dskt-live) .dsh-files-panel[data-mobile="true"] .dsh-files-chat-fab { bottom: calc(72px + env(safe-area-inset-bottom, 0px)); }
.dsh-files-chat-native { display: flex; flex: 1; width: 100%; min-width: 0; min-height: 0; }
.dsh-files-chat-native > * { flex: 1; min-width: 0; min-height: 0; }
.dsh-files-chat-placeholder { padding: 4px 2px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.dsh-files-chat-error { flex: none; font-size: 11.5px; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.dsh-files-save { appearance: none; display: inline-flex; align-items: center; justify-content: center; height: 28px; padding: 0 12px; border: none; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)); color: var(--dsw-alias-label-primary-foreground, #fff); font: inherit; font-size: 12px; font-weight: 500; cursor: pointer; transition: background .12s ease, opacity .12s ease; }
.dsh-files-save:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary)); }
.dsh-files-save:disabled { opacity: .45; cursor: default; }
.dsh-files-btn-ghost { appearance: none; display: inline-flex; align-items: center; height: 28px; padding: 0 10px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer; transition: background .12s ease, color .12s ease; }
.dsh-files-btn-ghost:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-banner { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; flex: none; padding: 6px 10px; font-size: 12px; border-bottom: .5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.dsh-files-banner[data-tone="error"] { color: var(--dsw-alias-state-error-primary); }
.dsh-files-banner[data-tone="warn"] { color: var(--dsw-alias-state-warn-primary); }
.dsh-files-banner button { appearance: none; border: .5px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; padding: 2px 9px; border-radius: var(--dsw-radius-sm); cursor: pointer; }
.dsh-files-banner button:hover { background: var(--dsh-files-action-hover); }
.dsh-files-editor { flex: 1; min-height: 0; width: 100%; box-sizing: border-box; resize: none; border: none; outline: none; background: transparent; color: var(--dsw-alias-label-primary); font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); font-size: 13px; line-height: 1.7; padding: 16px 20px; tab-size: 2; overflow: auto; }
.dsh-files-pre { flex: 1; min-height: 0; margin: 0; overflow: auto; padding: 16px 20px; white-space: pre; font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); font-size: 13px; line-height: 1.7; color: var(--dsw-alias-label-primary); cursor: text; }
.dsh-files-md { flex: 1; min-height: 0; width: 100%; max-width: 860px; margin: 0 auto; box-sizing: border-box; overflow: auto; padding: 20px 28px 40px; white-space: normal; font-size: 14px; line-height: 1.7; color: var(--dsw-alias-label-primary); cursor: text; }
.dsh-files-pre:focus, .dsh-files-md:focus { outline: none; }
.dsh-files-md-editable { caret-color: var(--dsw-alias-label-primary); }
.dsh-files-md-editable:focus { outline: none; }
.dsh-files-md-editable a { cursor: text; }
.dsh-files-md > :first-child { margin-top: 0; }
.dsh-files-md h1, .dsh-files-md h2, .dsh-files-md h3, .dsh-files-md h4, .dsh-files-md h5, .dsh-files-md h6 { margin: 1.1em 0 .5em; font-weight: 600; line-height: 1.35; }
.dsh-files-md h1 { font-size: 1.6em; }
.dsh-files-md h2 { font-size: 1.35em; }
.dsh-files-md h3 { font-size: 1.18em; }
.dsh-files-md h4 { font-size: 1.05em; }
.dsh-files-md p { margin: .6em 0; }
.dsh-files-md a { color: var(--dsw-alias-brand-primary); text-decoration: underline; }
.dsh-files-md code { padding: 1px 4px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-2); font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: .9em; }
.dsh-files-md pre.dsh-files-codeblock { position: relative; margin: .8em 0; padding: 12px 14px; overflow: auto; white-space: pre; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-1); }
.dsh-files-md pre.dsh-files-codeblock code { padding: 0; background: transparent; font-size: 12.5px; }
.dsh-files-md .dsh-files-codelang { position: absolute; top: 6px; right: 10px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.dsh-files-md blockquote { margin: .8em 0; padding: 2px 0 2px 12px; border-left: 3px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); }
.dsh-files-md ul, .dsh-files-md ol { margin: .6em 0; padding-left: 1.6em; }
.dsh-files-md li { margin: .2em 0; }
.dsh-files-md hr { margin: 1.2em 0; border: none; border-top: .5px solid var(--dsw-alias-border-l2); }
.dsh-files-md table { margin: .8em 0; border-collapse: collapse; font-size: .95em; }
.dsh-files-md th, .dsh-files-md td { padding: 5px 9px; border: .5px solid var(--dsw-alias-border-l2); text-align: left; vertical-align: top; }
.dsh-files-md th { background: var(--dsw-alias-bg-layer-1); font-weight: 600; }
.dsh-files-md img.dsh-files-img { max-width: 100%; height: auto; border-radius: var(--dsw-radius-sm); }
.dsh-files-status-panel { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; color: var(--dsw-alias-label-secondary); font-size: 13px; text-align: center; }
.dsh-files-status-panel button { appearance: none; border: .5px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; padding: 4px 12px; border-radius: var(--dsw-radius-sm); cursor: pointer; }
.dsh-files-status-panel button:hover { background: var(--dsh-files-action-hover); }
.dsh-files-panel { display: flex; flex-direction: column; width: 100%; height: 100%; min-width: 0; min-height: 0; box-sizing: border-box; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); font-family: var(--dsw-font-family, inherit); font-size: 13px; }
.dsh-files-conversation-view { isolation: isolate; padding-bottom: calc(var(--dsh-composer-height, 152px) + 8px); }
.dsh-files-panel[data-immersive="true"] { position: fixed; inset: 0; z-index: 1000; width: 100vw; height: 100vh; height: 100dvh; max-width: none; max-height: none; padding-top: env(safe-area-inset-top, 0px); padding-right: env(safe-area-inset-right, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); padding-left: env(safe-area-inset-left, 0px); }
.dsh-files-panel[data-immersive="true"] .dsh-files-panel-header { display: none; }
.dsh-files-panel[data-immersive="true"].dsh-files-conversation-view { padding-bottom: env(safe-area-inset-bottom, 0px); }
.dsh-files-panel[data-immersive="true"] .dsh-files-tabs { padding-right: 42px; }
.dsh-files-immersive-exit { position: absolute; top: 6px; right: 8px; z-index: 70; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); cursor: pointer; }
.dsh-files-immersive-exit:hover { background: var(--dsh-files-action-hover); }
.dsh-files-panel[data-mobile="true"]:not([data-immersive="true"]) { position: relative; padding-bottom: env(safe-area-inset-bottom, 0px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-left { position: absolute; top: 0; left: 0; bottom: 0; width: min(var(--dsh-files-sidebar-width, 240px), 88vw); max-width: 88vw; height: 100%; z-index: 60; padding-top: env(safe-area-inset-top, 0px); padding-left: env(safe-area-inset-left, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); box-shadow: var(--dsw-elevation-panel); }
.dsh-files-panel[data-mobile="true"] .dsh-files-sidebar-resizer { right: -6px; width: 12px; }
.dsh-files-panel[data-mobile="true"]:not([data-mobile-sidebar-open="true"]) .dsh-files-left { display: none; }
.dsh-files-mobile-backdrop { position: absolute; inset: 0; z-index: 55; background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, .38)); }
.dsh-files-mobile-sidebar-fab { position: absolute; top: calc(6px + env(safe-area-inset-top, 0px)); left: calc(6px + env(safe-area-inset-left, 0px)); z-index: 50; display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; padding: 0; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-panel); cursor: pointer; }
.dsh-files-mobile-sidebar-fab:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-header { height: 52px; padding: 0 12px; gap: 4px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-icon-btn { width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-sidebar-toggle { width: auto; min-width: 40px; padding: 0 10px; gap: 4px; }
.dsh-files-mobile-sidebar-toggle-label { font-size: 13px; line-height: 18px; white-space: nowrap; }
.dsh-files-panel[data-mobile="true"] .dsh-files-left-meta .dsh-files-icon-btn { width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-left-meta .dsh-files-new-menu-btn { width: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-left-head-top .dsh-files-icon-btn { width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tabs { height: 44px; }
.dsh-files-panel[data-mobile="true"][data-immersive="true"] .dsh-files-tabs { padding-left: 52px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tab-item { max-width: 170px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tab-close { width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-row { height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-minimap { display: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-pdf-pages { padding: 8px; gap: 8px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-toolbar { flex-wrap: wrap; gap: 6px 8px; min-height: 48px; padding: 8px 12px; padding-left: calc(12px + env(safe-area-inset-left, 0px)); padding-right: calc(12px + env(safe-area-inset-right, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-image-viewer .dsh-files-toolbar { flex-wrap: wrap; }
.dsh-files-panel[data-mobile="true"] .dsh-files-image-viewer .dsh-files-status { max-width: 140px; overflow: hidden; text-overflow: ellipsis; }
.dsh-files-panel[data-mobile="true"] .dsh-files-toolbar .dsh-files-tab { min-height: 40px; padding: 6px 14px; font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-format-select { height: 40px; max-width: none; font-size: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-save,
.dsh-files-panel[data-mobile="true"] .dsh-files-btn-ghost { height: 40px; font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-save { padding: 0 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat { padding: 10px 12px 12px; max-height: 55%; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-compact { height: auto; min-height: 0; max-height: 70%; padding: 0; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-status-row { height: 44px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-full { max-height: none; padding: 0; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-fab { right: calc(12px + env(safe-area-inset-right, 0px)); bottom: calc(12px + env(safe-area-inset-bottom, 0px)); width: 44px; height: 44px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-expand,
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-minimize { width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] button,
.dsh-files-panel[data-mobile="true"] .dsh-files-tab,
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-row { touch-action: manipulation; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-scroller { font-size: 16px; line-height: 1.65; -webkit-text-size-adjust: 100%; overscroll-behavior: contain; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-gutters { display: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-content { padding: 8px 0 max(120px, 35vh); }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-line { padding: 0 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-tooltip { font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-panels-top { top: 4px; right: 4px; width: calc(100% - 8px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-panels-bottom { bottom: 4px; right: 4px; width: calc(100% - 8px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar { gap: 4px; padding: 8px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-row { flex-wrap: wrap; gap: 4px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-input { height: 40px; font-size: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-input { min-width: 110px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-btn { height: 40px; min-width: 40px; padding: 0 4px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-expand { padding: 0; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-count { min-width: 32px; max-width: 72px; font-size: 11px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-separator { margin: 0; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md { padding: 16px clamp(12px, 4vw, 16px) calc(40px + env(safe-area-inset-bottom, 0px)); font-size: 15px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-pre { padding: 12px clamp(12px, 4vw, 16px) calc(40px + env(safe-area-inset-bottom, 0px)); font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-filter,
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-input,
.dsh-files-panel[data-mobile="true"] .dsh-files-search-field,
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-input,
.dsh-files-panel[data-mobile="true"] .dsh-files-select-wrap select,
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-select { font-size: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-filter,
.dsh-files-panel[data-mobile="true"] .dsh-files-search-field,
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-input,
.dsh-files-panel[data-mobile="true"] .dsh-files-select-wrap select,
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-select { height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-layer { padding: calc(12px + env(safe-area-inset-top, 0px)) calc(12px + env(safe-area-inset-right, 0px)) calc(12px + env(safe-area-inset-bottom, 0px)) calc(12px + env(safe-area-inset-left, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen { max-height: calc(100dvh - 24px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-dialog { max-height: calc(100dvh - 24px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-menu-item { min-height: 44px; font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog { width: min(360px, calc(100vw - 24px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-more { position: relative; flex: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tools { position: fixed; left: calc(12px + env(safe-area-inset-left, 0px)); right: calc(12px + env(safe-area-inset-right, 0px)); top: auto; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); z-index: 90; display: flex; flex-direction: column; gap: 10px; width: auto; max-width: none; max-height: min(60dvh, 360px); overflow-y: auto; padding: 12px; box-sizing: border-box; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base)); box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .2)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tool-field { display: flex; flex-direction: column; gap: 4px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tool-label { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tools select { width: 100%; max-width: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-tools .dsh-files-btn-ghost { width: 100%; justify-content: center; box-sizing: border-box; }
.dsh-files-panel[data-locked="true"] { position: relative; }
.dsh-files-panel[data-locked="true"] .dsh-files-tabs { padding-right: 42px; }
.dsh-files-panel[data-locked="true"][data-mobile="true"] .dsh-files-tabs { padding-left: 52px; }
.dsh-files-locked-fullscreen { position: absolute; top: 6px; right: 8px; z-index: 30; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); cursor: pointer; }
.dsh-files-locked-fullscreen:hover { background: var(--dsh-files-action-hover); }
.dsh-files-panel[data-mobile="true"] .dsh-files-locked-fullscreen { top: calc(4px + env(safe-area-inset-top, 0px)); right: calc(6px + env(safe-area-inset-right, 0px)); width: 36px; height: 36px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-immersive-exit { top: calc(4px + env(safe-area-inset-top, 0px)); right: calc(6px + env(safe-area-inset-right, 0px)); width: 36px; height: 36px; }
.dsh-files-panel-header { display: flex; align-items: center; gap: 8px; flex: none; min-width: 0; min-height: 52px; height: 52px; padding: 0 16px; border-bottom: .5px solid var(--dsw-alias-border-l2); }
.dsh-files-panel-heading { display: flex; align-items: center; gap: 8px; flex: none; min-height: 36px; color: var(--dsw-alias-label-primary); }
.dsh-files-panel-title { display: flex; align-items: center; margin: 0; height: 36px; font-size: 16px; font-weight: 500; line-height: 24px; white-space: nowrap; }
.dsh-files-session-tab-title-icon { display: inline-flex; align-items: center; margin-right: 4px; vertical-align: middle; }
.dsh-files-panel-spacer { flex: 1; }
.dsh-files-panel-select { min-width: 0; max-width: 320px; height: 28px; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; }
.dsh-files-panel-select:hover { background: var(--dsh-files-action-hover); border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); }
.dsh-files-panel-btn { appearance: none; flex: none; height: 28px; padding: 0 10px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; white-space: nowrap; cursor: pointer; }
.dsh-files-panel-btn:hover:not(:disabled) { background: var(--dsh-files-action-hover); }
.dsh-files-panel-btn:disabled { color: var(--dsw-alias-label-secondary); opacity: .6; cursor: default; }
.dsh-files-panel-btn[aria-pressed="true"] { background: var(--dsw-alias-bg-layer-2); }
.dsh-files-icon-btn { appearance: none; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 28px; height: 28px; padding: 0; border: none; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; transition: background .12s ease, color .12s ease; }
a.dsh-files-icon-btn { text-decoration: none; }
.dsh-files-icon-btn:hover:not(:disabled) { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-icon-btn[aria-pressed="true"] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-files-icon-btn:disabled { opacity: .45; cursor: default; }
.dsh-files-icon-btn.dsh-files-new-menu-btn { width: 38px; gap: 1px; }
.dsh-files-new-menu-plus { display: inline-flex; }
.dsh-files-new-menu-caret { display: inline-flex; color: var(--dsw-alias-label-tertiary); transform: rotate(90deg); }
.dsh-files-panel-body { display: flex; flex: 1; min-height: 0; min-width: 0; }
.dsh-files-left { position: relative; display: flex; flex-direction: column; flex: none; width: var(--dsh-files-sidebar-width, clamp(220px, 15vw, 240px)); max-width: 42%; min-height: 0; border-right: .5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); box-sizing: border-box; }
.dsh-files-left[data-collapsed="true"] { width: var(--dsh-files-sidebar-collapsed-width, 32px); max-width: none; align-items: stretch; }
.dsh-files-left[data-collapsed="true"] > :not(.dsh-files-sidebar-expand) { display: none; }
.dsh-files-left[data-collapsed="true"] .dsh-files-sidebar-expand { width: 100%; height: 34px; margin-top: 0; padding: 0 10px; border-radius: 0; border-bottom: .5px solid var(--dsw-alias-border-l2); box-sizing: border-box; justify-content: flex-start; }
.dsh-files-sidebar-expand { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 28px; margin-top: 8px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsh-files-sidebar-expand:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-sidebar-resizer { position: absolute; z-index: 8; top: 0; right: -3px; width: 6px; height: 100%; cursor: col-resize; touch-action: none; }
.dsh-files-sidebar-resizer::after { content: ''; position: absolute; top: 50%; left: 2px; width: 2px; height: 36px; border-radius: 999px; transform: translateY(-50%); background: var(--dsw-alias-border-l2); opacity: .55; transition: background .12s ease, opacity .12s ease; }
.dsh-files-sidebar-resizer:hover::after, .dsh-files-sidebar-resizer:focus-visible::after { background: var(--dsw-alias-state-business-primary); opacity: 1; }
.dsh-files-sidebar-resizer:focus-visible { outline: none; }
.dsh-files-left-head { display: flex; flex-direction: column; gap: 6px; flex: none; padding: 12px 10px 8px; border-bottom: .5px solid var(--dsw-alias-border-l1); }
.dsh-files-left-head-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
.dsh-files-tree-filter-wrap { position: relative; display: flex; min-width: 0; }
.dsh-files-tree-filter { width: 100%; height: 28px; box-sizing: border-box; padding: 0 26px 0 9px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none; }
.dsh-files-tree-filter:focus-visible { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); }
.dsh-files-tree-filter::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsh-files-filter-clear { position: absolute; top: 50%; right: 5px; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; padding: 0; border: none; border-radius: 4px; background: transparent; color: var(--dsw-alias-label-secondary); transform: translateY(-50%); cursor: pointer; }
.dsh-files-filter-clear:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-field-label { padding: 0 2px; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 500; line-height: 14px; }
.dsh-files-workspace-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-files-select-wrap { position: relative; display: flex; flex: 1; min-width: 0; }
.dsh-files-select-wrap select { appearance: none; width: 100%; height: 30px; padding: 0 26px 0 10px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; outline: none; cursor: pointer; }
.dsh-files-select-wrap select:hover { border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); }
.dsh-files-select-wrap select:focus-visible { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); }
.dsh-files-select-caret { position: absolute; top: 50%; right: 8px; display: flex; color: var(--dsw-alias-label-secondary); transform: translateY(-50%); pointer-events: none; }
.dsh-files-select-empty { display: flex; align-items: center; flex: 1; min-width: 0; height: 30px; padding: 0 10px; border: .5px dashed var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-files-left-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; min-width: 0; min-height: 26px; }
.dsh-files-left-path { flex: 1 1 100%; min-width: 0; padding-left: 2px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-files-tree { flex: 1; min-height: 0; overflow: auto; box-sizing: border-box; padding: 4px; }
.dsh-files-outline { position: relative; display: flex; flex-direction: column; flex: 0 0 auto; max-height: 38%; min-height: 0; box-sizing: border-box; border-top: .5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.dsh-files-outline-resizer { position: absolute; z-index: 2; top: -3px; left: 0; right: 0; height: 6px; cursor: ns-resize; touch-action: none; }
.dsh-files-outline-resizer::after { content: ''; position: absolute; left: 50%; top: 2px; width: 36px; height: 2px; border-radius: 999px; transform: translateX(-50%); background: var(--dsw-alias-border-l2); opacity: .85; transition: background .12s ease, opacity .12s ease; }
.dsh-files-outline-resizer:hover::after, .dsh-files-outline-resizer:focus-visible::after { background: var(--dsw-alias-state-business-primary); opacity: 1; }
.dsh-files-outline-resizer:focus-visible { outline: none; }
.dsh-files-outline-head { appearance: none; display: flex; align-items: center; gap: 6px; flex: none; width: 100%; box-sizing: border-box; padding: 8px 12px 4px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; line-height: 16px; text-align: left; cursor: pointer; }
.dsh-files-outline-head:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-outline-head:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: -2px; }
.dsh-files-outline-toggle { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 22px; height: 22px; margin-left: auto; color: var(--dsw-alias-label-tertiary); pointer-events: none; }
.dsh-files-outline-list { flex: 1; min-height: 0; overflow: auto; padding: 0 4px 6px; scrollbar-width: thin; }
.dsh-files-outline-item { display: flex; align-items: center; width: 100%; min-width: 0; box-sizing: border-box; height: 26px; padding: 0 8px; border: 0; border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 18px; text-align: left; cursor: pointer; }
.dsh-files-outline-item:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-outline-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-files-tree-row { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; box-sizing: border-box; height: 28px; padding: 0 8px; border: none; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; line-height: 18px; text-align: left; cursor: pointer; }
.dsh-files-tree-row:hover { background: var(--dsh-files-action-hover); }
.dsh-files-tree-row[aria-current="true"] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-files-tree-row[data-selected="true"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); }
.dsh-files-tree-row[data-drop-target="true"] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); box-shadow: inset 0 0 0 1px var(--dsw-alias-brand-primary); }
.dsh-files-tree[data-drop-target="true"] { box-shadow: inset 0 0 0 1px var(--dsw-alias-brand-primary); }
.dsh-files-tree-row[data-kind="other"] { color: var(--dsw-alias-label-secondary); cursor: default; }
.dsh-files-tree-action { display: none; align-items: center; justify-content: center; flex: none; width: 22px; height: 22px; margin-left: auto; padding: 0; border: none; border-radius: 4px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsh-files-tree-row:hover .dsh-files-tree-action, .dsh-files-tree-row:focus-within .dsh-files-tree-action { display: inline-flex; }
.dsh-files-tree-action:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-tree-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-files-tree-caret { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 14px; color: var(--dsw-alias-label-tertiary); transition: transform .12s ease; }
.dsh-files-tree-caret[data-open="true"] { transform: rotate(90deg); }
.dsh-files-tree-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 16px; color: var(--dsw-alias-label-secondary); }
.dsh-files-tree-row:hover .dsh-files-tree-icon,
.dsh-files-tree-row[aria-current="true"] .dsh-files-tree-icon { color: var(--dsw-alias-label-primary); }
.dsh-files-tree-status { display: flex; align-items: center; gap: 6px; padding: 5px 12px 5px 26px; color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
.dsh-files-tree-status button { appearance: none; border: .5px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 11px; padding: 1px 7px; border-radius: var(--dsw-radius-sm); cursor: pointer; }
.dsh-files-tree-status button:hover { background: var(--dsh-files-action-hover); }
.dsh-files-panel-editor { display: flex; flex: 1; min-width: 0; min-height: 0; flex-direction: column; background: var(--dsw-alias-bg-base); }
.dsh-files-panel-empty { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; color: var(--dsw-alias-label-secondary); font-size: 13px; text-align: center; line-height: 1.6; }
.dsh-files-empty-icon { display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: .5px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); }
.dsh-files-empty-hint { color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.dsh-files-pdf { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; background: var(--dsw-alias-bg-layer-1); }
.dsh-files-pdf-body { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; background: var(--dsw-alias-bg-base); }
.dsh-files-pdf-frame { position: absolute; inset: 0; display: block; width: 100%; height: 100%; border: none; background: var(--dsw-alias-bg-base); -webkit-overflow-scrolling: touch; }
.dsh-files-pdf-pages { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 12px; box-sizing: border-box; background: var(--dsw-alias-bg-base); }
.dsh-files-pdf-page { display: block; width: 100%; max-width: 100%; height: auto; background: #fff; box-shadow: var(--dsw-elevation-panel); }
.dsh-files-image-viewer { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; background: var(--dsw-alias-bg-layer-1); }
.dsh-files-image-frame { display: flex; flex: 1; align-items: flex-start; justify-content: flex-start; min-width: 0; min-height: 0; overflow: auto; padding: 16px; box-sizing: border-box; }
.dsh-files-image-stage { display: flex; flex: none; margin: auto; }
.dsh-files-image { display: block; max-width: 100%; max-height: 100%; object-fit: contain; }
.dsh-files-image-zoom { display: inline-flex; align-items: center; gap: 4px; flex: none; }
.dsh-files-image-zoom-btn { appearance: none; min-width: 26px; height: 26px; padding: 0 7px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11.5px; cursor: pointer; }
.dsh-files-image-zoom-btn:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-image-zoom-value { min-width: 44px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-variant-numeric: tabular-nums; }
a.dsh-files-btn-ghost { text-decoration: none; }
.dsh-files-menu-layer { position: fixed; inset: 0; z-index: 1000; }
.dsh-files-menu { position: fixed; display: flex; flex-direction: column; min-width: 184px; max-height: calc(100dvh - 16px); overflow-y: auto; padding: 4px; box-sizing: border-box; border: 0; border-radius: var(--dsw-radius-md); background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-2)); backdrop-filter: var(--dsw-menu-backdrop-filter, none); -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, none); box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .2)); --dsw-elevation-stroke-color: var(--dsw-alias-border-l1); }
body[data-ds-dark-theme] .dsh-files-menu { --dsw-elevation-stroke-color: var(--dsw-alias-border-l3); }
.dsh-files-menu-item { appearance: none; border: none; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; line-height: 18px; padding: 7px 10px; text-align: left; white-space: nowrap; cursor: pointer; transition: background .12s ease, color .12s ease; }
.dsh-files-menu-item:hover, .dsh-files-menu-item:focus-visible { background: var(--dsh-files-action-hover); outline: none; }
.dsh-files-menu-item[data-danger="true"] { color: var(--dsw-alias-state-error-primary); }
.dsh-files-menu-item[data-danger="true"]:hover, .dsh-files-menu-item[data-danger="true"]:focus-visible { background: var(--dsw-alias-interactive-bg-hover-danger); }
.dsh-files-menu-item:disabled { opacity: .42; cursor: default; }
.dsh-files-menu-item:disabled:hover, .dsh-files-menu-item:disabled:focus-visible { background: transparent; }
.dsh-files-menu-sep { height: .5px; margin: 4px 6px; background: var(--dsw-alias-border-l2); }
.dsh-files-selection-notice { position: fixed; left: 50%; bottom: 24px; z-index: 1200; transform: translateX(-50%); padding: 6px 12px; box-sizing: border-box; border: .5px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px; box-shadow: var(--dsw-elevation-panel); pointer-events: none; }
.dsh-files-dialog-layer { position: fixed; inset: 0; z-index: 1100; display: flex; align-items: center; justify-content: center; padding: 16px; background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, #000 38%, transparent)); backdrop-filter: var(--dsw-mask-blur, none); -webkit-backdrop-filter: var(--dsw-mask-blur, none); }
.dsh-files-dialog { display: flex; flex-direction: column; gap: 12px; width: min(360px, calc(100vw - 32px)); padding: 16px; box-sizing: border-box; border: 0; border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, .25)); }
.dsh-files-dialog-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 600; line-height: 20px; }
.dsh-files-dialog-input { width: 100%; height: 34px; box-sizing: border-box; padding: 0 10px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; outline: none; }
.dsh-files-dialog-input:focus-visible { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); }
.dsh-files-dialog-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsh-files-confirm-message { color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 19px; overflow-wrap: anywhere; }
.dsh-files-save.dsh-files-btn-danger { background: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-label-on-color, #fff); }
.dsh-files-save.dsh-files-btn-danger:hover:not(:disabled) { background: var(--dsw-alias-state-error-primary); opacity: .9; }
.dsh-files-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
.dsh-files-body { display: flex; flex: 1; min-height: 0; min-width: 0; }
.dsh-files-editor-area { position: relative; display: flex; flex: 1; min-width: 0; min-height: 0; }
.dsh-files-preview-pane { position: absolute; inset: 0; z-index: 1; background: var(--dsw-alias-bg-base); }
.dsh-files-minimap { position: relative; display: flex; flex-direction: column; flex: none; width: 64px; min-width: 52px; padding: 8px 6px; box-sizing: border-box; overflow: hidden; background: transparent; cursor: pointer; user-select: none; touch-action: none; transition: background .14s ease; }
.dsh-files-minimap:hover, .dsh-files-minimap:focus-visible, .dsh-files-minimap[data-dragging="true"] { background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 72%, transparent); }
.dsh-files-minimap:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.dsh-files-minimap-view { position: relative; flex: 1; width: 100%; min-height: 0; }
.dsh-files-minimap-svg { display: block; width: 100%; height: 100%; overflow: visible; }
.dsh-files-minimap-bar { fill: var(--dsw-alias-label-tertiary); opacity: .48; transition: opacity .14s ease; }
.dsh-files-minimap:hover .dsh-files-minimap-bar, .dsh-files-minimap:focus-visible .dsh-files-minimap-bar, .dsh-files-minimap[data-dragging="true"] .dsh-files-minimap-bar { opacity: .62; }
.dsh-files-minimap-viewport { position: absolute; left: 0; right: 0; border-radius: 4px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); box-shadow: inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent); opacity: 0; transition: opacity .14s ease; pointer-events: none; }
.dsh-files-minimap:hover .dsh-files-minimap-viewport, .dsh-files-minimap:focus-visible .dsh-files-minimap-viewport, .dsh-files-minimap[data-dragging="true"] .dsh-files-minimap-viewport { opacity: 1; }
.dsh-files-pane { display: flex; flex: 1; min-height: 0; min-width: 0; }
.dsh-files-root { --dsh-files-syntax-keyword: #a626a4; --dsh-files-syntax-string: #50a14f; --dsh-files-syntax-number: #986801; --dsh-files-syntax-comment: #a0a1a7; --dsh-files-syntax-function: #4078f2; --dsh-files-syntax-type: #c18401; --dsh-files-syntax-property: #e45649; --dsh-files-syntax-operator: #0184bc; --dsh-files-syntax-tag: #e45649; }
body[data-ds-dark-theme] .dsh-files-root, body[data-ds-dark-theme] .dsh-files-panel { --dsh-files-selection-bg: #254375; }
body[data-ds-dark-theme] .dsh-files-root { --dsh-files-syntax-keyword: #c678dd; --dsh-files-syntax-string: #98c379; --dsh-files-syntax-number: #d19a66; --dsh-files-syntax-comment: #7f848e; --dsh-files-syntax-function: #61afef; --dsh-files-syntax-type: #e5c07b; --dsh-files-syntax-property: #e06c75; --dsh-files-syntax-operator: #56b6c2; --dsh-files-syntax-tag: #e06c75; }
.dsh-files-cm { flex: 1; min-width: 0; min-height: 0; display: flex; }
.dsh-files-cm > .cm-editor { flex: 1; width: 100%; height: 100%; background: transparent; color: var(--dsw-alias-label-primary); }
.dsh-files-cm .cm-scroller { font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); font-size: 13px; line-height: 1.7; overflow: auto; }
.dsh-files-cm .cm-content { caret-color: var(--dsw-alias-label-primary); padding: 12px 0; }
.dsh-files-cm .cm-line { padding: 0 16px 0 8px; }
.dsh-files-cm .cm-gutters { background: transparent; border: none; color: var(--dsw-alias-label-tertiary); -webkit-user-select: none; user-select: none; }
.dsh-files-cm .cm-gutterElement { padding: 0 8px 0 12px; }
.dsh-files-cm .cm-activeLineGutter { background: transparent; color: var(--dsw-alias-label-secondary); }
.dsh-files-cm .cm-activeLine { background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent); }
.dsh-files-cm .cm-scroller:has(.cm-selectionBackground, .cm-selectionHandle) .cm-activeLine { background: transparent; }
.dsh-files-cm .cm-selectionBackground, .dsh-files-cm .cm-focused .cm-selectionBackground { background-color: var(--dsh-files-selection-bg) !important; }
.dsh-files-cm .cm-selectionMatch, .dsh-files-cm .cm-selectionMatch-main { background-color: transparent !important; }
.dsh-files-cm .cm-cursor, .dsh-files-cm .cm-dropCursor { border-left-color: var(--dsw-alias-label-primary); }
.dsh-files-cm .cm-panels { background: transparent; color: var(--dsw-alias-label-primary); border: 0; }
.dsh-files-cm .cm-panels-top, .dsh-files-cm .cm-panels-bottom { position: absolute; right: 8px; left: auto; z-index: 60; width: min(520px, calc(100% - 16px)); }
.dsh-files-cm .cm-panels-top { top: 8px; }
.dsh-files-cm .cm-panels-bottom { bottom: 8px; }
.dsh-files-cm .cm-search { font-size: 12px; padding: 5px 8px; }
.dsh-files-cm .dsh-files-findbar { display: flex; flex-direction: column; gap: 6px; width: 100%; box-sizing: border-box; padding: 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-panel); color: var(--dsw-alias-label-primary); font-family: var(--dsw-font-family, inherit); font-size: 12px; }
.dsh-files-cm .dsh-files-findbar-row { display: flex; align-items: center; gap: 4px; min-width: 0; }
.dsh-files-cm .dsh-files-findbar-input { flex: 1; min-width: 60px; height: 26px; box-sizing: border-box; padding: 0 7px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 5px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none; }
.dsh-files-cm .dsh-files-findbar-input:focus-visible { border-color: var(--dsw-alias-state-business-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary) 18%, transparent); }
.dsh-files-cm .dsh-files-findbar-input::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsh-files-cm .dsh-files-findbar-btn { appearance: none; display: inline-flex; align-items: center; justify-content: center; flex: none; height: 24px; min-width: 24px; padding: 0 5px; border: 0; border-radius: 4px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; line-height: 16px; white-space: nowrap; cursor: pointer; }
.dsh-files-cm .dsh-files-findbar-btn:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-cm .dsh-files-findbar-btn[aria-pressed="true"] { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: inset 0 0 0 .5px var(--dsw-alias-border-l2); }
.dsh-files-cm .dsh-files-findbar-count { flex: none; min-width: 34px; max-width: 110px; overflow: hidden; text-align: right; text-overflow: ellipsis; color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dsh-files-cm .dsh-files-findbar-count[data-state="error"] { color: var(--dsw-alias-state-error-primary); }
.dsh-files-cm .dsh-files-findbar-separator { flex: none; width: .5px; height: 18px; margin: 0 2px; background: var(--dsw-alias-border-l2); }
.dsh-files-cm .dsh-files-findbar-expand { padding: 0; }
.dsh-files-cm .dsh-files-findbar-chevron { display: inline-flex; font-size: 16px; line-height: 1; transform: rotate(0deg); transition: transform .12s ease; }
.dsh-files-cm .dsh-files-findbar-expand[aria-expanded="true"] .dsh-files-findbar-chevron { transform: rotate(90deg); }
.dsh-files-cm .dsh-files-findbar-action { padding: 0 8px; }
.dsh-files-cm .dsh-files-findbar-replace-row[hidden] { display: none; }
.dsh-files-cm .dsh-files-findbar-replace-row .dsh-files-findbar-input { min-width: 80px; }
.dsh-files-cm .cm-searchMatch { background: rgba(250, 204, 21, .35); border-radius: 2px; }
.dsh-files-cm .cm-searchMatch-selected { background: rgba(250, 204, 21, .72); box-shadow: inset 0 0 0 1px rgba(180, 130, 0, .65); }
.dsh-files-cm .cm-textfield { height: 26px; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; }
.dsh-files-cm .cm-button { height: 26px; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; cursor: pointer; }
.dsh-files-cm .cm-tooltip { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); }
.dsh-files-cm .cm-tooltip-autocomplete > ul > li[aria-selected] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-files-cm .cm-foldGutter span { color: var(--dsw-alias-label-tertiary); }
.dsh-files-editor-stack { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; }
.dsh-files-preview-area { position: relative; display: flex; flex: 1; flex-direction: column; width: 100%; height: 100%; min-width: 0; min-height: 0; }
.dsh-files-preview-content { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; }
.dsh-files-tabs { display: flex; align-items: stretch; flex: none; height: 34px; overflow-x: auto; overflow-y: hidden; border-bottom: .5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); scrollbar-width: thin; }
.dsh-files-tab-item { display: flex; align-items: center; gap: 6px; flex: none; max-width: 220px; padding: 0 6px 0 10px; border-right: .5px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; cursor: pointer; user-select: none; }
.dsh-files-tab-item:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-tab-item[data-active="true"] { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); box-shadow: inset 0 -2px 0 var(--dsw-alias-brand-primary); }
.dsh-files-tab-icon { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); }
.dsh-files-tab-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-files-tab-dirty { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-label-primary); }
.dsh-files-tab-deleted { flex: none; padding: 1px 4px; border-radius: 4px; color: var(--dsw-alias-state-error-primary); font-size: 10px; line-height: 14px; white-space: nowrap; }
.dsh-files-tab-item[data-deleted="true"] .dsh-files-tab-name { color: var(--dsw-alias-label-tertiary); text-decoration: line-through; }
.dsh-files-tab-close { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 20px; height: 20px; padding: 0; border: none; border-radius: 4px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsh-files-tab-close:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-panes { display: flex; flex: 1; min-width: 0; min-height: 0; }
.dsh-files-tab-pane { display: flex; flex: 1; min-width: 0; min-height: 0; }
.dsh-files-quickopen-layer { position: fixed; inset: 0; z-index: 1200; display: flex; justify-content: center; align-items: flex-start; padding: 72px 16px 16px; background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, #000 38%, transparent)); backdrop-filter: var(--dsw-mask-blur, none); -webkit-backdrop-filter: var(--dsw-mask-blur, none); }
.dsh-files-quickopen { display: flex; flex-direction: column; width: min(640px, calc(100vw - 32px)); max-height: min(480px, calc(100vh - 110px)); overflow: hidden; border: 0; border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, .25)); }
.dsh-files-quickopen-input { flex: none; width: 100%; height: 44px; box-sizing: border-box; padding: 0 16px; border: none; border-bottom: .5px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; outline: none; }
.dsh-files-quickopen-input::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsh-files-quickopen-list { flex: 1; min-height: 0; overflow: auto; padding: 4px; }
.dsh-files-quickopen-item { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; box-sizing: border-box; padding: 7px 10px; border: none; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
.dsh-files-quickopen-item[data-selected="true"], .dsh-files-quickopen-item:hover { background: var(--dsh-files-action-hover); }
.dsh-files-quickopen-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 16px; height: 16px; }
.dsh-files-quickopen-name { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-files-quickopen-dir { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.dsh-files-quickopen-status { padding: 18px 16px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; text-align: center; }
.dsh-files-search-dialog { max-height: min(560px, calc(100vh - 110px)); }
.dsh-files-search-options { display: flex; flex-direction: column; gap: 6px; flex: none; padding: 8px 12px; border-bottom: .5px solid var(--dsw-alias-border-l1); }
.dsh-files-search-toggle-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.dsh-files-search-toggle { appearance: none; height: 24px; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11.5px; cursor: pointer; }
.dsh-files-search-toggle:hover { background: var(--dsh-files-action-hover); color: var(--dsw-alias-label-primary); }
.dsh-files-search-toggle[aria-pressed="true"] { border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); color: var(--dsw-alias-label-primary); }
.dsh-files-search-glob-row, .dsh-files-search-replace-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-files-search-replace-row { flex: none; padding: 8px 12px; border-bottom: .5px solid var(--dsw-alias-border-l1); }
.dsh-files-search-field { flex: 1; min-width: 0; height: 28px; box-sizing: border-box; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none; }
.dsh-files-search-field:focus-visible { border-color: var(--dsw-alias-brand-primary); }
.dsh-files-search-field::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsh-files-search-list { flex: 1; min-height: 0; overflow: auto; padding: 4px; }
.dsh-files-search-item { display: flex; flex-direction: column; gap: 3px; width: 100%; min-width: 0; box-sizing: border-box; padding: 8px 10px; border: none; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; }
.dsh-files-search-item[data-selected="true"], .dsh-files-search-item:hover { background: var(--dsh-files-action-hover); }
.dsh-files-search-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 12px; line-height: 18px; }
.dsh-files-search-meta { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.dsh-files-md { min-width: 0; }
.dsh-files-md p, .dsh-files-md li, .dsh-files-md td, .dsh-files-md th,
.dsh-files-md h1, .dsh-files-md h2, .dsh-files-md h3, .dsh-files-md h4, .dsh-files-md h5, .dsh-files-md h6,
.dsh-files-md blockquote, .dsh-files-md a, .dsh-files-md code { overflow-wrap: anywhere; }
.dsh-files-table-wrap { max-width: 100%; margin: .8em 0; overflow-x: auto; -webkit-overflow-scrolling: touch; }
.dsh-files-table-wrap > table { margin: 0; }
.dsh-files-selection-notice { max-width: calc(100vw - 24px); bottom: calc(24px + env(safe-area-inset-bottom, 0px)); }
.dsh-files-panel[data-mobile="true"] { -webkit-text-size-adjust: 100%; }
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-header { height: auto; min-height: 52px; flex-wrap: wrap; row-gap: 4px; box-sizing: border-box; padding-top: calc(4px + env(safe-area-inset-top, 0px)); padding-bottom: 4px; padding-left: calc(clamp(12px, 3vw, 16px) + env(safe-area-inset-left, 0px)); padding-right: calc(clamp(12px, 3vw, 16px) + env(safe-area-inset-right, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-heading { flex: 0 1 auto; min-width: 0; overflow: hidden; gap: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-sidebar-fab { width: 44px; height: 44px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-left-head { padding: 12px clamp(12px, 3vw, 16px) 10px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-left-meta { gap: 6px; min-height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-left-path { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: 12px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-filter { padding-right: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-filter-clear { width: 40px; height: 40px; right: 0; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-row { height: auto; min-height: 40px; padding-top: 6px; padding-bottom: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-row .dsh-files-tree-name { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-action { display: inline-flex; width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tab { min-width: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-btn-ghost,
.dsh-files-panel[data-mobile="true"] .dsh-files-save { min-width: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-banner button,
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-status button,
.dsh-files-panel[data-mobile="true"] .dsh-files-status-panel button { min-width: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-mobile-more > button { min-width: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md-editable { font-size: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-menu { overscroll-behavior: contain; }
.dsh-files-panel[data-locked="true"][data-mobile="true"]:not([data-immersive="true"]) { padding-top: env(safe-area-inset-top, 0px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat [data-composer-card] [contenteditable="true"],
.dsh-files-panel[data-mobile="true"] .dsh-files-chat [data-composer-card] textarea,
.dsh-files-panel[data-mobile="true"] .dsh-files-chat [data-composer-card] input:not([type="file"]) { font-size: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat [data-composer-card] button { min-width: 40px; min-height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-status { padding: 6px 12px 6px 26px; font-size: 12px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-tree-status button { min-height: 40px; padding: 4px 12px; font-size: 12px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-outline-head { min-height: 40px; padding-top: 10px; padding-bottom: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-outline-item { height: auto; min-height: 40px; padding: 8px; font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-outline-text { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; }
.dsh-files-panel[data-mobile="true"] .dsh-files-locked-fullscreen,
.dsh-files-panel[data-mobile="true"] .dsh-files-immersive-exit { width: 40px; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-toolbar > * { min-width: 0; }
.dsh-files-panel[data-mobile="true"] .dsh-files-toolbar .dsh-files-status { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.dsh-files-panel[data-mobile="true"] .dsh-files-char-count { max-width: 100%; font-size: 11px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-image-zoom-btn { min-width: 40px; height: 40px; padding: 0 10px; font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-image-zoom-value { font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-image-frame { padding: 12px; padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-banner { padding: 8px clamp(12px, 3vw, 16px); font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-banner button { min-height: 40px; padding: 4px 12px; font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-panel-empty,
.dsh-files-panel[data-mobile="true"] .dsh-files-status-panel { padding: 20px clamp(16px, 4vw, 24px); font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-empty-hint { font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-status-panel button { min-height: 40px; padding: 8px 16px; font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-status-row { gap: 6px; padding: 0 clamp(10px, 3vw, 14px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-composer-placeholder { padding: 10px 12px; font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .cm-scroller { -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md,
.dsh-files-panel[data-mobile="true"] .dsh-files-pre,
.dsh-files-panel[data-mobile="true"] .dsh-files-tree,
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-list,
.dsh-files-panel[data-mobile="true"] .dsh-files-search-list { -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md { padding-left: calc(clamp(12px, 4vw, 16px) + env(safe-area-inset-left, 0px)); padding-right: calc(clamp(12px, 4vw, 16px) + env(safe-area-inset-right, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-pre { padding-left: calc(clamp(12px, 4vw, 16px) + env(safe-area-inset-left, 0px)); padding-right: calc(clamp(12px, 4vw, 16px) + env(safe-area-inset-right, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-pdf-pages { padding: 12px; padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-cm .dsh-files-findbar-separator { display: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap { overflow-x: visible; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap table { display: block; width: 100%; margin: 0; font-size: .95em; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap thead { display: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap tbody { display: flex; flex-direction: column; gap: 8px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap tr { display: block; padding: 8px 10px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-1); }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap td { display: block; padding: 2px 0; border: none; background: transparent; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap td::before { content: attr(data-label); display: block; margin-bottom: 2px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; line-height: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md .dsh-files-table-wrap td[data-label=""]::before { display: none; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md pre.dsh-files-codeblock { max-width: 100%; font-size: 13px; line-height: 1.65; }
.dsh-files-panel[data-mobile="true"] .dsh-files-md pre.dsh-files-codeblock code { font-size: 13px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen { max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-dialog { max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-input { padding: 0 clamp(12px, 3vw, 16px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-options { padding: 10px clamp(12px, 3vw, 16px); gap: 8px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-toggle-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); gap: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-toggle { width: 100%; height: 40px; padding: 0 10px; font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-glob-row { flex-wrap: wrap; gap: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-glob-row .dsh-files-search-field { flex: 1 1 140px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-replace-row { flex-wrap: wrap; gap: 6px; padding: 10px clamp(12px, 3vw, 16px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-replace-row .dsh-files-search-field { flex: 1 1 150px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-replace-row .dsh-files-btn-ghost { flex: none; height: 40px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-list { padding: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-list { padding: 6px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-item { flex-wrap: wrap; align-items: flex-start; gap: 4px 8px; min-height: 44px; padding: 10px 12px; font-size: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-icon { margin-top: 2px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-name { flex: 1 1 auto; max-width: 100%; overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; }
.dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-dir { flex: 1 1 100%; padding-left: 24px; overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; font-size: 12px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-item { min-height: 44px; padding: 10px 12px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-text { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; font-size: 13px; line-height: 20px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-search-meta { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; font-size: 12px; line-height: 18px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-menu { min-width: min(184px, calc(100vw - 16px)); max-width: calc(100vw - 16px); }
.dsh-files-panel[data-mobile="true"] .dsh-files-menu-item { padding: 10px 12px; white-space: normal; overflow-wrap: anywhere; }
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog { max-height: calc(100dvh - 32px); overflow-y: auto; gap: 14px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-title { font-size: 16px; line-height: 22px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-input { height: 44px; padding: 0 12px; font-size: 16px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-confirm-message { font-size: 14px; line-height: 21px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-actions { flex-wrap: wrap; gap: 10px; }
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-actions .dsh-files-btn-ghost,
.dsh-files-panel[data-mobile="true"] .dsh-files-dialog-actions .dsh-files-save { flex: 1 1 120px; height: 44px; min-height: 44px; font-size: 15px; }
.dsh-files-chat-compact { gap: 2px; border-top: 0; background: transparent; }
.dsh-files-chat-compact .dsh-files-chat-status-row,
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-compact .dsh-files-chat-status-row { width: min(calc(100% - 32px), 880px); height: auto; min-height: 30px; margin: 0 auto; padding: 4px 2px 2px; gap: 6px; border-bottom: 0; background: transparent; box-sizing: border-box; }
.dsh-files-chat-compact .dsh-files-chat-composer-area,
.dsh-files-panel[data-mobile="true"] .dsh-files-chat-compact .dsh-files-chat-composer-area { border-top: 0; background: transparent; }
.dsh-files-chat-compact .dsh-files-chat-ticker { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-files-chat-compact[data-running="true"] .dsh-files-chat-ticker { color: var(--dsw-alias-label-deep-diving, var(--dsw-alias-brand-primary)); }
@media (max-width: 640px) {
  .dsh-files-dialog-layer, .dsh-files-panel[data-mobile="true"] .dsh-files-dialog-layer { align-items: flex-end; justify-content: stretch; padding: 0; }
  .dsh-files-dialog, .dsh-files-panel[data-mobile="true"] .dsh-files-dialog { width: 100%; max-height: calc(100dvh - env(safe-area-inset-top, 0px)); overflow-y: auto; border-radius: var(--dsw-radius-lg) var(--dsw-radius-lg) 0 0; padding: 18px 16px calc(16px + env(safe-area-inset-bottom, 0px)); }
  .dsh-files-dialog-layer-prompt, .dsh-files-panel[data-mobile="true"] .dsh-files-dialog-layer-prompt { align-items: stretch; justify-content: stretch; }
  .dsh-files-dialog-prompt, .dsh-files-panel[data-mobile="true"] .dsh-files-dialog-prompt { width: 100%; height: 100%; max-height: 100%; border-radius: 0; padding: calc(18px + env(safe-area-inset-top, 0px)) 16px calc(16px + env(safe-area-inset-bottom, 0px)); }
  .dsh-files-quickopen-layer, .dsh-files-panel[data-mobile="true"] .dsh-files-quickopen-layer { align-items: stretch; padding: 0; }
  .dsh-files-quickopen, .dsh-files-panel[data-mobile="true"] .dsh-files-quickopen { width: 100%; height: 100%; max-height: 100%; border-radius: 0; padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); box-sizing: border-box; }
  .dsh-files-menu { max-width: calc(100vw - 16px); }
  .dsh-files-menu-item { white-space: normal; overflow-wrap: anywhere; }
}
`

    function parseSessionAddress(address) {
      if (typeof address !== 'string' || !address.startsWith(ADDRESS_PREFIX)) return null
      const end = address.search(/[?#]/)
      const rest = address.slice(ADDRESS_PREFIX.length, end === -1 ? undefined : end)
      const slash = rest.indexOf('/')
      if (slash <= 0 || slash === rest.length - 1) return null
      try {
        const sessionId = decodeURIComponent(rest.slice(0, slash))
        const segments = rest.slice(slash + 1).split('/').map(decodeURIComponent)
        return { sessionId, path: segments.join('/') }
      } catch {
        return null
      }
    }

    async function postJson(endpoint, payload, signal) {
      let response
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
          signal,
        })
      } catch (error) {
        if (error && error.name === 'AbortError') throw error
        const failure = new Error(error instanceof Error ? error.message : String(error))
        failure.code = 'network'
        throw failure
      }
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok) {
        const failure = new Error(
          (data && typeof data.message === 'string' && data.message) || `Request failed (${response.status})`,
        )
        failure.status = response.status
        failure.code = data && typeof data.error === 'string' ? data.error : 'http'
        failure.details = data || {}
        throw failure
      }
      if (data === null || typeof data !== 'object') {
        const failure = new Error('The Host returned an unexpected response.')
        failure.code = 'bad-response'
        throw failure
      }
      return data
    }

    async function postBinaryFile(url, file) {
      let response
      try {
        response = await fetch(url, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': file.type || 'application/octet-stream' },
          body: file,
        })
      } catch (error) {
        const failure = new Error(error instanceof Error ? error.message : String(error))
        failure.code = 'network'
        throw failure
      }
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok) {
        const failure = new Error(
          (data && typeof data.message === 'string' && data.message) || `Request failed (${response.status})`,
        )
        failure.status = response.status
        failure.code = data && typeof data.error === 'string' ? data.error : 'http'
        failure.details = data || {}
        throw failure
      }
      return data && typeof data === 'object' ? data : {}
    }

    function errorMessage(t, error) {
      switch (error && error.code) {
        case 'not-found': return t('error.notFound')
        case 'not-text': return t('error.notText')
        case 'too-large': return t('error.tooLarge')
        case 'upload-too-large': return t('error.uploadTooLarge')
        case 'outside-workspace': return t('error.outsideWorkspace')
        case 'read-only':
        case 'sandbox-denied':
        case 'permission-denied': return t('error.readOnly')
        case 'session-not-live': return t('error.sessionNotLive')
        case 'session-not-found': return t('error.sessionNotFound')
        case 'not-regular-file': return t('error.notRegularFile')
        case 'stale': return t('error.stale')
        case 'network': return t('error.network')
        case 'bad-address': return t('error.badAddress')
        case 'already-exists': return t('error.alreadyExists')
        case 'unsupported': return t('error.unsupported')
        case 'same-path': return t('error.samePath')
        case 'not-pdf': return t('error.notPdf')
        case 'move-incomplete': return t('error.moveIncomplete')
        case 'not-office': return t('error.officeInvalid')
        case 'office-unavailable': return t('error.officeUnavailable')
        case 'office-too-large': return t('error.officeTooLarge')
        case 'office-invalid': return t('error.officeInvalid')
        case 'office-timeout': return t('error.officeTimeout')
        case 'office-busy': return t('error.officeBusy')
        case 'office-failed': return t('error.officeFailed')
        case 'file-manager-unavailable': return t('error.fileManagerUnavailable')
        case 'invalid-query': return t('error.searchInvalid')
        case 'bad-encoding':
        case 'encoding-unrepresentable': return t('error.badEncoding')
        default: return (error && error.message) || t('error.unknown')
      }
    }

    function readOnlyReason(t, reason) {
      switch (reason) {
        case 'read-only': return t('readonly') + t('error.readOnly')
        case 'session-not-live': return t('readonly') + t('error.sessionNotLive')
        case 'outside-workspace': return t('readonly') + t('error.outsideWorkspace')
        default: return t('readonly') + t('error.readOnly')
      }
    }

    function isSafeLink(url) {
      return /^(https?:|mailto:)/i.test(url)
    }

    function resolveImageSource(src, documentPath) {
      if (/^https?:\/\//i.test(src) || /^data:image\//i.test(src)) return src
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(src)) return null
      if (!documentPath) return null
      let clean = src
      const cut = clean.search(/[?#]/)
      if (cut !== -1) clean = clean.slice(0, cut)
      try {
        clean = decodeURIComponent(clean)
      } catch {
        // Keep the author's spelling when it is not valid percent-encoding.
      }
      if (clean.startsWith('/')) return clean
      const dir = documentPath.replace(/[\\/][^\\/]*$/, '')
      return dir + '/' + clean.replace(/^\.\//, '')
    }

    function renderImage(alt, src, options, key) {
      const resolved = resolveImageSource(src, options.documentPath)
      if (resolved === null) return h('span', { key }, alt || src)
      let url = resolved
      if (!/^https?:\/\//i.test(resolved) && !/^data:image\//i.test(resolved)) {
        try {
          url = new URL('api/file?path=' + encodeURIComponent(resolved), document.baseURI).href
        } catch {
          return h('span', { key }, alt || src)
        }
      }
      return h('img', { key, src: url, alt: alt || '', className: 'dsh-files-img', 'data-src': src })
    }

    function inlineMarkdown(text, options) {
      const out = []
      let buffer = ''
      let i = 0
      let key = 0
      const flush = () => {
        if (buffer !== '') {
          out.push(buffer)
          buffer = ''
        }
      }
      const nextKey = () => 'i' + (key++)

      while (i < text.length) {
        const ch = text[i]
        if (ch === '\\' && i + 1 < text.length && '\\`*_{}[]()#+-.!>~|'.includes(text[i + 1])) {
          buffer += text[i + 1]
          i += 2
          continue
        }
        if (ch === '`') {
          let ticks = 1
          while (text[i + ticks] === '`') ticks += 1
          const fence = '`'.repeat(ticks)
          const end = text.indexOf(fence, i + ticks)
          if (end > i + ticks) {
            let code = text.slice(i + ticks, end)
            if (code.startsWith(' ') && code.endsWith(' ') && code.trim() !== '') {
              code = code.slice(1, -1)
            }
            flush()
            out.push(h('code', { key: nextKey() }, code))
            i = end + ticks
            continue
          }
        }
        if (ch === '!' && text[i + 1] === '[') {
          const match = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/.exec(text.slice(i))
          if (match) {
            flush()
            out.push(renderImage(match[1], match[2], options, nextKey()))
            i += match[0].length
            continue
          }
        }
        if (ch === '[') {
          const match = /^\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/.exec(text.slice(i))
          if (match) {
            flush()
            const label = inlineMarkdown(match[1], options)
            const href = isSafeLink(match[2]) ? match[2] : null
            out.push(h(
              href ? 'a' : 'span',
              href
                ? { key: nextKey(), href, target: '_blank', rel: 'noreferrer noopener' }
                : { key: nextKey() },
              label,
            ))
            i += match[0].length
            continue
          }
        }
        if (ch === '*' && text[i + 1] === '*') {
          const end = text.indexOf('**', i + 2)
          if (end > i + 2) {
            flush()
            out.push(h('strong', { key: nextKey() }, inlineMarkdown(text.slice(i + 2, end), options)))
            i = end + 2
            continue
          }
        }
        if (ch === '*') {
          const end = text.indexOf('*', i + 1)
          if (end > i + 1 && text[i + 1] !== ' ' && text[end - 1] !== ' ') {
            flush()
            out.push(h('em', { key: nextKey() }, inlineMarkdown(text.slice(i + 1, end), options)))
            i = end + 1
            continue
          }
        }
        if (ch === '_' && text[i + 1] === '_') {
          const end = text.indexOf('__', i + 2)
          if (end > i + 2) {
            flush()
            out.push(h('strong', { key: nextKey() }, inlineMarkdown(text.slice(i + 2, end), options)))
            i = end + 2
            continue
          }
        }
        if (ch === '_') {
          const before = i === 0 ? ' ' : text[i - 1]
          const end = text.indexOf('_', i + 1)
          if (
            end > i + 1
            && !/[A-Za-z0-9]/.test(before)
            && text[i + 1] !== ' '
            && text[end - 1] !== ' '
            && (end === text.length - 1 || !/[A-Za-z0-9]/.test(text[end + 1]))
          ) {
            flush()
            out.push(h('em', { key: nextKey() }, inlineMarkdown(text.slice(i + 1, end), options)))
            i = end + 1
            continue
          }
        }
        buffer += ch
        i++
      }
      flush()
      return out
    }

    function splitTableRow(line) {
      let value = line.trim()
      if (value.startsWith('|')) value = value.slice(1)
      if (value.endsWith('|')) value = value.slice(0, -1)
      const cells = []
      let current = ''
      let escaped = false
      for (const character of value) {
        if (escaped) {
          current += character
          escaped = false
          continue
        }
        if (character === '\\') {
          current += character
          escaped = true
          continue
        }
        if (character === '|') {
          cells.push(current.trim())
          current = ''
          continue
        }
        current += character
      }
      cells.push(current.trim())
      return cells
    }

    function isTableSeparator(line) {
      const cells = splitTableRow(line)
      return cells.length > 0 && cells.every(cell => /^:?-{1,}:?$/.test(cell))
    }

    function isBlockStart(line) {
      return /^\s{0,3}(?:#{1,6}\s+|`{3,}|~{3,}|>|(?:[-*+]|\d+[.)])\s+)/.test(line)
        || /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)
    }

    function renderBlocks(lines, options, lineNumbers = null) {
      const blocks = []
      let i = 0
      let key = 0
      const nextKey = () => 'b' + (key++)

      while (i < lines.length) {
        const line = lines[i]
        if (line.trim() === '') {
          i++
          continue
        }

        const fence = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`]*)\s*$/.exec(line)
        if (fence) {
          const marker = fence[1][0]
          const markerLength = fence[1].length
          const language = fence[2]
          const body = []
          i++
          while (i < lines.length) {
            const close = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(lines[i])
            if (close && close[1][0] === marker && close[1].length >= markerLength) {
              i++
              break
            }
            body.push(lines[i])
            i++
          }
          blocks.push(h('pre', { key: nextKey(), className: 'dsh-files-codeblock' }, [
            language ? h('span', { key: 'lang', className: 'dsh-files-codelang' }, language) : null,
            h('code', { key: 'code' }, body.join('\n')),
          ]))
          continue
        }

        const heading = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
        if (heading) {
          const sourceLine = Array.isArray(lineNumbers) ? lineNumbers[i] : 0
          const headingProps = { key: nextKey() }
          if (sourceLine > 0) headingProps['data-md-heading-line'] = sourceLine
          blocks.push(h('h' + heading[1].length, headingProps, inlineMarkdown(heading[2], options)))
          i++
          continue
        }

        if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
          blocks.push(h('hr', { key: nextKey() }))
          i++
          continue
        }

        if (/^\s{0,3}>/.test(line)) {
          const quote = []
          const quoteLines = []
          while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
            quote.push(lines[i].replace(/^\s{0,3}>\s?/, ''))
            quoteLines.push(Array.isArray(lineNumbers) ? lineNumbers[i] : 0)
            i++
          }
          blocks.push(h('blockquote', { key: nextKey() }, renderBlocks(quote, options, quoteLines)))
          continue
        }

        if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
          const header = splitTableRow(line)
          i += 2
          const rows = []
          while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
            rows.push(splitTableRow(lines[i]))
            i++
          }
          const labels = header.map(cell => markdownHeadingLabel(cell))
          blocks.push(h('div', { key: nextKey(), className: 'dsh-files-table-wrap' }, h('table', null, [
            h('thead', { key: 'head' }, h('tr', null, header.map((cell, index) =>
              h('th', { key: index }, inlineMarkdown(cell, options))))),
            rows.length > 0
              ? h('tbody', { key: 'body' }, rows.map((cells, rowIndex) =>
                h('tr', { key: rowIndex }, cells.map((cell, index) =>
                  h('td', { key: index, 'data-label': labels[index] || '' }, inlineMarkdown(cell, options))))))
              : null,
          ])))
          continue
        }

        if (/^\s{0,3}(?:[-*+]|\d+[.)])\s+/.test(line)) {
          const ordered = /^\s{0,3}\d+[.)]\s+/.test(line)
          const items = []
          while (i < lines.length) {
            const match = /^\s{0,3}(?:[-*+]|\d+[.)])\s+(.*)$/.exec(lines[i])
            if (!match) break
            const itemOrdered = /^\s{0,3}\d+[.)]\s+/.test(lines[i])
            if (itemOrdered !== ordered) break
            items.push(h('li', { key: items.length }, inlineMarkdown(match[1], options)))
            i++
          }
          blocks.push(h(ordered ? 'ol' : 'ul', { key: nextKey() }, items))
          continue
        }

        const paragraph = []
        while (i < lines.length) {
          const current = lines[i]
          if (current.trim() === '') break
          if (
            paragraph.length > 0
            && (isBlockStart(current)
              || (current.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])))
          ) {
            break
          }
          paragraph.push(current.trim())
          i++
        }
        blocks.push(h('p', { key: nextKey() }, inlineMarkdown(paragraph.join(' '), options)))
      }
      return blocks
    }

    function renderMarkdown(text, options) {
      const lines = text.replace(/\r\n?/g, '\n').split('\n')
      return renderBlocks(lines, options, lines.map((_, index) => index + 1))
    }

    function escapeHtmlText(value) {
      return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[character]))
    }

    function standaloneMarkdownHtml(preview, title) {
      let style = null
      try {
        style = typeof window !== 'undefined' && preview ? window.getComputedStyle(preview) : null
      } catch {
        style = null
      }
      const variable = (name, fallback) => {
        if (!style) return fallback
        const value = style.getPropertyValue(name).trim()
        return value || fallback
      }
      let bodyBackground = ''
      try {
        bodyBackground = typeof window !== 'undefined' ? window.getComputedStyle(document.body).backgroundColor : ''
      } catch {
        bodyBackground = ''
      }
      const background = variable(
        '--dsw-alias-bg-base',
        bodyBackground && bodyBackground !== 'rgba(0, 0, 0, 0)' ? bodyBackground : '#ffffff',
      )
      const foreground = style && style.color ? style.color : '#1f2328'
      const border = variable('--dsw-alias-border-l2', '#d0d7de')
      const secondary = variable('--dsw-alias-label-secondary', '#57606a')
      const codeBackground = variable('--dsw-alias-bg-layer-1', '#f6f8fa')
      const inlineCodeBackground = variable('--dsw-alias-bg-layer-2', '#eef1f4')
      const link = variable('--dsw-alias-brand-primary', '#0969da')
      const radius = variable('--dsw-radius-md', '8px')
      const smallRadius = variable('--dsw-radius-sm', '5px')
      const fontFamily = variable(
        '--dsw-font-family',
        '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      )
      const body = preview && typeof preview.innerHTML === 'string' ? preview.innerHTML : ''
      return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtmlText(title)}</title>
<style>
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: ${background}; color: ${foreground}; }
body { font-family: ${fontFamily}; font-size: 15px; line-height: 1.7; }
article { width: 100%; max-width: 860px; margin: 0 auto; padding: 28px 28px 48px; overflow-wrap: anywhere; }
article > :first-child { margin-top: 0; }
h1, h2, h3, h4, h5, h6 { margin: 1.1em 0 .5em; font-weight: 600; line-height: 1.35; }
h1 { font-size: 1.6em; }
h2 { font-size: 1.35em; }
h3 { font-size: 1.18em; }
h4 { font-size: 1.05em; }
p { margin: .6em 0; }
a { color: ${link}; text-decoration: underline; }
code { padding: 1px 4px; border-radius: ${smallRadius}; background: ${inlineCodeBackground}; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .9em; }
pre.dsh-files-codeblock { position: relative; margin: .8em 0; padding: 12px 14px; overflow: auto; white-space: pre; border: .5px solid ${border}; border-radius: ${radius}; background: ${codeBackground}; }
pre.dsh-files-codeblock code { padding: 0; background: transparent; font-size: 12.5px; }
.dsh-files-codelang { position: absolute; top: 6px; right: 10px; color: ${secondary}; font-size: 11px; }
blockquote { margin: .8em 0; padding: 2px 0 2px 12px; border-left: 3px solid ${border}; color: ${secondary}; }
ul, ol { margin: .6em 0; padding-left: 1.6em; }
li { margin: .2em 0; }
hr { margin: 1.2em 0; border: none; border-top: .5px solid ${border}; }
.dsh-files-table-wrap { max-width: 100%; margin: .8em 0; overflow-x: auto; }
.dsh-files-table-wrap table, table { margin: 0; border-collapse: collapse; font-size: .95em; }
th, td { padding: 5px 9px; border: .5px solid ${border}; text-align: left; vertical-align: top; }
th { background: ${codeBackground}; font-weight: 600; }
img.dsh-files-img { max-width: 100%; height: auto; border-radius: ${smallRadius}; }
@media (max-width: 640px) {
  article { padding: 16px 16px 32px; }
  table { font-size: .9em; }
  th, td { padding: 5px 7px; }
}
</style>
</head>
<body>
<article class="dsh-files-md">
${body}
</article>
</body>
</html>`
    }

    function openHtmlInBrowser(html) {
      try {
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        anchor.style.display = 'none'
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setTimeout(() => {
          try {
            URL.revokeObjectURL(url)
          } catch {
            // The opened tab already owns its copy once navigation starts.
          }
        }, 120000)
        return true
      } catch {
        return false
      }
    }

    function markdownEscapeText(value, tableCell = false) {
      let text = String(value ?? '')
      text = text.replace(/\\/g, '\\\\').replace(/([*_`\[\]])/g, '\\$1')
      if (tableCell) text = text.replace(/\|/g, '\\|')
      return text
    }

    function escapeMarkdownBlockStarts(value) {
      return String(value ?? '').split('\n').map((line) => {
        if (/^\s{0,3}#{1,6}\s/.test(line)) return line.replace(/^(\s*)(#)/, '$1\\$2')
        if (/^\s{0,3}[-+]\s/.test(line)) return line.replace(/^(\s*)([-+])/, '$1\\$2')
        if (/^\s{0,3}\d+[.)]\s/.test(line)) return line.replace(/^(\s*\d+)([.)])/, '$1\\$2')
        if (/^\s{0,3}>/.test(line)) return line.replace(/^(\s*)(>)/, '$1\\$2')
        if (/^\s{0,3}(`{3,}|~{3,})/.test(line)) return line.replace(/^(\s*)([`~])/, '$1\\$2')
        return line
      }).join('\n')
    }

    function isMarkdownBlockElement(node) {
      return Boolean(node)
        && node.nodeType === 1
        && (/^(P|DIV|SECTION|H[1-6]|UL|OL|PRE|BLOCKQUOTE|TABLE|HR)$/.test(node.tagName)
          || (node.classList && node.classList.contains('dsh-files-table-wrap')))
    }

    function markdownInlineFromNode(node, tableCell = false) {
      if (node === null || node === undefined) return ''
      if (node.nodeType === 3) return markdownEscapeText(node.nodeValue || '', tableCell)
      if (node.nodeType !== 1) return ''
      const tag = node.tagName.toLowerCase()
      if (tag === 'br') return '\n'
      const children = () => Array.from(node.childNodes)
        .map(child => markdownInlineFromNode(child, tableCell))
        .join('')
      if (tag === 'strong' || tag === 'b') return `**${children()}**`
      if (tag === 'em' || tag === 'i') return `*${children()}*`
      if (tag === 'code') {
        const raw = (node.textContent || '').replace(/\n/g, ' ')
        let ticks = 1
        for (const run of raw.match(/`+/g) || []) ticks = Math.max(ticks, run.length + 1)
        const fence = '`'.repeat(ticks)
        const pad = raw.startsWith('`') || raw.endsWith('`') ? ' ' : ''
        return `${fence}${pad}${raw}${pad}${fence}`
      }
      if (tag === 'a') {
        const href = node.getAttribute('href') || ''
        const label = children()
        return href ? `[${label}](${href})` : label
      }
      if (tag === 'img') {
        const alt = markdownEscapeText(node.getAttribute('alt') || '')
        const src = node.getAttribute('data-src') || node.getAttribute('src') || ''
        return src ? `![${alt}](${src})` : alt
      }
      return children()
    }

    function markdownTableFromElement(table) {
      const rows = Array.from(table.rows || [])
      if (rows.length === 0) return ''
      const headerRow = table.tHead && table.tHead.rows[0] ? table.tHead.rows[0] : rows[0]
      const bodyRows = table.tHead
        ? Array.from(table.tBodies).flatMap(body => Array.from(body.rows))
        : rows.slice(1)
      const cellText = row => Array.from(row.children)
        .filter(cell => cell.tagName === 'TD' || cell.tagName === 'TH')
        .map(cell => markdownInlineFromNode(cell, true).replace(/\n+/g, ' ').trim())
      const headers = cellText(headerRow)
      if (headers.length === 0) return ''
      const lines = [
        `| ${headers.join(' | ')} |`,
        `| ${headers.map(() => '---').join(' | ')} |`,
      ]
      for (const row of bodyRows) {
        const cells = cellText(row)
        while (cells.length < headers.length) cells.push('')
        lines.push(`| ${cells.slice(0, headers.length).join(' | ')} |`)
      }
      return lines.join('\n')
    }

    function markdownListFromElement(list, depth = 0) {
      const ordered = list.tagName === 'OL'
      const lines = []
      let index = 0
      for (const item of Array.from(list.children)) {
        if (item.tagName !== 'LI') continue
        index += 1
        const nested = []
        const parts = []
        for (const child of Array.from(item.childNodes)) {
          if (child.nodeType === 1 && (child.tagName === 'UL' || child.tagName === 'OL')) nested.push(child)
          else parts.push(markdownInlineFromNode(child))
        }
        const content = parts.join('').replace(/\n+/g, ' ').trim()
        lines.push(`${'  '.repeat(depth)}${ordered ? `${index}. ` : '- '}${content}`)
        for (const sub of nested) lines.push(markdownListFromElement(sub, depth + 1))
      }
      return lines.join('\n')
    }

    function markdownBlockFromElement(element) {
      const tag = element.tagName
      if (/^H[1-6]$/.test(tag)) {
        return `${'#'.repeat(Number(tag.slice(1)))} ${markdownInlineFromNode(element).trim()}`
      }
      if (tag === 'P') return escapeMarkdownBlockStarts(markdownInlineFromNode(element).trim())
      if (tag === 'PRE') {
        const codeElement = element.querySelector('code')
        const languageElement = element.querySelector('.dsh-files-codelang')
        const language = languageElement ? (languageElement.textContent || '').trim() : ''
        const rawCode = codeElement ? (codeElement.textContent || '') : (element.textContent || '')
        const code = rawCode.replace(/\n$/, '')
        let fenceLength = 3
        for (const run of code.match(/`+/g) || []) fenceLength = Math.max(fenceLength, run.length + 1)
        const fence = '`'.repeat(fenceLength)
        return `${fence}${language}\n${code}\n${fence}`
      }
      if (tag === 'BLOCKQUOTE') {
        const inner = Array.from(element.childNodes).map((child) => {
          if (child.nodeType === 3) return markdownEscapeText(child.nodeValue || '')
          if (isMarkdownBlockElement(child)) return markdownBlockFromElement(child)
          return markdownInlineFromNode(child)
        }).filter(part => part.trim() !== '').join('\n\n')
        return inner.split('\n').map(line => (line === '' ? '>' : `> ${line}`)).join('\n')
      }
      if (tag === 'UL' || tag === 'OL') return markdownListFromElement(element)
      if (tag === 'HR') return '---'
      if (tag === 'TABLE') return markdownTableFromElement(element)
      if (element.classList && element.classList.contains('dsh-files-table-wrap')) {
        const table = element.querySelector('table')
        return table ? markdownTableFromElement(table) : markdownInlineFromNode(element).trim()
      }
      if (tag === 'DIV' || tag === 'SECTION') {
        const blockChildren = Array.from(element.children).filter(isMarkdownBlockElement)
        if (blockChildren.length > 0) {
          const leading = Array.from(element.childNodes)
            .filter(child => child.nodeType === 3 && (child.nodeValue || '').trim() !== '')
            .map(child => markdownEscapeText(child.nodeValue || ''))
            .join('')
            .trim()
          const blocks = blockChildren.map(markdownBlockFromElement).filter(block => block !== '')
          if (leading !== '') blocks.unshift(escapeMarkdownBlockStarts(leading))
          return blocks.join('\n\n')
        }
        const inline = markdownInlineFromNode(element).trim()
        return inline === '' ? '' : escapeMarkdownBlockStarts(inline)
      }
      return markdownInlineFromNode(element).trim()
    }

    function markdownFromWysiwyg(root) {
      if (!root) return ''
      const blocks = []
      let inline = ''
      const flush = () => {
        const value = inline.trim()
        if (value !== '') blocks.push(escapeMarkdownBlockStarts(value))
        inline = ''
      }
      for (const node of Array.from(root.childNodes)) {
        if (node.nodeType === 8) continue
        if (node.nodeType === 3) {
          inline += markdownEscapeText(node.nodeValue || '')
          continue
        }
        if (node.nodeType !== 1) continue
        if (isMarkdownBlockElement(node)) {
          flush()
          const block = markdownBlockFromElement(node)
          if (block !== '') blocks.push(block)
        } else {
          inline += markdownInlineFromNode(node)
        }
      }
      flush()
      return blocks.length === 0 ? '' : `${blocks.join('\n\n')}\n`
    }

    function markdownHeadingLabel(value) {
      return String(value)
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/[*_`~]/g, '')
        .trim()
    }

    function extractMarkdownOutline(text) {
      const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n')
      const outline = []
      let fence = null
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index]
        const fenceMatch = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`]*)\s*$/.exec(line)
        if (fenceMatch) {
          const marker = fenceMatch[1][0]
          const length = fenceMatch[1].length
          if (fence === null) {
            fence = { marker, length }
            continue
          }
          if (fence.marker === marker && length >= fence.length) {
            fence = null
            continue
          }
        }
        if (fence !== null) continue
        const heading = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
        if (heading) {
          outline.push({
            level: heading[1].length,
            line: index + 1,
            text: markdownHeadingLabel(heading[2]) || heading[2].trim(),
          })
        }
      }
      return outline
    }

    function IconEditor({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'paper',
          d: 'M8 4.5h11.5L25 10v20.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-25a1 1 0 0 1 1-1Z',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'fold',
          d: 'M19.5 4.5V10H25',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'pencil',
          d: 'm12 24 9.5-9.5 3 3L15 27l-4 1 1-4Z',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinejoin: 'round',
        }),
      ])
    }

    function IconPlus({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M12 5v14M5 12h14',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
      }))
    }

    function IconRefresh({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M20 12a8 8 0 1 1-2.34-5.66M20 4v6h-6',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function IconClose({ size = 12 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M6 6l12 12M18 6L6 18',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
      }))
    }

    function IconSearch({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('circle', {
          key: 'circle',
          cx: 11,
          cy: 11,
          r: 6.5,
          stroke: 'currentColor',
          strokeWidth: 1.7,
        }),
        h('path', {
          key: 'handle',
          d: 'm16 16 5 5',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }),
      ])
    }

    function IconFullscreen({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function IconChat({ size = 18 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'bubble',
          d: 'M4 5.5h16v10.5H9l-5 3.5V5.5Z',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'lines',
          d: 'M8 9h8M8 12h5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
      ])
    }

    function IconWhaleTail({ size = 14 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M8.844 13.742C8.967 12.328 8.45 10.4 8.45 9.65C8.45 8.94 8.88 8.43 9.6 8.43C11.285 8.43 12.106 8.281 12.685 8.104C13.71 7.791 14.585 6.768 15.055 5.945C15.137 5.803 14.99 5.641 14.829 5.671C13.829 5.86 12.828 5.376 11.827 4.978C10.659 4.514 9.491 4.707 8.935 4.876C8.805 4.915 8.658 4.819 8.636 4.686C8.468 3.643 7.405 2.615 5.498 2.238C4.54 2.048 3.748 1.574 3.347 1.202C3.252 1.113 3.088 1.125 3.03 1.242C2.628 2.059 2.168 3.82 5.248 6.115C5.82 6.494 6.31 6.785 6.574 7.637C6.72 8.104 6.157 9.168 6.061 9.368C5.157 11.27 5.089 12.19 4.926 13.742',
        stroke: 'currentColor',
        strokeWidth: 1,
      }))
    }

    function IconAsk({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'bubble',
          d: 'M4 5.5h16v10.5H9l-5 3.5V5.5Z',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'question',
          d: 'M9.8 9.3a2.3 2.3 0 1 1 3.5 2c-.8.6-1.3 1-1.3 1.9',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('path', {
          key: 'dot',
          d: 'M12 15.7h.01',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }),
      ])
    }

    function IconMinimize({ size = 14 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M5 12h14',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
      }))
    }

    function IconExitFullscreen({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function IconUpload({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M12 16V4M7 9l5-5 5 5M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function IconDownload({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M12 4v12M7 11l5 5 5-5M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function IconChevron({ size = 12 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M9 6l6 6-6 6',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function IconFolder({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, h('path', {
        d: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h4l2 2h7A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinejoin: 'round',
      }))
    }

    function IconFile({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'doc',
          d: 'M6.5 3.5h7L18 8v12.5a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'fold',
          d: 'M13.5 3.5V8H18',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinejoin: 'round',
        }),
      ])
    }

    function IconOpenExternal({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'box',
          d: 'M13 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V11',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'arrow',
          d: 'M14 4h6v6M20 4l-9 9',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ])
    }

    function IconEncoding({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'latin',
          d: 'M3.5 18 7.5 7l4 11M5 14.5h5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'cjk',
          d: 'M14 7h6M17 4.5v5M14 11.5l6 5M20 11.5l-6 5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ])
    }

    function IconDecode({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'document',
          d: 'M6 4.5h7L18 9v10.5H6zM13 4.5V9h5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'text',
          d: 'M9 12.5h6M9 15.5h4',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('path', {
          key: 'arrow',
          d: 'm15.5 18 2.5 2.5L20.5 18M18 20.5V16',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ])
    }

    function IconSession({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
      }, [
        h('path', {
          key: 'bubble',
          d: 'M4 5.5h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-8l-4 3v-3H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinejoin: 'round',
        }),
        h('path', {
          key: 'line',
          d: 'M7 10h10',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
      ])
    }

    function ConfirmDialog({ title, message, confirmLabel, cancelLabel, confirmTitle, cancelTitle, danger, onConfirm, onCancel }) {
      return h('div', {
        className: 'dsh-files-dialog-layer',
        role: 'presentation',
        onMouseDown: onCancel,
      }, h('div', {
        className: 'dsh-files-dialog',
        role: 'alertdialog',
        'aria-modal': true,
        'aria-label': title,
        onMouseDown: event => event.stopPropagation(),
      }, [
        h('div', { key: 'title', className: 'dsh-files-dialog-title' }, title),
        h('div', { key: 'message', className: 'dsh-files-confirm-message' }, message),
        h('div', { key: 'actions', className: 'dsh-files-dialog-actions' }, [
          h('button', {
            key: 'cancel',
            type: 'button',
            className: 'dsh-files-btn-ghost',
            autoFocus: true,
            title: cancelTitle || cancelLabel,
            'aria-label': cancelTitle || cancelLabel,
            onClick: onCancel,
          }, cancelLabel),
          h('button', {
            key: 'confirm',
            type: 'button',
            className: danger ? 'dsh-files-save dsh-files-btn-danger' : 'dsh-files-save',
            title: confirmTitle || confirmLabel,
            'aria-label': confirmTitle || confirmLabel,
            onClick: onConfirm,
          }, confirmLabel),
        ]),
      ]))
    }

    function PluginSettings({ view, form, t }) {
      const snapshot = form && form.state
      const configuredRecycle = snapshot && snapshot.value
        ? snapshot.value.showRecycleBin !== false
        : true
      const configuredSessionFiles = snapshot && snapshot.value
        ? snapshot.value.showSessionFiles !== false
        : true
      const [recycleVisible, setRecycleVisible] = useState(configuredRecycle)
      const [sessionFilesVisible, setSessionFilesVisible] = useState(configuredSessionFiles)
      const [busyField, setBusyField] = useState('')
      const [failedField, setFailedField] = useState('')
      useEffect(() => {
        if (snapshot && snapshot.value) setRecycleVisible(snapshot.value.showRecycleBin !== false)
      }, [snapshot && snapshot.value ? snapshot.value.showRecycleBin : undefined])
      useEffect(() => {
        if (snapshot && snapshot.value) setSessionFilesVisible(snapshot.value.showSessionFiles !== false)
      }, [snapshot && snapshot.value ? snapshot.value.showSessionFiles : undefined])
      if (view === 'summary') {
        return `${t('panel.showRecycleBinHint')} ${t('panel.showSessionFilesHint')}`
      }
      const disabled = !form || !snapshot || snapshot.status !== 'ready' || !snapshot.writable
      const change = async (field, next, setValue) => {
        if (!form || !snapshot) return
        setFailedField('')
        setBusyField(field)
        try {
          const accepted = await form.mutate(
            [{ op: 'set', path: [field], value: next }],
            snapshot.revision,
          )
          if (accepted) setValue(next)
          else setFailedField(field)
        } catch {
          setFailedField(field)
        } finally {
          setBusyField('')
        }
      }
      const row = (field, title, hint, value, setValue) => h('div', {
        key: field,
        style: {
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px 24px',
          padding: '12px 0',
        },
      }, [
        h('div', { key: 'copy', style: { flex: '1 1 220px', minWidth: 0 } }, [
          h('div', { key: 'title', style: { fontSize: '13px', fontWeight: 600, lineHeight: '20px' } }, title),
          h('div', {
            key: 'hint',
            style: { marginTop: '4px', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px', lineHeight: '18px' },
          }, hint),
          failedField === field
            ? h('div', {
              key: 'error',
              role: 'alert',
              style: { marginTop: '4px', color: 'var(--dsw-alias-state-error-primary)', fontSize: '12px' },
            }, t('panel.settingSaveFailed'))
            : null,
        ]),
        h(Switch, {
          key: 'switch',
          className: 'dsh-files-setting-switch',
          checked: value,
          label: title,
          title,
          disabled: disabled || busyField !== '',
          onChange: next => change(field, next, setValue),
        }),
      ])
      return h('div', null, [
        h('style', { key: 'setting-styles' }, `
.dsh-files-setting-switch { position: relative; }
.dsh-files-setting-switch::after { content: ''; position: absolute; inset: -12px -8px; }
`),
        row(
          'showRecycleBin',
          t('panel.showRecycleBin'),
          t('panel.showRecycleBinHint'),
          recycleVisible,
          setRecycleVisible,
        ),
        row(
          'showSessionFiles',
          t('panel.showSessionFiles'),
          t('panel.showSessionFilesHint'),
          sessionFilesVisible,
          setSessionFilesVisible,
        ),
      ])
    }

    function PluginConfigPage({ view, t, configForm }) {
      const [snapshot, setSnapshot] = useState(() => {
        try {
          return configForm && typeof configForm.getSnapshot === 'function'
            ? configForm.getSnapshot()
            : undefined
        } catch {
          return undefined
        }
      })
      useEffect(() => {
        if (!configForm || typeof configForm.getSnapshot !== 'function') return undefined
        const update = () => {
          try {
            setSnapshot(configForm.getSnapshot())
          } catch {
            // Keep the last accepted snapshot when the mirror is unavailable.
          }
        }
        update()
        return typeof configForm.subscribe === 'function'
          ? configForm.subscribe(update)
          : undefined
      }, [configForm])
      const form = configForm && snapshot
        ? {
          state: snapshot,
          mutate: (ops, revision) => configForm.mutate(ops, revision),
        }
        : undefined
      return h(PluginSettings, { view, t, form })
    }

    function useConfirmDialog(t) {
      const [state, setState] = useState(null)
      const resolverRef = useRef(null)
      const settle = useCallback((value) => {
        const resolve = resolverRef.current
        resolverRef.current = null
        setState(null)
        if (resolve) resolve(value)
      }, [])
      const askConfirm = useCallback((message, options = {}) => {
        if (resolverRef.current) {
          const previous = resolverRef.current
          resolverRef.current = null
          previous(false)
        }
        return new Promise((resolve) => {
          resolverRef.current = resolve
          setState({
            title: options.title || t('confirm'),
            message,
            confirmLabel: options.confirmLabel || t('confirm'),
            cancelLabel: options.cancelLabel || t('cancel'),
            confirmTitle: options.confirmTitle || options.confirmLabel || t('confirm'),
            cancelTitle: options.cancelTitle || options.cancelLabel || t('cancel'),
            danger: options.danger === true,
          })
        })
      }, [t])
      useEffect(() => () => {
        const resolve = resolverRef.current
        resolverRef.current = null
        if (resolve) resolve(false)
      }, [])
      useEffect(() => {
        if (state === null) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            settle(false)
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [state, settle])
      return {
        askConfirm,
        pending: state !== null,
        dialog: state === null ? null : h(ConfirmDialog, {
          key: 'confirm-dialog',
          ...state,
          onConfirm: () => settle(true),
          onCancel: () => settle(false),
        }),
      }
    }

    function buildMinimapChunks(text) {
      if (typeof text !== 'string' || text === '') return { chunks: [], lineCount: 0 }
      const lines = text.split('\n')
      const step = Math.max(1, Math.ceil(lines.length / 160))
      const raw = []
      let maxLength = 0
      for (let index = 0; index < lines.length; index += step) {
        let longest = 0
        const end = Math.min(index + step, lines.length)
        for (let line = index; line < end; line += 1) {
          const length = lines[line].trimEnd().length
          if (length > longest) longest = length
        }
        raw.push(longest)
        if (longest > maxLength) maxLength = longest
      }
      return {
        lineCount: lines.length,
        chunks: raw.map(length => ({
          width: length === 0 || maxLength === 0
            ? 0
            : Math.min(100, Math.max(8, Math.round(100 * Math.sqrt(length / maxLength)))),
        })),
      }
    }

    function Minimap({ text, scrollElement, t }) {
      const viewRef = useRef(null)
      const dragRef = useRef(null)
      const [viewport, setViewport] = useState({ top: 0, height: 100, overflow: false })
      const [dragging, setDragging] = useState(false)
      const { chunks, lineCount } = useMemo(() => buildMinimapChunks(text), [text])

      useEffect(() => {
        if (!scrollElement) {
          setViewport({ top: 0, height: 100, overflow: false })
          return undefined
        }
        const update = () => {
          const scrollHeight = scrollElement.scrollHeight
          const clientHeight = scrollElement.clientHeight
          const height = scrollHeight > 0
            ? Math.min(100, Math.max(4, (clientHeight / scrollHeight) * 100))
            : 100
          const top = scrollHeight > clientHeight && scrollHeight > 0
            ? Math.min(100 - height, Math.max(0, (scrollElement.scrollTop / scrollHeight) * 100))
            : 0
          setViewport({
            top,
            height,
            overflow: scrollHeight > clientHeight + 1,
          })
        }
        update()
        scrollElement.addEventListener('scroll', update, { passive: true })
        let observer = null
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(update)
          observer.observe(scrollElement)
          if (scrollElement.firstElementChild) observer.observe(scrollElement.firstElementChild)
        }
        return () => {
          scrollElement.removeEventListener('scroll', update)
          if (observer) observer.disconnect()
        }
      }, [scrollElement, text])

      if (!scrollElement || chunks.length === 0) return null
      if (!viewport.overflow && lineCount <= 20) return null

      const jumpTo = (clientY) => {
        const view = viewRef.current
        if (!view || !scrollElement) return
        const rect = view.getBoundingClientRect()
        if (rect.height <= 0) return
        const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
        scrollElement.scrollTop = ratio * Math.max(0, scrollElement.scrollHeight - scrollElement.clientHeight)
      }
      const onPointerDown = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        dragRef.current = event.pointerId
        setDragging(true)
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          // Pointer capture is best effort.
        }
        jumpTo(event.clientY)
      }
      const onPointerMove = (event) => {
        if (dragRef.current !== event.pointerId) return
        jumpTo(event.clientY)
      }
      const onPointerEnd = (event) => {
        if (dragRef.current !== event.pointerId) return
        dragRef.current = null
        setDragging(false)
        try {
          event.currentTarget.releasePointerCapture(event.pointerId)
        } catch {
          // Pointer capture may already be released.
        }
      }
      const onKeyDown = (event) => {
        const page = Math.max(40, scrollElement.clientHeight * 0.9)
        if (event.key === 'ArrowDown') scrollElement.scrollTop += 40
        else if (event.key === 'ArrowUp') scrollElement.scrollTop -= 40
        else if (event.key === 'PageDown') scrollElement.scrollTop += page
        else if (event.key === 'PageUp') scrollElement.scrollTop -= page
        else if (event.key === 'Home') scrollElement.scrollTop = 0
        else if (event.key === 'End') scrollElement.scrollTop = scrollElement.scrollHeight
        else return
        event.preventDefault()
      }
      return h('aside', {
        className: 'dsh-files-minimap',
        role: 'slider',
        tabIndex: 0,
        'aria-orientation': 'vertical',
        'aria-label': t('panel.minimap'),
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(viewport.top),
        'data-dragging': dragging ? 'true' : undefined,
        title: t('panel.minimapHint'),
        onPointerDown,
        onPointerMove,
        onPointerUp: onPointerEnd,
        onPointerCancel: onPointerEnd,
        onLostPointerCapture: onPointerEnd,
        onWheel: (event) => {
          event.preventDefault()
          scrollElement.scrollTop += event.deltaY
        },
        onKeyDown,
      }, h('div', {
        className: 'dsh-files-minimap-view',
        ref: viewRef,
      }, [
        h('svg', {
          key: 'svg',
          className: 'dsh-files-minimap-svg',
          viewBox: `0 0 100 ${chunks.length}`,
          preserveAspectRatio: 'none',
          'aria-hidden': true,
        }, chunks.map((chunk, index) => h('rect', {
          key: index,
          className: 'dsh-files-minimap-bar',
          x: 0,
          y: index + 0.15,
          width: chunk.width,
          height: 0.7,
          rx: 0.35,
          opacity: chunk.width === 0 ? 0 : 1,
        }))),
        viewport.overflow
          ? h('div', {
            key: 'viewport',
            className: 'dsh-files-minimap-viewport',
            style: {
              top: `${viewport.top}%`,
              height: `${viewport.height}%`,
            },
            'aria-hidden': true,
          })
          : null,
      ]))
    }

    const editorHighlightStyle = HighlightStyle.define([
      { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword, tags.moduleKeyword], color: 'var(--dsh-files-syntax-keyword)' },
      { tag: [tags.string, tags.regexp], color: 'var(--dsh-files-syntax-string)' },
      { tag: [tags.number, tags.bool, tags.null], color: 'var(--dsh-files-syntax-number)' },
      { tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment], color: 'var(--dsh-files-syntax-comment)', fontStyle: 'italic' },
      { tag: tags.function(tags.variableName), color: 'var(--dsh-files-syntax-function)' },
      { tag: [tags.typeName, tags.className, tags.namespace], color: 'var(--dsh-files-syntax-type)' },
      { tag: [tags.propertyName, tags.attributeName], color: 'var(--dsh-files-syntax-property)' },
      { tag: tags.tagName, color: 'var(--dsh-files-syntax-tag)' },
      { tag: tags.operator, color: 'var(--dsh-files-syntax-operator)' },
      { tag: [tags.meta, tags.processingInstruction], color: 'var(--dsh-files-syntax-comment)' },
      { tag: tags.invalid, color: 'var(--dsw-alias-state-error-primary)' },
    ])

    function languageExtensionForPath(path) {
      const name = (path || '').toLowerCase()
      if (/\.(js|mjs|cjs|jsx)$/.test(name)) return javascript({ jsx: true })
      if (/\.(ts|mts|cts|tsx)$/.test(name)) return javascript({ jsx: name.endsWith('.tsx'), typescript: true })
      if (/\.(json|jsonc)$/.test(name)) return json()
      if (/\.(md|markdown)$/.test(name)) return markdown()
      if (/\.(html|htm|vue|svelte|astro)$/.test(name)) return html()
      if (/\.(css|scss|less)$/.test(name)) return css()
      if (/\.(xml|svg|xsl)$/.test(name)) return xml()
      if (/\.py$/.test(name)) return python()
      if (/\.rs$/.test(name)) return rust()
      if (/\.java$/.test(name)) return java()
      if (/\.(c|h|cc|cpp|cxx|hpp|hh)$/.test(name)) return cpp()
      if (/\.sql$/.test(name)) return sql()
      if (/\.(yaml|yml)$/.test(name)) return yaml()
      if (/\.go$/.test(name)) return go()
      return []
    }

    function makeFindElement(tag, properties = {}, children = []) {
      const node = document.createElement(tag)
      for (const [key, value] of Object.entries(properties)) {
        if (value === undefined || value === null) continue
        if (key === 'className') node.className = value
        else if (key === 'text') node.textContent = value
        else if (key === 'attributes') {
          for (const [name, attr] of Object.entries(value)) node.setAttribute(name, attr)
        } else if (key === 'on') {
          for (const [name, handler] of Object.entries(value)) node.addEventListener(name, handler)
        } else if (key in node) node[key] = value
        else node.setAttribute(key, value)
      }
      for (const child of children) {
        if (child === null || child === undefined) continue
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child)
      }
      return node
    }

    function sameSearchQuery(left, right) {
      return Boolean(left && right
        && left.search === right.search
        && left.caseSensitive === right.caseSensitive
        && left.wholeWord === right.wholeWord
        && left.regexp === right.regexp
        && left.replace === right.replace)
    }

    class EditorSearchPanel {
      constructor(view, t) {
        this.view = view
        this.t = t
        this.query = getSearchQuery(view.state)
        this.options = {
          caseSensitive: this.query.caseSensitive,
          wholeWord: this.query.wholeWord,
          regexp: this.query.regexp,
        }
        this.replaceOpen = false
        this.canReplace = !view.state.readOnly
        this.countTimer = null
        this.destroyed = false
        this.build()
        this.setQuery(this.query)
        this.dom.__dshOpenFind = () => {
          this.setReplaceOpen(false)
          this.focusSearch()
        }
        this.dom.__dshOpenReplace = () => {
          if (!this.canReplace) return
          this.setReplaceOpen(true)
          this.focusReplace()
        }
        this.scheduleCount()
      }

      get top() { return true }
      get pos() { return 70 }

      build() {
        const t = this.t
        this.expandButton = makeFindElement('button', {
          className: 'dsh-files-findbar-btn dsh-files-findbar-expand',
          type: 'button',
          title: t('panel.toggleReplace'),
          attributes: { 'aria-label': t('panel.toggleReplace'), 'aria-expanded': 'false' },
          on: { click: () => this.setReplaceOpen(!this.replaceOpen) },
        }, [
          makeFindElement('span', { className: 'dsh-files-findbar-chevron', text: '›' }),
        ])
        this.searchInput = makeFindElement('input', {
          className: 'dsh-files-findbar-input',
          type: 'text',
          placeholder: t('panel.find'),
          attributes: {
            name: 'search',
            'aria-label': t('panel.find'),
            'main-field': 'true',
            autocomplete: 'off',
            autocapitalize: 'off',
            autocorrect: 'off',
            spellcheck: 'false',
          },
          on: { input: () => this.commit(), keydown: event => this.onKeyDown(event) },
        })
        this.countElement = makeFindElement('span', {
          className: 'dsh-files-findbar-count',
          attributes: { 'aria-live': 'polite' },
        })
        this.optionButtons = {
          caseSensitive: this.buildOption('caseSensitive', 'Aa', `${t('panel.matchCase')} (Alt+C)`),
          wholeWord: this.buildOption('wholeWord', 'W', `${t('panel.wholeWord')} (Alt+W)`),
          regexp: this.buildOption('regexp', '.*', `${t('panel.useRegex')} (Alt+R)`),
        }
        this.prevButton = makeFindElement('button', {
          className: 'dsh-files-findbar-btn',
          type: 'button',
          title: `${t('panel.findPrevious')} (Shift+F3 / Ctrl+Shift+G)`,
          attributes: { 'aria-label': t('panel.findPrevious') },
          text: '↑',
          on: { click: () => { findPrevious(this.view) } },
        })
        this.nextButton = makeFindElement('button', {
          className: 'dsh-files-findbar-btn',
          type: 'button',
          title: `${t('panel.findNext')} (F3 / Ctrl+G)`,
          attributes: { 'aria-label': t('panel.findNext') },
          text: '↓',
          on: { click: () => { findNext(this.view) } },
        })
        this.closeButton = makeFindElement('button', {
          className: 'dsh-files-findbar-btn',
          type: 'button',
          title: t('panel.closeFind'),
          attributes: { 'aria-label': t('panel.closeFind') },
          text: '×',
          on: { click: () => closeSearchPanel(this.view) },
        })
        this.replaceInput = makeFindElement('input', {
          className: 'dsh-files-findbar-input',
          type: 'text',
          placeholder: t('panel.replace'),
          attributes: {
            name: 'replace',
            'aria-label': t('panel.replace'),
            autocomplete: 'off',
            autocapitalize: 'off',
            autocorrect: 'off',
            spellcheck: 'false',
          },
          on: { input: () => this.commit(), keydown: event => this.onKeyDown(event) },
        })
        this.replaceButton = makeFindElement('button', {
          className: 'dsh-files-findbar-btn dsh-files-findbar-action',
          type: 'button',
          title: `${t('panel.replaceOne')} (Ctrl+Shift+1)`,
          attributes: { 'aria-label': t('panel.replaceOne') },
          text: t('panel.replaceOneShort'),
          on: { click: () => { replaceNext(this.view) } },
        })
        this.replaceAllButton = makeFindElement('button', {
          className: 'dsh-files-findbar-btn dsh-files-findbar-action',
          type: 'button',
          title: `${t('panel.replaceAll')} (Ctrl+Alt+Enter)`,
          attributes: { 'aria-label': t('panel.replaceAll') },
          text: t('panel.replaceAllShort'),
          on: { click: () => { replaceAll(this.view) } },
        })
        this.replaceRow = makeFindElement('div', {
          className: 'dsh-files-findbar-row dsh-files-findbar-replace-row',
          hidden: true,
        }, [this.replaceInput, this.replaceButton, this.replaceAllButton])
        const firstRow = makeFindElement('div', { className: 'dsh-files-findbar-row' }, [
          this.expandButton,
          this.searchInput,
          this.countElement,
          this.optionButtons.caseSensitive,
          this.optionButtons.wholeWord,
          this.optionButtons.regexp,
          makeFindElement('span', {
            className: 'dsh-files-findbar-separator',
            attributes: { 'aria-hidden': 'true' },
          }),
          this.prevButton,
          this.nextButton,
          this.closeButton,
        ])
        this.dom = makeFindElement('div', {
          className: 'cm-search dsh-files-findbar',
          attributes: { role: 'search', 'aria-label': t('panel.find') },
          on: { keydown: event => this.onKeyDown(event) },
        }, [firstRow, this.replaceRow])
        if (!this.canReplace) {
          this.expandButton.hidden = true
          this.replaceRow.hidden = true
        }
      }

      buildOption(name, label, title) {
        return makeFindElement('button', {
          className: 'dsh-files-findbar-btn dsh-files-findbar-option',
          type: 'button',
          title,
          attributes: { 'aria-label': title, 'aria-pressed': 'false' },
          text: label,
          on: { click: () => this.toggleOption(name) },
        })
      }

      focusSearch() {
        this.searchInput.focus()
        this.searchInput.select()
      }

      focusReplace() {
        this.replaceInput.focus()
        this.replaceInput.select()
      }

      setReplaceOpen(open) {
        if (!this.canReplace) return
        this.replaceOpen = open
        this.replaceRow.hidden = !open
        this.expandButton.setAttribute('aria-expanded', open ? 'true' : 'false')
      }

      toggleOption(name) {
        this.options[name] = !this.options[name]
        this.syncOptions()
        this.commit()
      }

      syncOptions() {
        for (const [name, button] of Object.entries(this.optionButtons)) {
          button.setAttribute('aria-pressed', this.options[name] ? 'true' : 'false')
        }
      }

      currentQueryFromInputs() {
        return new SearchQuery({
          search: this.searchInput.value,
          caseSensitive: this.options.caseSensitive,
          wholeWord: this.options.wholeWord,
          regexp: this.options.regexp,
          literal: Boolean(this.query && this.query.literal),
          replace: this.replaceInput.value,
        })
      }

      commit() {
        const next = this.currentQueryFromInputs()
        if (!sameSearchQuery(next, this.query)) {
          this.query = next
          this.view.dispatch({ effects: setSearchQuery.of(next) })
        }
        this.scheduleCount()
      }

      setQuery(query) {
        this.query = query
        if (this.searchInput.value !== query.search) this.searchInput.value = query.search
        if (this.replaceInput.value !== query.replace) this.replaceInput.value = query.replace
        this.options = {
          caseSensitive: query.caseSensitive,
          wholeWord: query.wholeWord,
          regexp: query.regexp,
        }
        this.syncOptions()
      }

      onKeyDown(event) {
        if (event.isComposing) return
        if (runScopeHandlers(this.view, event, 'search-panel')) {
          event.preventDefault()
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          closeSearchPanel(this.view)
          this.view.focus()
          return
        }
        if (event.key === 'Enter' && event.target === this.searchInput) {
          event.preventDefault()
          ;(event.shiftKey ? findPrevious : findNext)(this.view)
          return
        }
        if (event.key === 'Enter' && event.target === this.replaceInput) {
          event.preventDefault()
          replaceNext(this.view)
          return
        }
        if (event.altKey && !event.ctrlKey && !event.metaKey) {
          const key = event.key.toLowerCase()
          if (key === 'c' || key === 'w' || key === 'r') {
            event.preventDefault()
            this.toggleOption(key === 'c' ? 'caseSensitive' : key === 'w' ? 'wholeWord' : 'regexp')
          }
        }
      }

      scheduleCount() {
        if (this.destroyed) return
        if (this.countTimer) clearTimeout(this.countTimer)
        this.countTimer = setTimeout(() => {
          this.countTimer = null
          this.updateCount()
        }, 80)
      }

      updateCount() {
        const query = getSearchQuery(this.view.state)
        let text = ''
        let state = ''
        if (query.search !== '') {
          if (!query.valid) {
            text = this.t('panel.findInvalidRegex')
            state = 'error'
          } else {
            let total = 0
            let current = 0
            let limited = false
            const head = this.view.state.selection.main.head
            try {
              const cursor = query.getCursor(this.view.state)
              for (let next = cursor.next(); !next.done; next = cursor.next()) {
                if (total >= 1000) {
                  limited = true
                  break
                }
                total += 1
                if (next.value.from <= head && head <= next.value.to) current = total
              }
            } catch {
              text = this.t('panel.findInvalidRegex')
              state = 'error'
            }
            if (text === '') {
              if (total === 0) {
                text = this.t('panel.findNoResults')
                state = 'error'
              } else {
                const suffix = limited ? '+' : ''
                text = current > 0 ? `${current}/${total}${suffix}` : `${total}${suffix}`
              }
            }
          }
        }
        this.countElement.textContent = text
        if (state === '') this.countElement.removeAttribute('data-state')
        else this.countElement.setAttribute('data-state', state)
      }

      update(update) {
        const query = getSearchQuery(update.state)
        const changed = !sameSearchQuery(query, this.query)
        if (changed) this.setQuery(query)
        if (changed || update.docChanged || update.selectionSet) this.scheduleCount()
      }

      mount() {
        this.focusSearch()
      }

      destroy() {
        this.destroyed = true
        if (this.countTimer) clearTimeout(this.countTimer)
        this.countTimer = null
      }
    }

    function ensureSearchPanel(view) {
      if (!searchPanelOpen(view.state)) openSearchPanel(view)
      return true
    }

    function openFindPanel(view) {
      ensureSearchPanel(view)
      const panel = view.dom.querySelector('.dsh-files-findbar')
      if (panel && typeof panel.__dshOpenFind === 'function') panel.__dshOpenFind()
      else setTimeout(() => {
        const mounted = view.dom.querySelector('.dsh-files-findbar')
        if (mounted && typeof mounted.__dshOpenFind === 'function') mounted.__dshOpenFind()
      }, 0)
      return true
    }

    function openSearchReplacePanel(view) {
      ensureSearchPanel(view)
      const expand = () => {
        const panel = view.dom.querySelector('.dsh-files-findbar')
        if (panel && typeof panel.__dshOpenReplace === 'function') {
          panel.__dshOpenReplace()
          return true
        }
        return false
      }
      if (!expand()) setTimeout(expand, 0)
      return true
    }

    function toggleSearchOption(view, option) {
      ensureSearchPanel(view)
      const query = getSearchQuery(view.state)
      const next = new SearchQuery({
        search: query.search,
        caseSensitive: option === 'caseSensitive' ? !query.caseSensitive : query.caseSensitive,
        wholeWord: option === 'wholeWord' ? !query.wholeWord : query.wholeWord,
        regexp: option === 'regexp' ? !query.regexp : query.regexp,
        replace: query.replace,
        literal: Boolean(query.literal),
      })
      view.dispatch({ effects: setSearchQuery.of(next) })
      return true
    }

    function runFindAction(view, action) {
      ensureSearchPanel(view)
      return action(view)
    }

    function searchKeymapExtension() {
      return Prec.high(keymap.of([
        { key: 'Mod-f', run: openFindPanel, scope: 'editor search-panel' },
        { key: 'Mod-r', run: openSearchReplacePanel, scope: 'editor search-panel' },
        { key: 'Alt-c', run: view => toggleSearchOption(view, 'caseSensitive'), scope: 'editor search-panel' },
        { key: 'Alt-w', run: view => toggleSearchOption(view, 'wholeWord'), scope: 'editor search-panel' },
        { key: 'Alt-r', run: view => toggleSearchOption(view, 'regexp'), scope: 'editor search-panel' },
        { key: 'Alt-Enter', run: view => runFindAction(view, selectMatches), scope: 'editor search-panel' },
        { key: 'Mod-Shift-1', run: view => runFindAction(view, replaceNext), scope: 'editor search-panel' },
        { key: 'Mod-Alt-Enter', run: view => runFindAction(view, replaceAll), scope: 'editor search-panel' },
      ]))
    }

    function CodeEditor({
      value,
      path,
      wrap,
      readOnly,
      visible,
      onChange,
      onSave,
      onQuickOpen,
      onProjectSearch,
      revealLine,
      revealToken,
      revealHeadingLine,
      revealHeadingToken,
      onScrollElement,
      handleRef,
      t,
    }) {
      const hostRef = useRef(null)
      const viewRef = useRef(null)
      const onScrollElementRef = useRef(onScrollElement)
      onScrollElementRef.current = onScrollElement
      const onChangeRef = useRef(onChange)
      const onSaveRef = useRef(onSave)
      onChangeRef.current = onChange
      onSaveRef.current = onSave
      const onQuickOpenRef = useRef(onQuickOpen)
      onQuickOpenRef.current = onQuickOpen
      const onProjectSearchRef = useRef(onProjectSearch)
      onProjectSearchRef.current = onProjectSearch
      const languageCompartment = useRef(new Compartment())
      const wrapCompartment = useRef(new Compartment())
      const readOnlyCompartment = useRef(new Compartment())

      useEffect(() => {
        const parent = hostRef.current
        if (!parent) return undefined
        const view = new EditorView({
          parent,
          state: EditorState.create({
            doc: value,
            extensions: [
              basicSetup,
              search({ top: true, createPanel: view => new EditorSearchPanel(view, t) }),
              searchKeymapExtension(),
              languageCompartment.current.of(languageExtensionForPath(path)),
              wrapCompartment.current.of(wrap ? EditorView.lineWrapping : []),
              readOnlyCompartment.current.of([
                EditorState.readOnly.of(Boolean(readOnly)),
                EditorView.editable.of(true),
              ]),
              syntaxHighlighting(editorHighlightStyle),
              EditorView.updateListener.of((update) => {
                if (update.docChanged) onChangeRef.current?.(update.state.doc.toString())
              }),
              keymap.of([{
                key: 'Mod-s',
                run: () => {
                  onSaveRef.current?.()
                  return true
                },
              }, {
                key: 'Mod-p',
                run: () => {
                  if (typeof onQuickOpenRef.current !== 'function') return false
                  onQuickOpenRef.current()
                  return true
                },
              }, {
                key: 'Shift-Mod-f',
                run: () => {
                  if (typeof onProjectSearchRef.current !== 'function') return false
                  onProjectSearchRef.current()
                  return true
                },
              }]),
              EditorState.tabSize.of(2),
            ],
          }),
        })
        viewRef.current = view
        let pointerDragCleanup = null
        const isCoarsePointer = () => {
          try {
            return typeof window !== 'undefined'
              && typeof window.matchMedia === 'function'
              && window.matchMedia('(pointer: coarse)').matches
          } catch {
            return false
          }
        }
        const startPointerSelectionDrag = ({
          anchor,
          initialHead,
          mapPoint,
          clientX,
          clientY,
          allowHorizontal = true,
        }) => {
          if (pointerDragCleanup) pointerDragCleanup()
          let pointerX = clientX
          let pointerY = clientY
          let lastHead = initialHead
          let raf = 0
          let lastFrame = 0
          let ended = false
          const lineHeight = Math.max(12, view.defaultLineHeight || 22)
          const cellWidth = Math.max(6, lineHeight / 3)
          const update = () => {
            if (ended) return
            const head = mapPoint(pointerX, pointerY)
            if (head === null || head === lastHead) return
            lastHead = head
            view.dispatch({ selection: { anchor, head }, userEvent: 'select.pointer' })
          }
          const scrollFrame = (time) => {
            if (ended) {
              raf = 0
              return
            }
            const scroller = view.scrollDOM
            const rect = scroller.getBoundingClientRect()
            const canScrollY = scroller.scrollHeight > scroller.clientHeight + 1
            const canScrollX = allowHorizontal && scroller.scrollWidth > scroller.clientWidth + 1
            const outsideY = canScrollY
              ? (pointerY < rect.top ? pointerY - rect.top : (pointerY > rect.bottom ? pointerY - rect.bottom : 0))
              : 0
            const outsideX = canScrollX
              ? (pointerX < rect.left ? pointerX - rect.left : (pointerX > rect.right ? pointerX - rect.right : 0))
              : 0
            if (outsideX === 0 && outsideY === 0) {
              raf = 0
              lastFrame = 0
              return
            }
            const now = typeof time === 'number' ? time : performance.now()
            const elapsed = Math.min(100, lastFrame === 0 ? 16 : now - lastFrame)
            lastFrame = now
            let moved = false
            if (outsideY !== 0) {
              const speed = Math.min(120, 6 + 6 * Math.abs(outsideY) / lineHeight) * lineHeight
              const before = scroller.scrollTop
              const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
              scroller.scrollTop = outsideY < 0
                ? Math.max(0, before - speed * elapsed / 1000)
                : Math.min(max, before + speed * elapsed / 1000)
              moved = moved || scroller.scrollTop !== before
            }
            if (outsideX !== 0) {
              const speed = Math.min(120, 6 + 6 * Math.abs(outsideX) / cellWidth) * cellWidth
              const before = scroller.scrollLeft
              const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
              scroller.scrollLeft = outsideX < 0
                ? Math.max(0, before - speed * elapsed / 1000)
                : Math.min(max, before + speed * elapsed / 1000)
              moved = moved || scroller.scrollLeft !== before
            }
            if (moved) {
              update()
              raf = requestAnimationFrame(scrollFrame)
            } else {
              raf = 0
              lastFrame = 0
            }
          }
          const ensureAutoScroll = () => {
            const scroller = view.scrollDOM
            const rect = scroller.getBoundingClientRect()
            const canScrollY = scroller.scrollHeight > scroller.clientHeight + 1
            const canScrollX = allowHorizontal && scroller.scrollWidth > scroller.clientWidth + 1
            const outside = (canScrollY && (pointerY < rect.top || pointerY > rect.bottom))
              || (canScrollX && (pointerX < rect.left || pointerX > rect.right))
            if (outside) {
              if (!raf) {
                lastFrame = 0
                raf = requestAnimationFrame(scrollFrame)
              }
            } else if (raf) {
              cancelAnimationFrame(raf)
              raf = 0
              lastFrame = 0
            }
          }
          const cleanup = () => {
            if (ended) return
            ended = true
            if (raf) cancelAnimationFrame(raf)
            raf = 0
            window.removeEventListener('mousemove', onMove, true)
            window.removeEventListener('mouseup', onUp, true)
            window.removeEventListener('blur', onBlur)
            if (pointerDragCleanup === cleanup) pointerDragCleanup = null
          }
          const onMove = (moveEvent) => {
            if (ended) return
            if ((moveEvent.buttons & 1) === 0) {
              cleanup()
              return
            }
            moveEvent.preventDefault()
            pointerX = moveEvent.clientX
            pointerY = moveEvent.clientY
            update()
            ensureAutoScroll()
          }
          const onUp = (upEvent) => {
            if (!ended && lastHead !== initialHead && upEvent) {
              pointerX = upEvent.clientX
              pointerY = upEvent.clientY
              update()
            }
            cleanup()
          }
          const onBlur = () => {
            cleanup()
          }
          pointerDragCleanup = cleanup
          window.addEventListener('mousemove', onMove, true)
          window.addEventListener('mouseup', onUp, true)
          window.addEventListener('blur', onBlur)
        }
        const onGutterMouseDown = (event) => {
          if (event.button !== 0) return
          if (isCoarsePointer()) return
          const target = event.target
          if (!target || typeof target.closest !== 'function' || target.closest('.cm-lineNumbers') === null) return
          const mapPoint = (clientX, clientY) => {
            const contentRect = view.contentDOM.getBoundingClientRect()
            const scrollerRect = view.scrollDOM.getBoundingClientRect()
            const y = Math.min(Math.max(clientY, scrollerRect.top + 1), scrollerRect.bottom - 1)
            const x = Math.max(contentRect.left + 2, clientX)
            return view.posAtCoords({ x, y })
          }
          const startPos = mapPoint(event.clientX, event.clientY)
          if (startPos === null) return
          event.preventDefault()
          event.stopPropagation()
          view.focus()
          const anchor = event.shiftKey ? view.state.selection.main.anchor : startPos
          view.dispatch({ selection: { anchor, head: startPos }, userEvent: 'select.pointer' })
          startPointerSelectionDrag({
            anchor,
            initialHead: startPos,
            mapPoint,
            clientX: event.clientX,
            clientY: event.clientY,
            allowHorizontal: false,
          })
        }
        const onTextMouseDown = (event) => {
          if (event.button !== 0 || event.shiftKey || event.detail > 1) return
          if (event.altKey || event.ctrlKey || event.metaKey) return
          if (isCoarsePointer()) return
          const target = event.target
          if (!target || typeof target.closest !== 'function') return
          if (target.closest('.cm-gutters, button, a, input, textarea, select')) return
          if (target.closest('.cm-content') === null) return
          const mapPoint = (clientX, clientY) => {
            const scrollerRect = view.scrollDOM.getBoundingClientRect()
            const x = Math.min(scrollerRect.right - 1, Math.max(scrollerRect.left + 1, clientX))
            const y = Math.min(scrollerRect.bottom - 1, Math.max(scrollerRect.top + 1, clientY))
            return view.posAtCoords({ x, y })
          }
          const startPos = mapPoint(event.clientX, event.clientY)
          if (startPos === null) return
          const existing = view.state.selection.ranges.some(
            range => !range.empty && startPos >= range.from && startPos < range.to,
          )
          if (existing) return
          event.preventDefault()
          event.stopPropagation()
          view.focus()
          view.dispatch({ selection: { anchor: startPos, head: startPos }, userEvent: 'select.pointer' })
          startPointerSelectionDrag({
            anchor: startPos,
            initialHead: startPos,
            mapPoint,
            clientX: event.clientX,
            clientY: event.clientY,
          })
        }
        view.dom.addEventListener('mousedown', onGutterMouseDown, true)
        view.dom.addEventListener('mousedown', onTextMouseDown, true)
        if (typeof onScrollElementRef.current === 'function') {
          onScrollElementRef.current(view.scrollDOM)
        }
        return () => {
          if (pointerDragCleanup) pointerDragCleanup()
          if (typeof onScrollElementRef.current === 'function') {
            onScrollElementRef.current(null)
          }
          view.dom.removeEventListener('mousedown', onGutterMouseDown, true)
          view.dom.removeEventListener('mousedown', onTextMouseDown, true)
          view.destroy()
          viewRef.current = null
        }
      }, [])

      useEffect(() => {
        const view = viewRef.current
        if (!view) return
        const current = view.state.doc.toString()
        if (value !== current) {
          view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
        }
      }, [value])

      useEffect(() => {
        const view = viewRef.current
        if (!view) return
        view.dispatch({
          effects: wrapCompartment.current.reconfigure(wrap ? EditorView.lineWrapping : []),
        })
      }, [wrap])

      useEffect(() => {
        const view = viewRef.current
        if (!view) return
        view.dispatch({
          effects: languageCompartment.current.reconfigure(languageExtensionForPath(path)),
        })
      }, [path])

      useEffect(() => {
        const view = viewRef.current
        if (!view) return
        view.dispatch({
          effects: readOnlyCompartment.current.reconfigure([
            EditorState.readOnly.of(Boolean(readOnly)),
            EditorView.editable.of(true),
          ]),
        })
      }, [readOnly])

      useEffect(() => {
        if (!visible) return
        const view = viewRef.current
        if (view) view.requestMeasure()
      }, [visible])

      useEffect(() => {
        if (!handleRef) return undefined
        handleRef.current = {
          openSearch: (replace = false) => {
            const view = viewRef.current
            if (!view) return false
            if (replace) openSearchReplacePanel(view)
            else openFindPanel(view)
            return true
          },
          focus: () => {
            const view = viewRef.current
            if (!view) return
            view.focus()
            view.dispatch({
              effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: 'nearest' }),
            })
          },
          blur: () => {
            const view = viewRef.current
            if (view) view.contentDOM.blur()
          },
        }
        return () => {
          handleRef.current = null
        }
      }, [handleRef])

      useEffect(() => {
        if (typeof window === 'undefined' || !window.visualViewport) return undefined
        const viewport = window.visualViewport
        let frame = 0
        const update = () => {
          if (frame) cancelAnimationFrame(frame)
          frame = requestAnimationFrame(() => {
            frame = 0
            const view = viewRef.current
            if (!view || !view.hasFocus) return
            view.requestMeasure()
            view.dispatch({
              effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: 'nearest' }),
            })
          })
        }
        viewport.addEventListener('resize', update)
        viewport.addEventListener('scroll', update)
        return () => {
          if (frame) cancelAnimationFrame(frame)
          viewport.removeEventListener('resize', update)
          viewport.removeEventListener('scroll', update)
        }
      }, [])

      useEffect(() => {
        const view = viewRef.current
        if (!view) return
        const lineNumber = Number(revealLine)
        if (!Number.isFinite(lineNumber) || lineNumber < 1) return
        const clamped = Math.min(Math.max(1, Math.floor(lineNumber)), view.state.doc.lines)
        const line = view.state.doc.line(clamped)
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
        })
        view.focus()
      }, [revealToken, revealLine])

      useEffect(() => {
        if (!visible) return
        const view = viewRef.current
        if (!view) return
        const lineNumber = Number(revealHeadingLine)
        if (!Number.isFinite(lineNumber) || lineNumber < 1) return
        const clamped = Math.min(Math.max(1, Math.floor(lineNumber)), view.state.doc.lines)
        const line = view.state.doc.line(clamped)
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: 'start' }),
        })
        view.focus()
      }, [revealHeadingToken, revealHeadingLine, visible])

      return h('div', { className: 'dsh-files-cm', ref: hostRef })
    }

    function PdfPreview({ workspaceId, sessionId = '', reloadToken = 0, path, t }) {
      const [nonce, setNonce] = useState(0)
      const reloadTokenRef = useRef(reloadToken)
      useEffect(() => {
        if (reloadToken === reloadTokenRef.current) return
        reloadTokenRef.current = reloadToken
        setNonce(value => value + 1)
      }, [reloadToken])
      const preferRaster = useMemo(() => isIosTouchDevice(), [])
      const query = useMemo(() => {
        const params = new URLSearchParams({ path, v: String(nonce) })
        if (workspaceId !== '') params.set('workspaceId', workspaceId)
        else if (sessionId !== '') params.set('sessionId', sessionId)
        return params.toString()
      }, [workspaceId, sessionId, path, nonce])
      const resolveEndpoint = useCallback((endpoint) => {
        const target = `${endpoint}?${query}`
        try {
          return new URL(target, document.baseURI).href
        } catch {
          return target
        }
      }, [query])
      const url = useMemo(() => resolveEndpoint(PDF_ENDPOINT), [resolveEndpoint])
      const metaUrl = useMemo(() => resolveEndpoint(PDF_META_ENDPOINT), [resolveEndpoint])
      const pageBaseUrl = useMemo(() => resolveEndpoint(PDF_PAGE_ENDPOINT), [resolveEndpoint])
      const [rasterState, setRasterState] = useState(() => (preferRaster ? 'pending' : 'fallback'))
      const [rasterPages, setRasterPages] = useState(0)
      const [visiblePages, setVisiblePages] = useState(0)

      useEffect(() => {
        if (!preferRaster) {
          setRasterState('fallback')
          setRasterPages(0)
          setVisiblePages(0)
          return undefined
        }
        const controller = new AbortController()
        setRasterState('pending')
        setRasterPages(0)
        setVisiblePages(0)
        fetch(metaUrl, { credentials: 'same-origin', signal: controller.signal })
          .then(async (response) => {
            if (!response.ok) throw new Error('pdf-meta-unavailable')
            const data = await response.json().catch(() => null)
            const pages = data && Number(data.pages)
            if (!Number.isSafeInteger(pages) || pages < 1 || data.encrypted === true) {
              throw new Error('pdf-meta-unavailable')
            }
            return pages
          })
          .then((pages) => {
            if (controller.signal.aborted) return
            setRasterPages(pages)
            setVisiblePages(Math.min(3, pages))
            setRasterState('ready')
          })
          .catch(() => {
            if (!controller.signal.aborted) setRasterState('fallback')
          })
        return () => controller.abort()
      }, [preferRaster, metaUrl])

      const onPagesScroll = useCallback((event) => {
        if (rasterState !== 'ready' || visiblePages >= rasterPages) return
        const element = event.currentTarget
        if (element.scrollTop + element.clientHeight < element.scrollHeight - 600) return
        setVisiblePages(current => Math.min(rasterPages, current + 3))
      }, [rasterPages, rasterState, visiblePages])

      let body
      if (preferRaster && rasterState === 'pending') {
        body = h('div', { key: 'loading', className: 'dsh-files-status-panel', role: 'status' }, t('loading'))
      } else if (preferRaster && rasterState === 'ready') {
        const pages = []
        for (let page = 1; page <= visiblePages; page += 1) {
          pages.push(h('img', {
            key: page,
            className: 'dsh-files-pdf-page',
            src: `${pageBaseUrl}&page=${page}`,
            alt: `${path} (${page}/${rasterPages})`,
            loading: page <= 3 ? 'eager' : 'lazy',
            decoding: 'async',
            draggable: false,
          }))
        }
        body = h('div', {
          key: 'pages',
          className: 'dsh-files-pdf-pages',
          'data-pdf-pages': rasterPages,
          onScroll: onPagesScroll,
        }, pages)
      } else {
        body = h('div', { key: 'frame-body', className: 'dsh-files-pdf-body' }, h('iframe', {
          key: 'frame',
          className: 'dsh-files-pdf-frame',
          src: url,
          title: path,
          scrolling: 'yes',
        }))
      }
      return h('div', { className: 'dsh-files-pdf' }, [
        h('div', { key: 'toolbar', className: 'dsh-files-toolbar' }, [
          h('span', { key: 'name', className: 'dsh-files-status', title: path }, path),
          h('span', { key: 'spacer', className: 'dsh-files-spacer' }),
          h('a', {
            key: 'open',
            className: 'dsh-files-btn-ghost',
            href: url,
            target: '_blank',
            rel: 'noreferrer',
            title: t('panel.openInTab'),
            'aria-label': t('panel.openInTab'),
          }, t('panel.openInTabShort')),
        ]),
        body,
      ])
    }

    function OfficePreview({ workspaceId, sessionId = '', reloadToken = 0, path, t }) {
      const [nonce, setNonce] = useState(0)
      const reloadTokenRef = useRef(reloadToken)
      useEffect(() => {
        if (reloadToken === reloadTokenRef.current) return
        reloadTokenRef.current = reloadToken
        setNonce(value => value + 1)
      }, [reloadToken])
      const [status, setStatus] = useState('loading')
      const [pdfUrl, setPdfUrl] = useState('')
      const [error, setError] = useState('')
      const officeUrl = useMemo(() => {
        const params = new URLSearchParams({ path, v: String(nonce) })
        if (workspaceId !== '') params.set('workspaceId', workspaceId)
        else if (sessionId !== '') params.set('sessionId', sessionId)
        const query = `${OFFICE_ENDPOINT}?${params.toString()}`
        try {
          return new URL(query, document.baseURI).href
        } catch {
          return query
        }
      }, [workspaceId, sessionId, path, nonce])

      useEffect(() => {
        const controller = new AbortController()
        let cancelled = false
        let objectUrl = ''
        setStatus('loading')
        setError('')
        setPdfUrl('')
        fetch(officeUrl, { credentials: 'same-origin', signal: controller.signal }).then(async (response) => {
          if (!response.ok) {
            let data = null
            try {
              data = await response.json()
            } catch {
              data = null
            }
            const failure = new Error(
              (data && typeof data.message === 'string' && data.message) || `Request failed (${response.status})`,
            )
            failure.code = data && typeof data.error === 'string' ? data.error : 'http'
            throw failure
          }
          return response.blob()
        }).then((blob) => {
          if (cancelled) return
          objectUrl = URL.createObjectURL(blob)
          setPdfUrl(objectUrl)
          setStatus('ready')
        }).catch((caught) => {
          if (cancelled || caught?.name === 'AbortError') return
          setError(errorMessage(t, caught))
          setStatus('error')
        })
        return () => {
          cancelled = true
          controller.abort()
          if (objectUrl !== '') URL.revokeObjectURL(objectUrl)
        }
      }, [officeUrl, t])

      let body
      if (status === 'loading') {
        body = h('div', { className: 'dsh-files-status-panel', role: 'status' }, t('panel.officeLoading'))
      } else if (status === 'error') {
        body = h('div', { className: 'dsh-files-status-panel', role: 'alert' }, [
          h('span', { key: 'text' }, error || t('error.officeFailed')),
          h('button', {
            key: 'retry',
            type: 'button',
            onClick: () => setNonce(value => value + 1),
          }, t('retry')),
        ])
      } else {
        body = h('div', { key: 'frame-body', className: 'dsh-files-pdf-body' }, h('iframe', {
          key: 'frame',
          className: 'dsh-files-pdf-frame',
          src: pdfUrl,
          title: path,
          scrolling: 'yes',
        }))
      }

      return h('div', { className: 'dsh-files-pdf' }, [
        h('div', { key: 'toolbar', className: 'dsh-files-toolbar' }, [
          h('span', { key: 'name', className: 'dsh-files-status', title: path }, path),
          h('span', { key: 'spacer', className: 'dsh-files-spacer' }),
          status === 'ready'
            ? h('a', {
              key: 'open',
              className: 'dsh-files-btn-ghost',
              href: pdfUrl,
              target: '_blank',
              rel: 'noreferrer',
              title: t('panel.openInTab'),
              'aria-label': t('panel.openInTab'),
            }, t('panel.openInTabShort'))
            : null,
        ]),
        body,
      ])
    }

    function ImageViewer({ path, rootPath, reloadToken = 0, t }) {
      const [nonce, setNonce] = useState(0)
      const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })
      const [fitScale, setFitScale] = useState(1)
      const [zoom, setZoom] = useState(1)
      const frameRef = useRef(null)
      const reloadTokenRef = useRef(reloadToken)
      useEffect(() => {
        if (reloadToken === reloadTokenRef.current) return
        reloadTokenRef.current = reloadToken
        setNonce(value => value + 1)
      }, [reloadToken])
      useEffect(() => {
        setNaturalSize({ width: 0, height: 0 })
        setFitScale(1)
        setZoom(1)
      }, [path])
      const absolutePath = joinWorkspacePath(rootPath, path)
      const url = useMemo(() => {
        try {
          return new URL(`api/file?path=${encodeURIComponent(absolutePath)}&v=${nonce}`, document.baseURI).href
        } catch {
          return `api/file?path=${encodeURIComponent(absolutePath)}&v=${nonce}`
        }
      }, [absolutePath, nonce])
      const updateFitScale = useCallback(() => {
        const frame = frameRef.current
        if (!frame || naturalSize.width <= 0 || naturalSize.height <= 0) return
        const style = window.getComputedStyle(frame)
        const horizontalPadding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
        const verticalPadding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
        const availableWidth = Math.max(1, frame.clientWidth - horizontalPadding)
        const availableHeight = Math.max(1, frame.clientHeight - verticalPadding)
        const next = Math.min(1, availableWidth / naturalSize.width, availableHeight / naturalSize.height)
        setFitScale(Number.isFinite(next) && next > 0 ? next : 1)
      }, [naturalSize.width, naturalSize.height])
      useEffect(() => {
        updateFitScale()
        const frame = frameRef.current
        if (!frame) return undefined
        if (typeof ResizeObserver !== 'undefined') {
          const observer = new ResizeObserver(updateFitScale)
          observer.observe(frame)
          return () => observer.disconnect()
        }
        if (typeof window === 'undefined') return undefined
        window.addEventListener('resize', updateFitScale)
        return () => window.removeEventListener('resize', updateFitScale)
      }, [updateFitScale])
      const clampZoom = value => Math.min(128, Math.max(0.1, value))
      const zoomBy = factor => setZoom(previous => clampZoom(previous * factor))
      const imageStyle = naturalSize.width > 0 && naturalSize.height > 0
        ? {
          width: `${naturalSize.width * fitScale * zoom}px`,
          height: `${naturalSize.height * fitScale * zoom}px`,
          maxWidth: 'none',
          maxHeight: 'none',
        }
        : undefined
      const onWheel = (event) => {
        if (!event.ctrlKey && !event.metaKey) return
        event.preventDefault()
        zoomBy(event.deltaY < 0 ? 1.12 : 1 / 1.12)
      }
      return h('div', { className: 'dsh-files-image-viewer' }, [
        h('div', { key: 'toolbar', className: 'dsh-files-toolbar' }, [
          h('span', { key: 'name', className: 'dsh-files-status', title: path }, path),
          h('div', { key: 'zoom', className: 'dsh-files-image-zoom' }, [
            h(TooltipButton, {
              key: 'out',
              type: 'button',
              className: 'dsh-files-image-zoom-btn',
              title: t('panel.zoomOut'),
              'aria-label': t('panel.zoomOut'),
              onClick: () => zoomBy(1 / 1.25),
            }, '−'),
            h('span', { key: 'value', className: 'dsh-files-image-zoom-value' }, `${Math.max(1, Math.round(fitScale * zoom * 100))}%`),
            h(TooltipButton, {
              key: 'in',
              type: 'button',
              className: 'dsh-files-image-zoom-btn',
              title: t('panel.zoomIn'),
              'aria-label': t('panel.zoomIn'),
              onClick: () => zoomBy(1.25),
            }, '+'),
            h(TooltipButton, {
              key: 'fit',
              type: 'button',
              className: 'dsh-files-image-zoom-btn',
              title: t('panel.zoomFit'),
              'aria-label': t('panel.zoomFit'),
              onClick: () => setZoom(1),
            }, t('panel.zoomFitShort')),
            h(TooltipButton, {
              key: 'actual',
              type: 'button',
              className: 'dsh-files-image-zoom-btn',
              title: t('panel.zoomActual'),
              'aria-label': t('panel.zoomActual'),
              onClick: () => setZoom(clampZoom(1 / (fitScale || 1))),
            }, '1:1'),
          ]),
          h('span', { key: 'spacer', className: 'dsh-files-spacer' }),
          h('a', {
            key: 'open',
            className: 'dsh-files-btn-ghost',
            href: url,
            target: '_blank',
            rel: 'noreferrer',
            title: t('panel.openInTab'),
            'aria-label': t('panel.openInTab'),
          }, t('panel.openInTabShort')),
        ]),
        h('div', {
          key: 'frame',
          className: 'dsh-files-image-frame',
          ref: frameRef,
          onWheel,
        }, h('div', { key: 'stage', className: 'dsh-files-image-stage' },
          h('img', {
            key: 'image',
            className: 'dsh-files-image',
            src: url,
            alt: baseNameOf(path),
            style: imageStyle,
            draggable: false,
            onLoad: (event) => {
              const image = event.currentTarget
              const width = image.naturalWidth || image.width
              const height = image.naturalHeight || image.height
              if (width > 0 && height > 0) {
                setNaturalSize({ width, height })
                setZoom(1)
              }
            },
          }))),
      ])
    }

    function createEditor(t) {
      return function FileEditor(props) {
        const {
          sessionId = '',
          workspaceId = '',
          path = '',
          wrap = true,
          scrollportRef,
          renderer,
          standalone = false,
          includeStyles = true,
          mobile = false,
          onDirtyChange,
          onQuickOpen,
          onProjectSearch,
          onOutlineChange,
          revealLine,
          revealToken,
          headingTarget,
          externalToken = 0,
          active = true,
          reloadToken = 0,
          deleted = false,
          onDeletedChange,
          onAskSelection,
        } = props
        const isMarkdown = /\.(md|markdown)$/i.test(path)
        const { askConfirm, pending: confirmPending, dialog: confirmDialog } = useConfirmDialog(t)

        const rendererRef = useRef(renderer)
        rendererRef.current = renderer
        const loaderRef = useRef(null)
        const forceReloadRef = useRef(false)
        const editorFocusRef = useRef(null)
        const pendingFindRef = useRef(null)
        const mobileToolsRef = useRef(null)
        const markdownPreviewRef = useRef(null)
        const wysiwygSyncedRef = useRef('')
        const draftTimerRef = useRef(null)
        const onDirtyChangeRef = useRef(onDirtyChange)
        onDirtyChangeRef.current = onDirtyChange
        const onOutlineChangeRef = useRef(onOutlineChange)
        onOutlineChangeRef.current = onOutlineChange
        const onDeletedChangeRef = useRef(onDeletedChange)
        onDeletedChangeRef.current = onDeletedChange

        const [status, setStatus] = useState('loading')
        const [error, setError] = useState(null)
        const [localDeleted, setLocalDeleted] = useState(false)
        const isDeleted = deleted || localDeleted
        const isDeletedRef = useRef(isDeleted)
        isDeletedRef.current = isDeleted
        const [text, setText] = useState('')
        const [saved, setSaved] = useState('')
        const [version, setVersion] = useState(null)
        const [encoding, setEncoding] = useState('utf8')
        const [lineEnding, setLineEnding] = useState('\n')
        const [savedEncoding, setSavedEncoding] = useState('utf8')
        const [savedLineEnding, setSavedLineEnding] = useState('\n')
        const [absolutePath, setAbsolutePath] = useState('')
        const [mode, setMode] = useState(() => {
          const stored = loadStoredFileMode(workspaceId, sessionId, path)
          return stored !== '' ? stored : (isMarkdown ? 'preview' : 'edit')
        })
        const [wysiwygHtml, setWysiwygHtml] = useState('')
        const [saving, setSaving] = useState(false)
        const [saveError, setSaveError] = useState('')
        const [stale, setStale] = useState(null)
        const [writable, setWritable] = useState(true)
        const [writeReason, setWriteReason] = useState('')
        const [draftRecovered, setDraftRecovered] = useState(false)
        const [userEdited, setUserEdited] = useState(false)
        const [mobileToolsOpen, setMobileToolsOpen] = useState(false)
        const [editorScrollElement, setEditorScrollElement] = useState(null)
        const [previewScrollElement, setPreviewScrollElement] = useState(null)
        const [selectionMenu, setSelectionMenu] = useState(null)
        const [selectionNotice, setSelectionNotice] = useState('')
        const selectionNoticeTimerRef = useRef(null)
        const versionRef = useRef(version)
        versionRef.current = version
        const savingRef = useRef(saving)
        savingRef.current = saving
        const staleRef = useRef(stale)
        staleRef.current = stale
        const saveRef = useRef(null)
        const reloadTokenRef = useRef(reloadToken)

        const bindScroll = useCallback((element) => {
          setPreviewScrollElement(element)
          if (typeof scrollportRef === 'function') scrollportRef(element)
        }, [scrollportRef])

        const scrollKey = fileScrollStorageKey(workspaceId, sessionId, path)
        const scrollStateRef = useRef(null)
        if (scrollStateRef.current === null) {
          scrollStateRef.current = loadStoredFileScroll(workspaceId, sessionId, path)
        }
        const scrollSaveTimerRef = useRef(null)
        const persistFileScroll = useCallback(() => {
          if (scrollKey === '' || scrollStateRef.current === null) return
          saveStoredFileScroll(scrollKey, scrollStateRef.current)
        }, [scrollKey])
        const scheduleFileScrollSave = useCallback(() => {
          if (scrollKey === '' || scrollSaveTimerRef.current) return
          scrollSaveTimerRef.current = setTimeout(() => {
            scrollSaveTimerRef.current = null
            persistFileScroll()
          }, 150)
        }, [scrollKey, persistFileScroll])
        useEffect(() => () => {
          if (scrollSaveTimerRef.current) {
            clearTimeout(scrollSaveTimerRef.current)
            scrollSaveTimerRef.current = null
          }
          persistFileScroll()
        }, [persistFileScroll])
        useEffect(() => {
          saveStoredFileMode(workspaceId, sessionId, path, mode)
        }, [workspaceId, sessionId, path, mode])
        useEffect(() => () => {
          if (selectionNoticeTimerRef.current) {
            clearTimeout(selectionNoticeTimerRef.current)
            selectionNoticeTimerRef.current = null
          }
        }, [])
        useEffect(() => {
          if (selectionMenu === null) return undefined
          const onKeyDown = (event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              setSelectionMenu(null)
            }
          }
          window.addEventListener('keydown', onKeyDown)
          return () => window.removeEventListener('keydown', onKeyDown)
        }, [selectionMenu])
        useEffect(() => {
          setSelectionMenu(null)
        }, [path, mode])
        useEffect(() => {
          const element = previewScrollElement
          if (!element || (mode !== 'preview' && mode !== 'wysiwyg') || status !== 'ready' || scrollKey === '') return undefined
          const stored = scrollStateRef.current
          if (stored && stored.preview > 0) element.scrollTop = stored.preview
          const onScroll = (event) => {
            if (!scrollStateRef.current) return
            scrollStateRef.current.preview = Math.max(0, Math.round(event.currentTarget.scrollTop))
            scheduleFileScrollSave()
          }
          element.addEventListener('scroll', onScroll, { passive: true })
          return () => element.removeEventListener('scroll', onScroll)
        }, [previewScrollElement, mode, status, scrollKey, scheduleFileScrollSave])
        useEffect(() => {
          const element = editorScrollElement
          if (!element || mode !== 'edit' || status !== 'ready' || scrollKey === '') return undefined
          const stored = scrollStateRef.current
          if (stored && stored.editor > 0) element.scrollTop = stored.editor
          const onScroll = (event) => {
            if (!scrollStateRef.current) return
            scrollStateRef.current.editor = Math.max(0, Math.round(event.currentTarget.scrollTop))
            scheduleFileScrollSave()
          }
          element.addEventListener('scroll', onScroll, { passive: true })
          return () => element.removeEventListener('scroll', onScroll)
        }, [editorScrollElement, mode, status, scrollKey, scheduleFileScrollSave])

        const dirty = text !== saved || encoding !== savedEncoding || lineEnding !== savedLineEnding
        const dirtyRef = useRef(dirty)
        dirtyRef.current = dirty
        const textRef = useRef(text)
        textRef.current = text
        const outline = useMemo(
          () => (isMarkdown ? extractMarkdownOutline(text) : []),
          [isMarkdown, text],
        )
        useEffect(() => {
          if (typeof onOutlineChangeRef.current === 'function') onOutlineChangeRef.current(outline)
        }, [outline])
        useEffect(() => {
          if (!headingTarget || headingTarget.path !== path || (mode !== 'preview' && mode !== 'wysiwyg') || !isMarkdown) return
          const container = previewScrollElement
          if (!container) return
          const target = container.querySelector(`[data-md-heading-line="${headingTarget.line}"]`)
          if (!target) return
          const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top
          container.scrollTop += top - 8
        }, [headingTarget, mode, isMarkdown, path, previewScrollElement])
        const savedRef = useRef(saved)
        savedRef.current = saved
        const writableRef = useRef(writable)
        writableRef.current = writable
        const scopeFields = workspaceId !== '' ? { workspaceId } : { sessionId }
        const draftKey = draftStorageKey(workspaceId, sessionId, path)
        const draftStateRef = useRef(null)
        draftStateRef.current = { key: draftKey, status, dirty, text, version, encoding, lineEnding }
        const persistDraft = useCallback((state) => {
          if (state === null || state.key === '') return
          try {
            if (state.status !== 'ready') return
            if (!state.dirty) {
              window.localStorage.removeItem(state.key)
              return
            }
            window.localStorage.setItem(state.key, JSON.stringify({
              text: state.text,
              version: state.version,
              encoding: state.encoding,
              lineEnding: state.lineEnding,
              savedAt: Date.now(),
            }))
          } catch {
            // Storage may be unavailable or full; keep editing in memory.
          }
        }, [])

        const loadFromDisk = useCallback(async (replaceDirty, encodingOverride) => {
          if ((workspaceId === '' && sessionId === '') || path === '') {
            setStatus('error')
            setError({ code: 'bad-address', message: t('error.badAddress') })
            if (rendererRef.current && typeof rendererRef.current.failed === 'function') rendererRef.current.failed()
            return
          }
          if (loaderRef.current) loaderRef.current.abort()
          const controller = new AbortController()
          loaderRef.current = controller
          setStatus('loading')
          setError(null)
          try {
            const readBody = { ...scopeFields, path }
            if (typeof encodingOverride === 'string' && encodingOverride !== '') {
              readBody.encoding = encodingOverride
            }
            const data = await postJson(READ_ENDPOINT, readBody, controller.signal)
            if (controller.signal.aborted) return
            setLocalDeleted(false)
            if (isDeletedRef.current && typeof onDeletedChangeRef.current === 'function') {
              onDeletedChangeRef.current(false)
            }
            setWritable(data.writable !== false)
            setWriteReason(typeof data.reason === 'string' ? data.reason : '')
            const responseEncoding = typeof data.encoding === 'string' && data.encoding !== '' ? data.encoding : 'utf8'
            const responseLineEnding = data.lineEnding === '\r\n' || data.lineEnding === '\r' ? data.lineEnding : '\n'
            if (!replaceDirty && versionRef.current !== null && data.version === versionRef.current) {
              setStatus('ready')
              if (rendererRef.current && typeof rendererRef.current.loaded === 'function') {
                rendererRef.current.loaded(data.version)
              }
              return
            }
            if (!replaceDirty && dirtyRef.current) {
              setStale({ version: data.version, reason: 'external' })
              setStatus('ready')
              if (rendererRef.current && typeof rendererRef.current.loaded === 'function') {
                rendererRef.current.loaded(data.version)
              }
              return
            }
            if (replaceDirty) {
              try {
                if (draftKey !== '') window.localStorage.removeItem(draftKey)
              } catch {
                // Storage may be unavailable.
              }
              setDraftRecovered(false)
            } else {
              let draft = null
              try {
                if (draftKey !== '') {
                  const raw = window.localStorage.getItem(draftKey)
                  if (raw) {
                    const parsed = JSON.parse(raw)
                    if (parsed && typeof parsed.text === 'string') draft = parsed
                  }
                }
              } catch {
                draft = null
              }
              const draftEncoding = draft !== null && typeof draft.encoding === 'string' && draft.encoding !== ''
                ? draft.encoding
                : responseEncoding
              const draftLineEnding = draft !== null && (draft.lineEnding === '\r\n' || draft.lineEnding === '\r')
                ? draft.lineEnding
                : responseLineEnding
              if (
                draft !== null
                && (
                  draft.text !== data.content
                  || draftEncoding !== responseEncoding
                  || draftLineEnding !== responseLineEnding
                )
              ) {
                const diskChanged = typeof draft.version === 'string' && draft.version !== data.version
                setText(draft.text)
                setSaved(data.content)
                setVersion(diskChanged ? draft.version : data.version)
                setEncoding(draftEncoding)
                setLineEnding(draftLineEnding)
                setSavedEncoding(responseEncoding)
                setSavedLineEnding(responseLineEnding)
                setAbsolutePath(data.absolutePath || '')
                setStale(diskChanged ? { version: data.version, reason: 'external' } : null)
                setSaveError('')
                setDraftRecovered(true)
                setUserEdited(false)
                setStatus('ready')
                if (rendererRef.current && typeof rendererRef.current.loaded === 'function') {
                  rendererRef.current.loaded(data.version)
                }
                return
              }
              if (draft !== null) {
                try {
                  if (draftKey !== '') window.localStorage.removeItem(draftKey)
                } catch {
                  // Storage may be unavailable.
                }
              }
            }
            setText(data.content)
            setSaved(data.content)
            setVersion(data.version)
            setEncoding(responseEncoding)
            setLineEnding(responseLineEnding)
            setSavedEncoding(responseEncoding)
            setSavedLineEnding(responseLineEnding)
            setAbsolutePath(data.absolutePath || '')
            setStale(null)
            setSaveError('')
            setDraftRecovered(false)
            setUserEdited(false)
            setStatus('ready')
            if (rendererRef.current && typeof rendererRef.current.loaded === 'function') {
              rendererRef.current.loaded(data.version)
            }
          } catch (caught) {
            if (caught && caught.name === 'AbortError') return
            if (controller.signal.aborted) return
            if (isMissingFileError(caught)) {
              setLocalDeleted(true)
              if (typeof onDeletedChangeRef.current === 'function') onDeletedChangeRef.current(true)
              setStale(null)
              setSaveError('')
              if (versionRef.current !== null) {
                setStatus('ready')
                setError(null)
                if (rendererRef.current && typeof rendererRef.current.loaded === 'function') {
                  rendererRef.current.loaded(versionRef.current)
                }
                return
              }
            }
            setStatus('error')
            setError({ code: caught && caught.code, message: errorMessage(t, caught) })
            if (rendererRef.current && typeof rendererRef.current.failed === 'function') {
              rendererRef.current.failed()
            }
          }
        }, [sessionId, workspaceId, path, t, draftKey])

        const revision = renderer && renderer.kind === 'renderer' ? renderer.revision : undefined
        const previousPathRef = useRef(path)

        useEffect(() => {
          if (previousPathRef.current === path) return
          previousPathRef.current = path
          dirtyRef.current = false
          textRef.current = ''
          savedRef.current = ''
          setMode(/\.(md|markdown)$/i.test(path) ? 'preview' : 'edit')
          setText('')
          setSaved('')
          setVersion(null)
          setEncoding('utf8')
          setLineEnding('\n')
          setSavedEncoding('utf8')
          setSavedLineEnding('\n')
          setAbsolutePath('')
          setLocalDeleted(false)
          setStale(null)
          setSaveError('')
          setDraftRecovered(false)
          setUserEdited(false)
          setWritable(true)
          setWriteReason('')
          setError(null)
          setStatus('loading')
        }, [path])

        useEffect(() => {
          if (!deleted) setLocalDeleted(false)
        }, [deleted])

        useEffect(() => {
          if (revision === undefined) return
          const force = forceReloadRef.current
          forceReloadRef.current = false
          loadFromDisk(force)
        }, [revision, loadFromDisk])

        useEffect(() => {
          if (renderer !== undefined) return
          loadFromDisk(true)
        }, [renderer, loadFromDisk])

        const externalTokenRef = useRef(externalToken)
        useEffect(() => {
          if (externalToken === externalTokenRef.current) return
          externalTokenRef.current = externalToken
          if (savingRef.current) return
          loadFromDisk(false)
        }, [externalToken, loadFromDisk])

        useEffect(() => {
          if (!active || status !== 'ready' || version === null || dirty || saving || stale !== null) {
            return undefined
          }
          let cancelled = false
          const check = async () => {
            if (cancelled || dirtyRef.current || savingRef.current || staleRef.current !== null) return
            try {
              const data = await postJson(STAT_ENDPOINT, { ...scopeFields, path })
              if (cancelled || dirtyRef.current || savingRef.current || staleRef.current !== null) return
              if (typeof data.version === 'string' && data.version !== versionRef.current) {
                await loadFromDisk(false)
              }
            } catch (caught) {
              if (!cancelled && caught && caught.status === 404) {
                await loadFromDisk(false)
              }
            }
          }
          void check()
          const timer = setInterval(() => {
            void check()
          }, 2000)
          return () => {
            cancelled = true
            clearInterval(timer)
          }
        }, [active, status, version, dirty, saving, stale, path, workspaceId, sessionId, loadFromDisk])

        useEffect(() => {
          if (draftKey === '') return undefined
          if (draftTimerRef.current) clearTimeout(draftTimerRef.current)
          draftTimerRef.current = setTimeout(() => {
            draftTimerRef.current = null
            persistDraft(draftStateRef.current)
          }, 500)
          return () => {
            if (draftTimerRef.current) {
              clearTimeout(draftTimerRef.current)
              draftTimerRef.current = null
            }
          }
        }, [draftKey, status, dirty, text, version, encoding, lineEnding, persistDraft])

        useEffect(() => () => {
          if (loaderRef.current) loaderRef.current.abort()
        }, [])

        useEffect(() => {
          if (typeof onDirtyChangeRef.current === 'function') onDirtyChangeRef.current(dirty)
        }, [dirty])

        useEffect(() => {
          if (!dirty) return undefined
          const onBeforeUnload = (event) => {
            event.preventDefault()
            event.returnValue = ''
          }
          window.addEventListener('beforeunload', onBeforeUnload)
          return () => window.removeEventListener('beforeunload', onBeforeUnload)
        }, [dirty])

        useEffect(() => {
          if (!mobileToolsOpen) return undefined
          const onPointerDown = (event) => {
            if (mobileToolsRef.current && mobileToolsRef.current.contains(event.target)) return
            setMobileToolsOpen(false)
          }
          document.addEventListener('pointerdown', onPointerDown, true)
          return () => document.removeEventListener('pointerdown', onPointerDown, true)
        }, [mobileToolsOpen])

        const reloadFromDisk = useCallback(async () => {
          if (dirtyRef.current && !(await askConfirm(t('confirmDiscard'), {
            title: t('unsavedChangesTitle'),
            confirmLabel: t('discardChangesShort'),
            confirmTitle: t('discardChanges'),
          }))) return
          if (rendererRef.current && typeof rendererRef.current.reload === 'function') {
            forceReloadRef.current = true
            rendererRef.current.reload()
          } else {
            loadFromDisk(true)
          }
        }, [askConfirm, loadFromDisk, t])

        const reopenWithEncoding = useCallback(async (nextEncoding) => {
          if (dirtyRef.current && !(await askConfirm(t('confirmDiscard'), {
            title: t('unsavedChangesTitle'),
            confirmLabel: t('discardChangesShort'),
            confirmTitle: t('discardChanges'),
          }))) return
          loadFromDisk(true, nextEncoding)
        }, [askConfirm, loadFromDisk, t])

        useEffect(() => {
          if (reloadToken === reloadTokenRef.current) return
          reloadTokenRef.current = reloadToken
          void reloadFromDisk()
        }, [reloadToken, reloadFromDisk])

        const retry = useCallback(() => {
          if (rendererRef.current && typeof rendererRef.current.reload === 'function') {
            rendererRef.current.reload()
          } else {
            loadFromDisk(false)
          }
        }, [loadFromDisk])

        const save = useCallback(async (versionOverride) => {
          if ((workspaceId === '' && sessionId === '') || path === '' || saving || !writableRef.current) return
          const snapshot = textRef.current
          const expected = versionOverride !== undefined ? versionOverride : version
          if (expected === null || expected === undefined) {
            setSaveError(t('error.stale'))
            return
          }
          if (
            versionOverride === undefined
            && snapshot === savedRef.current
            && encoding === savedEncoding
            && lineEnding === savedLineEnding
          ) return
          setSaving(true)
          setSaveError('')
          try {
            const data = await postJson(WRITE_ENDPOINT, {
              ...scopeFields,
              path,
              content: snapshot,
              expectedVersion: expected,
              encoding,
              lineEnding,
            })
            setVersion(data.version)
            setSaved(snapshot)
            setSavedEncoding(encoding)
            setSavedLineEnding(lineEnding)
            setStale(null)
            setDraftRecovered(false)
            setLocalDeleted(false)
            if (isDeletedRef.current && typeof onDeletedChangeRef.current === 'function') {
              onDeletedChangeRef.current(false)
            }
            draftStateRef.current = { ...draftStateRef.current, dirty: false }
            clearStoredDraft(workspaceId, sessionId, path)
            if (rendererRef.current && typeof rendererRef.current.loaded === 'function') {
              rendererRef.current.loaded(data.version)
            }
          } catch (caught) {
            if (caught && caught.status === 409 && caught.code === 'stale') {
              const nextVersion = caught.details && typeof caught.details.version === 'string'
                ? caught.details.version
                : null
              setStale({ version: nextVersion, reason: 'conflict' })
              setSaveError('')
            } else {
              setSaveError(errorMessage(t, caught))
            }
          } finally {
            setSaving(false)
          }
        }, [sessionId, workspaceId, path, saving, version, encoding, lineEnding, savedEncoding, savedLineEnding, t])
        saveRef.current = save

        const changeText = useCallback((value) => {
          setText(value)
          setSaveError('')
          setUserEdited(true)
        }, [])

        const handleWysiwygInput = useCallback(() => {
          const element = markdownPreviewRef.current
          if (!element) return
          const next = markdownFromWysiwyg(element)
          wysiwygSyncedRef.current = next
          changeText(next)
        }, [changeText])

        useEffect(() => {
          if (!isMarkdown || mode !== 'wysiwyg') {
            wysiwygSyncedRef.current = ''
            return
          }
          if (wysiwygSyncedRef.current === text) return
          try {
            const html = renderToStaticMarkup(h(React.Fragment, null, renderMarkdown(text, { documentPath: absolutePath })))
            wysiwygSyncedRef.current = text
            setWysiwygHtml(html)
          } catch {
            setWysiwygHtml('')
          }
        }, [isMarkdown, mode, text, absolutePath])

        useEffect(() => {
          if (
            !dirty
            || !writable
            || status !== 'ready'
            || version === null
            || stale !== null
            || isDeleted
            || !userEdited
          ) return undefined
          const timer = setInterval(() => {
            if (!dirtyRef.current || savingRef.current || !writableRef.current || staleRef.current !== null || isDeletedRef.current) return
            void saveRef.current?.()
          }, 1000)
          return () => clearInterval(timer)
        }, [dirty, writable, status, version, stale, userEdited, isDeleted])

        useEffect(() => {
          if (mode !== 'edit' || pendingFindRef.current === null) return undefined
          const replace = pendingFindRef.current
          pendingFindRef.current = null
          const frame = requestAnimationFrame(() => {
            editorFocusRef.current?.openSearch?.(replace)
          })
          return () => cancelAnimationFrame(frame)
        }, [mode])

        const openFindBar = useCallback((replace = false) => {
          if (mode === 'edit') {
            editorFocusRef.current?.openSearch?.(replace)
            return
          }
          pendingFindRef.current = replace
          setMode('edit')
        }, [mode])

        const onRootKeyDown = useCallback((event) => {
          if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 's') {
            event.preventDefault()
            event.stopPropagation()
            if (!confirmPending) save()
            return
          }
          if (
            !event.defaultPrevented
            && (event.metaKey || event.ctrlKey)
            && !event.altKey
            && !event.shiftKey
          ) {
            const key = event.key.toLowerCase()
            if (key === 'f' || key === 'r') {
              event.preventDefault()
              event.stopPropagation()
              openFindBar(key === 'r')
            }
          }
        }, [save, confirmPending, openFindBar])

        const onTextareaKeyDown = useCallback((event) => {
          if (
            event.key === 'Tab'
            && !event.shiftKey
            && !event.metaKey
            && !event.ctrlKey
            && !event.altKey
          ) {
            event.preventDefault()
            const element = event.currentTarget
            const start = element.selectionStart
            const end = element.selectionEnd
            setText(text.slice(0, start) + '  ' + text.slice(end))
            setSaveError('')
            requestAnimationFrame(() => {
              if (element.isConnected) {
                element.selectionStart = element.selectionEnd = start + 2
              }
            })
          }
        }, [text])

        const markdown = useMemo(
          () => (isMarkdown && mode === 'preview' ? renderMarkdown(text, { documentPath: absolutePath }) : null),
          [isMarkdown, mode, text, absolutePath],
        )

        const encodingOptions = ENCODING_CHOICES.some(choice => choice.value === encoding)
          ? ENCODING_CHOICES
          : [...ENCODING_CHOICES, { value: encoding, label: encodingDisplayName(encoding) }]

        const encodingSelect = h('select', {
          key: 'encoding-select',
          className: 'dsh-files-format-select',
          value: encoding,
          title: typeof Tooltip === 'function' ? undefined : `${t('panel.encoding')}: ${encodingDisplayName(encoding)}`,
          'aria-label': t('panel.encoding'),
          onChange: event => setEncoding(event.target.value),
        }, encodingOptions.map(choice => h('option', {
          key: choice.value,
          value: choice.value,
        }, choice.label)))
        const desktopEncodingSelect = mobile
          ? encodingSelect
          : withTooltip(
            `${t('panel.encoding')}: ${encodingDisplayName(encoding)}`,
            h('span', {
              key: 'encoding-icon',
              className: 'dsh-files-icon-select-wrap',
              title: typeof Tooltip === 'function' ? undefined : `${t('panel.encoding')}: ${encodingDisplayName(encoding)}`,
            }, [
              h('span', { key: 'icon', className: 'dsh-files-icon-select-icon' }, h(IconEncoding, { size: 15 })),
              encodingSelect,
            ]),
          )
        const lineEndingSelect = h('select', {
          key: 'line-ending-select',
          className: 'dsh-files-format-select',
          value: lineEnding,
          title: `${t('panel.lineEnding')}: ${lineEndingDisplayName(lineEnding)}`,
          'aria-label': t('panel.lineEnding'),
          onChange: event => setLineEnding(event.target.value),
        }, [
          h('option', { key: 'lf', value: '\n' }, 'LF'),
          h('option', { key: 'crlf', value: '\r\n' }, 'CRLF'),
          h('option', { key: 'cr', value: '\r' }, 'CR'),
        ])
        const reopenEncodingButton = h(TooltipButton, {
          key: 'reopen-encoding',
          type: 'button',
          className: mobile ? 'dsh-files-btn-ghost' : 'dsh-files-icon-btn',
          title: t('panel.reopenWithEncoding'),
          'aria-label': t('panel.reopenWithEncoding'),
          onClick: () => reopenWithEncoding(encoding),
        }, mobile ? t('panel.reopenEncodingShort') : h(IconDecode, { size: 15 }))
        const browserFileUrl = useMemo(() => {
          if (absolutePath === '') return ''
          try {
            const params = new URLSearchParams({ path: absolutePath })
            if (version !== null) params.set('v', String(version))
            return new URL(`api/file?${params.toString()}`, document.baseURI).href
          } catch {
            return `api/file?path=${encodeURIComponent(absolutePath)}`
          }
        }, [absolutePath, version])
        const openInBrowserLink = browserFileUrl !== ''
          ? h(TooltipLink, {
            key: 'open-in-browser',
            className: mobile ? 'dsh-files-btn-ghost' : 'dsh-files-icon-btn',
            href: browserFileUrl,
            target: '_blank',
            rel: 'noreferrer',
            title: t('panel.openInBrowser'),
            'aria-label': t('panel.openInBrowser'),
            onClick: (event) => {
              if (!isMarkdown || (mode !== 'preview' && mode !== 'wysiwyg') || markdownPreviewRef.current === null) return
              event.preventDefault()
              if (!openHtmlInBrowser(standaloneMarkdownHtml(markdownPreviewRef.current, path))) {
                window.open(browserFileUrl, '_blank', 'noopener,noreferrer')
              }
            },
          }, mobile ? t('panel.openInBrowserShort') : h(IconOpenExternal, { size: 15 }))
          : null
        const characterStats = useMemo(() => {
          let cjk = 0
          let latin = 0
          for (const char of text) {
            const code = char.codePointAt(0)
            if (code < 0x80) {
              if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) latin += 1
            } else if (
              (code >= 0x3400 && code <= 0x4DBF)
              || (code >= 0x4E00 && code <= 0x9FFF)
              || (code >= 0xF900 && code <= 0xFAFF)
              || (code >= 0x20000 && code <= 0x2FA1F)
            ) {
              cjk += 1
            }
          }
          return { cjk, latin }
        }, [text])
        const characterSummary = `${t('panel.charCountCjk')} ${characterStats.cjk} · ${t('panel.charCountLatin')} ${characterStats.latin}`
        const mobileToolsMenu = mobile && mobileToolsOpen
          ? h('div', { key: 'mobile-tools', className: 'dsh-files-mobile-tools', role: 'menu' }, [
            h('label', { key: 'encoding', className: 'dsh-files-mobile-tool-field' }, [
              h('span', { key: 'label', className: 'dsh-files-mobile-tool-label' }, t('panel.encoding')),
              encodingSelect,
            ]),
            h('label', { key: 'line-ending', className: 'dsh-files-mobile-tool-field' }, [
              h('span', { key: 'label', className: 'dsh-files-mobile-tool-label', title: t('panel.lineEnding') }, t('panel.lineEndingShort')),
              lineEndingSelect,
            ]),
            reopenEncodingButton,
            openInBrowserLink,
          ])
          : null
        const toolbar = h('div', { key: 'toolbar', className: 'dsh-files-toolbar' }, [
          h('div', { key: 'modes', className: 'dsh-files-group', role: 'group', 'aria-label': t('mode') }, [
            h('button', {
              key: 'preview',
              type: 'button',
              className: 'dsh-files-tab',
              'aria-pressed': mode === 'preview',
              onClick: () => {
                setMobileToolsOpen(false)
                setMode('preview')
                editorFocusRef.current?.blur?.()
              },
            }, t('preview')),
            h('button', {
              key: 'edit',
              type: 'button',
              className: 'dsh-files-tab',
              'aria-pressed': mode === 'edit',
              onClick: () => {
                setMobileToolsOpen(false)
                setMode('edit')
                editorFocusRef.current?.focus?.()
              },
            }, t('edit')),
            isMarkdown
              ? h('button', {
                key: 'wysiwyg',
                type: 'button',
                className: 'dsh-files-tab',
                'aria-pressed': mode === 'wysiwyg',
                title: t('wysiwyg'),
                'aria-label': t('wysiwyg'),
                onClick: () => {
                  setMobileToolsOpen(false)
                  setMode('wysiwyg')
                  editorFocusRef.current?.blur?.()
                },
              }, t('wysiwygShort'))
              : null,
          ]),
          h(TooltipButton, {
            key: 'find',
            type: 'button',
            className: 'dsh-files-icon-btn',
            title: `${t('panel.find')} (Ctrl/Cmd+F, Ctrl/Cmd+R)`,
            'aria-label': t('panel.find'),
            onClick: () => openFindBar(false),
          }, h(IconSearch, { size: 15 })),
          h('span', { key: 'spacer', className: 'dsh-files-spacer' }),
          h('span', {
            key: 'char-count',
            className: 'dsh-files-char-count',
            title: `${t('panel.charCountTitle')}: ${characterSummary}`,
          }, characterSummary),
          mobile
            ? h('div', {
              key: 'mobile-more',
              className: 'dsh-files-mobile-more',
              ref: mobileToolsRef,
            }, [
              h('button', {
                key: 'mobile-more-toggle',
                type: 'button',
                className: 'dsh-files-btn-ghost',
                'aria-expanded': mobileToolsOpen ? 'true' : 'false',
                'aria-label': t('panel.moreTools'),
                title: t('panel.moreTools'),
                onClick: () => setMobileToolsOpen(value => !value),
              }, t('panel.moreTools')),
              mobileToolsMenu,
            ])
            : [desktopEncodingSelect, lineEndingSelect, reopenEncodingButton, openInBrowserLink],
        ])

        const banners = []
        if (!writable) {
          banners.push(h('div', {
            key: 'readonly',
            className: 'dsh-files-banner',
            'data-tone': 'warn',
            role: 'status',
          }, readOnlyReason(t, writeReason)))
        }
        if (draftRecovered) {
          banners.push(h('div', {
            key: 'draft-recovered',
            className: 'dsh-files-banner',
            'data-tone': 'warn',
            role: 'status',
          }, [
            h('span', { key: 'text' }, t('panel.draftRecovered')),
            h('button', {
              key: 'reload',
              type: 'button',
              title: t('reloadFromDisk'),
              'aria-label': t('reloadFromDisk'),
              onClick: reloadFromDisk,
            }, t('reloadFromDiskShort')),
          ]))
        }
        if (stale !== null) {
          banners.push(h('div', {
            key: 'stale',
            className: 'dsh-files-banner',
            'data-tone': 'warn',
            role: 'status',
          }, [
            h('span', { key: 'text' }, stale.reason === 'conflict' ? t('staleConflict') : t('staleExternal')),
            h('button', {
              key: 'reload',
              type: 'button',
              title: t('reloadFromDisk'),
              'aria-label': t('reloadFromDisk'),
              onClick: reloadFromDisk,
            }, t('reloadFromDiskShort')),
            stale.version
              ? h('button', {
                key: 'overwrite',
                type: 'button',
                disabled: saving,
                title: t('overwrite'),
                'aria-label': t('overwrite'),
                onClick: () => save(stale.version),
              }, t('overwriteShort'))
              : null,
          ]))
        }
        if (isDeleted && version !== null) {
          banners.push(h('div', {
            key: 'deleted',
            className: 'dsh-files-banner',
            'data-tone': 'warn',
            role: 'status',
          }, [
            h('span', { key: 'text' }, t('panel.fileDeleted')),
            h('button', {
              key: 'reload',
              type: 'button',
              title: t('reloadFromDisk'),
              'aria-label': t('reloadFromDisk'),
              onClick: reloadFromDisk,
            }, t('reloadFromDiskShort')),
          ]))
        }
        if (saveError !== '') {
          banners.push(h('div', {
            key: 'save-error',
            className: 'dsh-files-banner',
            'data-tone': 'error',
            role: 'alert',
          }, saveError))
        }
        if (error !== null && version !== null) {
          banners.push(h('div', {
            key: 'load-error',
            className: 'dsh-files-banner',
            'data-tone': 'error',
            role: 'alert',
          }, [
            h('span', { key: 'text' }, error.message),
            error.code === 'bad-address'
              ? null
              : h('button', { key: 'retry', type: 'button', onClick: retry }, t('retry')),
          ]))
        }

        const showSelectionNotice = (message) => {
          setSelectionNotice(message)
          if (selectionNoticeTimerRef.current) clearTimeout(selectionNoticeTimerRef.current)
          selectionNoticeTimerRef.current = setTimeout(() => {
            selectionNoticeTimerRef.current = null
            setSelectionNotice('')
          }, 1800)
        }

        const openTextSelectionMenu = (event) => {
          const target = event.target
          const element = target && typeof target.closest === 'function' ? target : null
          if (element === null) return
          if (element.closest('.dsh-files-md, .dsh-files-pre, .dsh-files-cm') === null) return
          if (element.closest('input, textarea, select, button') !== null) return
          const selection = typeof window !== 'undefined' && typeof window.getSelection === 'function'
            ? window.getSelection()
            : null
          const text = selection && typeof selection.toString === 'function' ? selection.toString() : ''
          if (text.trim() === '') return
          event.preventDefault()
          event.stopPropagation()
          const width = 220
          const height = typeof onAskSelection === 'function' ? 88 : 56
          const viewWidth = typeof window !== 'undefined' ? window.innerWidth : 0
          const viewHeight = typeof window !== 'undefined' ? window.innerHeight : 0
          setSelectionMenu({
            x: Math.min(event.clientX, Math.max(8, viewWidth - width - 8)),
            y: Math.min(event.clientY, Math.max(8, viewHeight - height - 8)),
            text,
          })
        }

        const copySelection = (text) => {
          setSelectionMenu(null)
          void copyTextToClipboard(text).then((ok) => {
            showSelectionNotice(t(ok ? 'panel.selectionCopied' : 'panel.copyFailed'))
          })
        }

        const askSelection = (text) => {
          setSelectionMenu(null)
          if (typeof onAskSelection !== 'function') return
          onAskSelection({
            text,
            path,
            absolutePath: absolutePath !== '' ? absolutePath : path,
          })
        }

        const selectionMenuLayer = selectionMenu === null
          ? null
          : h('div', {
            key: 'selection-menu-layer',
            className: 'dsh-files-menu-layer',
            onMouseDown: () => setSelectionMenu(null),
            onContextMenu: (event) => {
              event.preventDefault()
              setSelectionMenu(null)
            },
          }, h('div', {
            className: 'dsh-files-menu',
            role: 'menu',
            'aria-label': t('panel.selectionMenu'),
            style: {
              left: selectionMenu.x,
              top: selectionMenu.y,
              maxHeight: `calc(100dvh - ${selectionMenu.y}px - 8px)`,
            },
            onMouseDown: event => event.stopPropagation(),
          }, [
            h('button', {
              key: 'copy-selection',
              type: 'button',
              className: 'dsh-files-menu-item',
              role: 'menuitem',
              'data-action': 'copy-selection',
              onClick: () => copySelection(selectionMenu.text),
            }, t('panel.copy')),
            typeof onAskSelection === 'function'
              ? h('button', {
                key: 'ask-selection',
                type: 'button',
                className: 'dsh-files-menu-item',
                role: 'menuitem',
                'data-action': 'ask-selection',
                onClick: () => askSelection(selectionMenu.text),
              }, t('panel.ask'))
              : null,
          ]))

        let body = null
        if (status === 'error' && version === null) {
          body = h('div', { className: 'dsh-files-status-panel', role: 'alert' }, [
            h('span', { key: 'text' }, error ? error.message : t('error.unknown')),
            error && error.code === 'bad-address'
              ? null
              : h('button', { key: 'retry', type: 'button', onClick: retry }, t('retry')),
          ])
        } else if (status === 'loading' && version === null) {
          body = h('div', { className: 'dsh-files-status-panel', role: 'status' }, t('loading'))
        } else {
          const editorPane = h('div', {
            key: 'editor-pane',
            className: 'dsh-files-pane',
          }, h(CodeEditor, {
            value: text,
            path,
            wrap,
            readOnly: !writable,
            visible: mode === 'edit',
            onChange: changeText,
            onSave: () => {
              void save()
            },
            onQuickOpen,
            onProjectSearch,
            revealLine,
            revealToken,
            revealHeadingLine: headingTarget && headingTarget.path === path ? headingTarget.line : 0,
            revealHeadingToken: headingTarget && headingTarget.path === path ? headingTarget.token : 0,
            onScrollElement: setEditorScrollElement,
            handleRef: editorFocusRef,
            t,
          }))
          const previewPane = mode === 'edit'
            ? null
            : (isMarkdown && mode === 'wysiwyg') || markdown !== null
              ? h('div', { key: 'md-pane', className: 'dsh-files-pane dsh-files-preview-pane' },
                mode === 'wysiwyg'
                  ? h('div', {
                    key: 'wysiwyg',
                    className: 'dsh-files-md dsh-files-md-editable',
                    'data-file-path': path,
                    contentEditable: writable,
                    suppressContentEditableWarning: true,
                    spellCheck: false,
                    role: 'textbox',
                    'aria-multiline': 'true',
                    tabIndex: 0,
                    dangerouslySetInnerHTML: { __html: wysiwygHtml },
                    onInput: handleWysiwygInput,
                    ref: (element) => {
                      markdownPreviewRef.current = element
                      bindScroll(element)
                    },
                  })
                  : h('div', {
                    key: 'preview',
                    className: 'dsh-files-md',
                    'data-file-path': path,
                    tabIndex: -1,
                    ref: (element) => {
                      markdownPreviewRef.current = element
                      bindScroll(element)
                    },
                  }, markdown))
              : h('div', { key: 'pre-pane', className: 'dsh-files-pane dsh-files-preview-pane' },
                h('pre', {
                  className: 'dsh-files-pre',
                  tabIndex: -1,
                  ref: bindScroll,
                }, text))
          body = h('div', { className: 'dsh-files-body' }, [
            h('div', { key: 'editor-area', className: 'dsh-files-editor-area' }, [
              editorPane,
              previewPane,
            ]),
            h(Minimap, {
              key: 'minimap',
              text,
              scrollElement: mode === 'edit' ? editorScrollElement : previewScrollElement,
              t,
            }),
          ])
        }

        return h('div', {
          className: 'dsh-files-root',
          tabIndex: -1,
          'data-dsh-files': true,
          onKeyDown: onRootKeyDown,
          onContextMenu: openTextSelectionMenu,
        }, [
          includeStyles ? h('style', { key: 'styles' }, STYLES) : null,
          toolbar,
          ...banners,
          h('div', { key: 'body', style: { display: 'flex', flex: 1, minHeight: 0 } }, body),
          confirmDialog,
          selectionMenuLayer,
          selectionNotice !== ''
            ? h('div', {
              key: 'selection-notice',
              className: 'dsh-files-selection-notice',
              role: 'status',
            }, selectionNotice)
            : null,
        ])
      }
    }

    function createBody(FileEditor, handlers = {}) {
      return function EditorBody(props) {
        const { resourceAddress, content, wrap, scrollportRef } = props
        const parsed = useMemo(() => parseSessionAddress(resourceAddress), [resourceAddress])
        return h(FileEditor, {
          sessionId: parsed ? parsed.sessionId : '',
          path: parsed ? parsed.path : '',
          wrap,
          scrollportRef,
          renderer: content,
          onAskSelection: handlers.onAskSelection,
        })
      }
    }

    function parentDirOf(relativePath) {
      const index = relativePath.lastIndexOf('/')
      return index === -1 ? '' : relativePath.slice(0, index)
    }

    function baseNameOf(relativePath) {
      const index = relativePath.lastIndexOf('/')
      return index === -1 ? relativePath : relativePath.slice(index + 1)
    }

    function isAtomicTempName(name) {
      if (typeof name !== 'string') return false
      return /^\..+\.[0-9a-f]{16}\.tmp$/i.test(name)
        || /^\..+\.\d+\.[0-9a-f-]{36}\.tmpdir$/i.test(name)
    }

    function selectSessionDirectory(state, sessionId) {
      if (!state || !sessionId) return ''
      const projected = state.projectionsBySession?.[sessionId]?.values
      if (projected && typeof projected.workingDirectory === 'string' && projected.workingDirectory !== '') {
        return projected.workingDirectory
      }
      const row = state.byId?.[sessionId]
      const values = row ? row.projectionValues : undefined
      if (values && typeof values.workingDirectory === 'string' && values.workingDirectory !== '') {
        return values.workingDirectory
      }
      return row && typeof row.cwd === 'string' ? row.cwd : ''
    }

    function SessionFilesTabTitle({ t }) {
      return h(React.Fragment, null, [
        h('span', { key: 'icon', className: 'dsh-files-session-tab-title-icon' }, h(IconEditor, { size: 15 })),
        h('span', {
          key: 'title',
          title: t('panel.sessionTabDescription'),
          'aria-label': t('panel.sessionTabFullTitle'),
        }, t('panel.sessionTabTitle')),
      ])
    }

    const GUIDE_ENTRY_STYLES = `
.dsh-files-guide-entry { box-sizing: border-box; width: 380px; max-width: 100%; min-height: 56px; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; background: var(--dsw-alias-bg-layer-1); border: .5px solid var(--dsw-alias-border-l3); border-radius: var(--dsl-guide-entry-radius, 10px); cursor: pointer; align-items: center; gap: 14px; padding: 14px 20px; display: flex; }
@media (hover:hover) { .dsh-files-guide-entry:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dsh-files-guide-entry:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dsh-files-guide-entry-icon { width: 26px; height: 26px; color: var(--dsw-alias-label-secondary); flex: none; justify-content: center; align-items: center; display: flex; }
.dsh-files-guide-entry-text { flex: 1; min-width: 0; font-size: 13px; line-height: 20px; }
`

    function SessionFilesGuideEntry({ title, useTabInfo, t }) {
      const { tab } = useTabInfo()
      return h(React.Fragment, null, [
        h('style', { key: 'styles' }, GUIDE_ENTRY_STYLES),
        h('button', {
          key: 'button',
          type: 'button',
          className: 'dsh-files-guide-entry',
          title: t('panel.sessionTabFullTitle'),
          'aria-label': t('panel.sessionTabFullTitle'),
          onClick: () => {
            if (tab && tab.actions && typeof tab.actions.openTab === 'function') {
              tab.actions.openTab(PLUGIN_ID, { replaceTab: true })
            }
          },
        }, [
          h('span', { key: 'icon', className: 'dsh-files-guide-entry-icon' }, h(IconEditor, { size: 26 })),
          h('span', { key: 'text', className: 'dsh-files-guide-entry-text' }, title || t('panel.sessionTabTitle')),
        ]),
      ])
    }

    function encodingDisplayName(encoding) {
      switch (encoding) {
        case 'utf8': return 'UTF-8'
        case 'utf8bom': return 'UTF-8 BOM'
        case 'utf16le': return 'UTF-16 LE'
        case 'utf16be': return 'UTF-16 BE'
        default: return encoding
      }
    }

    function lineEndingDisplayName(lineEnding) {
      if (lineEnding === '\r\n') return 'CRLF'
      if (lineEnding === '\r') return 'CR'
      return 'LF'
    }

    function chatTextFromContent(blocks) {
      if (!Array.isArray(blocks)) return ''
      return blocks
        .filter(block => block && block.type === 'text' && typeof block.text === 'string')
        .map(block => block.text)
        .join('\n')
    }

    function chatTextFromAssistant(blocks) {
      if (!Array.isArray(blocks)) return ''
      return blocks
        .filter(block => block && block.kind === 'text' && typeof block.text === 'string')
        .map(block => block.text)
        .join('\n')
    }

    function buildChatRows(chatSnapshot, sessionSnapshot) {
      const rows = []
      let hasRunningAssistant = false
      if (chatSnapshot !== null && chatSnapshot !== undefined) {
        const order = Array.isArray(chatSnapshot.order) ? chatSnapshot.order : []
        for (const key of order) {
          const node = chatSnapshot.nodes && typeof chatSnapshot.nodes.get === 'function'
            ? chatSnapshot.nodes.get(key)
            : undefined
          if (node === undefined || node === null || node.visibility === 'hidden') continue
          if (node.kind === 'user' || node.kind === 'steering') {
            const text = chatTextFromContent(node.data && node.data.content)
            if (text !== '') rows.push({ key, role: 'user', text })
          } else if (node.kind === 'assistant-step') {
            const text = chatTextFromAssistant(node.data && node.data.blocks)
            if (node.data && node.data.status === 'running') hasRunningAssistant = true
            if (text !== '') rows.push({ key, role: 'assistant', text })
          } else if (node.kind === 'turn-error') {
            const message = node.data && typeof node.data.message === 'string' ? node.data.message : ''
            if (message !== '') rows.push({ key, role: 'error', text: message })
          }
        }
        const partial = chatSnapshot.legacy && chatSnapshot.legacy.partial
        const partialText = partial ? chatTextFromAssistant(partial.blocks) : ''
        if (partialText !== '' && !hasRunningAssistant) {
          rows.push({ key: 'partial-assistant', role: 'assistant', text: partialText })
        }
      }
      const pending = sessionSnapshot && Array.isArray(sessionSnapshot.pendingSubmissions)
        ? sessionSnapshot.pendingSubmissions
        : []
      for (let index = 0; index < pending.length; index += 1) {
        const item = pending[index]
        if (item && typeof item.text === 'string' && item.text !== '') {
          rows.push({ key: `pending:${item.requestId || index}`, role: 'user', text: item.text })
        }
      }
      return rows.slice(-80)
    }

    function FixedChatConversationView({ renderSlot }) {
      return renderSlot('conversation.session', { view: 'chat' })
    }

    function EmptyChatConversationView() {
      return null
    }

    const CHAT_CONVERSATION_SLOTS = { views: FixedChatConversationView }
    const CHAT_COMPOSER_ONLY_SLOTS = { views: EmptyChatConversationView }

    async function handleChatWorkspaceSelected() {}

    function isUnknownSessionError(error) {
      const message = error && typeof error === 'object' && typeof error.message === 'string'
        ? error.message
        : (error instanceof Error ? error.message : String(error || ''))
      const code = error && typeof error === 'object' && typeof error.code === 'string' ? error.code : ''
      return /unknown\s+session/i.test(message)
        || /session\/not-found/i.test(code)
        || /unknown[-_]?session/i.test(code)
        || /\bsession\b\s+(?:"[^"]*"\s+)?(?:is\s+)?(?:not\s+found|unavailable|removed)\b/i.test(message)
    }

    async function copyTextToClipboard(text) {
      const value = String(text ?? '')
      if (value === '') return false
      try {
        const clipboard =
          (typeof navigator !== 'undefined' && navigator.clipboard) ||
          (typeof window !== 'undefined' && window.navigator && window.navigator.clipboard)
        if (clipboard && typeof clipboard.writeText === 'function') {
          await clipboard.writeText(value)
          return true
        }
      } catch {
        // Fall back to the hidden textarea copy below.
      }
      try {
        if (typeof document === 'undefined') return false
        const area = document.createElement('textarea')
        area.value = value
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false
        area.remove()
        return Boolean(ok)
      } catch {
        return false
      }
    }

    function buildSelectionQuote(text, sourcePath, t) {
      let value = String(text ?? '').replace(/\r\n?/g, '\n').trim()
      if (value === '') return null
      if (value.length > MAX_ASK_QUOTE_CHARS) {
        value = `${value.slice(0, MAX_ASK_QUOTE_CHARS)}\n…`
      }
      const preview = value.replace(/\s+/g, ' ').trim().slice(0, 500)
      return {
        key: `selection:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        text: value,
        fallback: value.split('\n').map(line => `> ${line}`).join('\n'),
        summary: {
          label: t('panel.askQuoteLabel'),
          title: sourcePath !== '' ? sourcePath : t('panel.askQuoteLabel'),
          body: preview || value,
        },
      }
    }

    const pendingSelectionAsks = []
    const selectionAskListeners = new Set()

    function registerSelectionAskListener(listener) {
      selectionAskListeners.add(listener)
      return () => {
        selectionAskListeners.delete(listener)
      }
    }

    function dispatchSelectionAsk(request) {
      if (!request || typeof request.text !== 'string' || request.text.trim() === '') return
      if (selectionAskListeners.size > 0) {
        for (const listener of Array.from(selectionAskListeners)) {
          try {
            listener(request)
          } catch {
            // A listener failure must not prevent the request from reaching another Panel.
          }
        }
        return
      }
      pendingSelectionAsks.push(request)
      if (pendingSelectionAsks.length > 8) pendingSelectionAsks.shift()
    }

    function takePendingSelectionAsks() {
      return pendingSelectionAsks.splice(0)
    }

    function insertQuoteIntoSession({ sessionsService, uiConversationService, sessionId, quote }) {
      try {
        const actx = sessionsService && typeof sessionsService.scope === 'function'
          ? sessionsService.scope(sessionId)
          : undefined
        const conversation = actx && typeof actx.get === 'function'
          ? actx.get('conversation')
          : undefined
        const resolver = (conversation && conversation.input) || (uiConversationService && uiConversationService.input)
        const input = actx && resolver && typeof resolver.for === 'function'
          ? resolver.for(actx)
          : undefined
        if (input && typeof input.insertQuote === 'function' && input.insertQuote(quote.text, quote.summary)) {
          if (typeof input.focus === 'function') {
            try {
              input.focus()
            } catch {
              // Focus is best effort.
            }
          }
          return { applied: true, fallback: false }
        }
        const binding = sessionsService && typeof sessionsService.binding === 'function'
          ? sessionsService.binding(sessionId)
          : undefined
        if (binding && resolver && typeof resolver.requestDraftInitialization === 'function') {
          const result = resolver.requestDraftInitialization(binding, {
            prompt: quote.fallback,
            whenDraftExists: 'append',
          })
          if (result === 'applied') {
            if (input && typeof input.focus === 'function') {
              try {
                input.focus()
              } catch {
                // Focus is best effort.
              }
            }
            return { applied: true, fallback: true }
          }
        }
        return { applied: false, fallback: false }
      } catch (error) {
        return {
          applied: false,
          fallback: false,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    }

    function isMissingFileError(error) {
      return Boolean(error && (
        error.status === 404
        || error.code === 'not-found'
        || error.code === 'not-directory'
      ))
    }

    function ChatPanel({
      t,
      workspaceId,
      workspaceRoot,
      chatDir,
      chatLabel,
      sessionId,
      sessionArchived = false,
      sessionsService,
      uiConversationService,
      ensureSession,
      onTurnComplete,
      renderFactorySlot,
      SessionProvider,
      mobile = false,
      mode = 'compact',
      onExpand,
      onOpenSessionDetail,
      onSessionUnavailable,
      pendingQuote,
      onQuoteApplied,
      sessionTitle,
    }) {
      const [sessionSnapshot, setSessionSnapshot] = useState(null)
      const [chatSnapshot, setChatSnapshot] = useState(null)
      const [retainError, setRetainError] = useState('')
      const [chatReference, setChatReference] = useState(null)
      const [chatReady, setChatReady] = useState(false)
      const tickerRef = useRef(null)
      const turnWasRunningRef = useRef(false)
      const quoteAppliedRef = useRef('')
      const renamedSessionRef = useRef('')
      const chatMinimizedKey = mobile === true
        ? `${CHAT_MINIMIZED_STORAGE_KEY}.mobile`
        : CHAT_MINIMIZED_STORAGE_KEY
      const [minimized, setMinimized] = useState(() => {
        if (mode !== 'compact') return false
        try {
          if (typeof window === 'undefined') return mobile === true
          const raw = window.localStorage.getItem(chatMinimizedKey)
          if (raw === null) return mobile === true
          return raw === 'true'
        } catch {
          return mobile === true
        }
      })

      useEffect(() => {
        if (mode !== 'compact') return
        try {
          if (typeof window !== 'undefined') window.localStorage.removeItem(CHAT_HEIGHT_STORAGE_KEY)
        } catch {
          // Storage may be unavailable; the height still applies for this mount.
        }
      }, [mode])

      useEffect(() => {
        if (mode !== 'compact') return
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(chatMinimizedKey, minimized ? 'true' : 'false')
          }
        } catch {
          // Storage may be unavailable; the state still applies for this mount.
        }
      }, [minimized, chatMinimizedKey, mode])

      useEffect(() => {
        setChatReference(null)
        setSessionSnapshot(null)
        setChatSnapshot(null)
        setRetainError('')
        setChatReady(false)
        if (sessionId === '' || !sessionsService) return undefined
        let reference
        let disposed = false
        let unsubscribeSession
        let unsubscribeChat
        const recoverSession = () => {
          if (typeof onSessionUnavailable !== 'function') {
            if (!disposed) setRetainError(t('panel.chatUnavailable'))
            return
          }
          try {
            const recovery = onSessionUnavailable(sessionId)
            if (recovery && typeof recovery.catch === 'function') {
              recovery.catch((caught) => {
                if (!disposed) setRetainError(caught instanceof Error ? caught.message : String(caught))
              })
            }
          } catch (caught) {
            if (!disposed) setRetainError(caught instanceof Error ? caught.message : String(caught))
          }
        }
        const handleRetainFailure = (caught) => {
          if (disposed) return
          if (isUnknownSessionError(caught)) {
            setRetainError('')
            setChatReference(null)
            recoverSession()
            return
          }
          setRetainError(caught instanceof Error ? caught.message : String(caught))
        }
        if (sessionArchived) {
          recoverSession()
          return undefined
        }
        try {
          reference = sessionsService.retain(sessionId, {
            source: 'dshFilesChat',
            facets: { conversation: true },
          })
          setChatReference({ sessionId, reference })
          const sessionFace = reference.binding.session
          const updateSession = () => {
            if (!disposed) setSessionSnapshot(sessionFace.getSnapshot())
          }
          updateSession()
          unsubscribeSession = sessionFace.subscribe(updateSession)
          if (reference.ready && typeof reference.ready.then === 'function') {
            reference.ready.then(() => {
              if (disposed) return
              if (!uiConversationService) {
                setRetainError(t('panel.chatUnavailable'))
                return
              }
              try {
                const conversation = uiConversationService.binding(reference.binding)
                conversation.activate('chat')
                const chatSource = conversation.target('chat')
                const updateChat = () => {
                  if (!disposed) setChatSnapshot(chatSource.getSnapshot() || null)
                }
                updateChat()
                unsubscribeChat = chatSource.subscribe(updateChat)
                if (!disposed) setChatReady(true)
              } catch (caught) {
                handleRetainFailure(caught)
              }
            }).catch((caught) => {
              handleRetainFailure(caught)
            })
          } else {
            setChatReady(true)
          }
        } catch (caught) {
          handleRetainFailure(caught)
        }
        return () => {
          disposed = true
          if (typeof unsubscribeChat === 'function') unsubscribeChat()
          if (typeof unsubscribeSession === 'function') unsubscribeSession()
          if (reference && typeof reference.release === 'function') reference.release()
        }
      }, [sessionId, sessionArchived, sessionsService, uiConversationService, onSessionUnavailable, t])

      useEffect(() => {
        if (typeof sessionTitle !== 'string' || sessionTitle === '') return undefined
        if (!chatReference || chatReference.sessionId !== sessionId) return undefined
        const key = `${sessionId}:${sessionTitle}`
        if (renamedSessionRef.current === key) return undefined
        let cancelled = false
        const apply = async () => {
          try {
            const ready = chatReference.reference && chatReference.reference.ready
            if (ready && typeof ready.then === 'function') await ready
            if (cancelled) return
            let session
            try {
              session = chatReference.reference && chatReference.reference.binding
                ? chatReference.reference.binding.session
                : undefined
            } catch {
              session = undefined
            }
            if (!session || typeof session.rename !== 'function') return
            await session.rename(sessionTitle)
            if (!cancelled) renamedSessionRef.current = key
          } catch {
            // Renaming is best effort; the Ask tab still works without the title.
          }
        }
        void apply()
        return () => {
          cancelled = true
        }
      }, [sessionId, sessionTitle, chatReference])

      useEffect(() => {
        if (!pendingQuote || !chatReference || chatReference.sessionId !== sessionId || !chatReady) {
          return undefined
        }
        if (quoteAppliedRef.current === pendingQuote.key) return undefined
        let cancelled = false
        const apply = async () => {
          try {
            const ready = chatReference.reference && chatReference.reference.ready
            if (ready && typeof ready.then === 'function') await ready
            if (cancelled) return
            await new Promise(resolve => setTimeout(resolve, 0))
            if (cancelled) return
            const result = insertQuoteIntoSession({
              sessionsService,
              uiConversationService,
              sessionId,
              quote: pendingQuote,
            })
            if (cancelled) return
            if (!result.applied) {
              setRetainError(result.error || t('panel.chatUnavailable'))
              return
            }
            setRetainError('')
            quoteAppliedRef.current = pendingQuote.key
            if (typeof onQuoteApplied === 'function') onQuoteApplied(pendingQuote.key)
          } catch (caught) {
            if (!cancelled) setRetainError(caught instanceof Error ? caught.message : String(caught))
          }
        }
        void apply()
        return () => {
          cancelled = true
        }
      }, [pendingQuote, chatReference, chatReady, sessionId, sessionsService, uiConversationService, onQuoteApplied, t])

      const sessionUnavailable = Boolean(
        sessionSnapshot
        && chatReference
        && chatReference.sessionId === sessionId
        && (
          sessionSnapshot.removed
          || (sessionSnapshot.openState === 'error' && isUnknownSessionError(sessionSnapshot.openError))
        ),
      )
      useEffect(() => {
        if (!sessionUnavailable || sessionId === '' || typeof onSessionUnavailable !== 'function') return
        try {
          const recovery = onSessionUnavailable(sessionId)
          if (recovery && typeof recovery.catch === 'function') {
            recovery.catch((caught) => {
              setRetainError(caught instanceof Error ? caught.message : String(caught))
            })
          }
        } catch (caught) {
          setRetainError(caught instanceof Error ? caught.message : String(caught))
        }
      }, [sessionUnavailable, sessionId, onSessionUnavailable])

      useEffect(() => {
        if (
          sessionId !== ''
          || workspaceId === ''
          || typeof ensureSession !== 'function'
          || (mode === 'compact' && minimized)
        ) return undefined
        let cancelled = false
        setRetainError('')
        const timer = setTimeout(() => {
          ensureSession().catch((caught) => {
            if (!cancelled) setRetainError(caught instanceof Error ? caught.message : String(caught))
          })
        }, 300)
        return () => {
          cancelled = true
          clearTimeout(timer)
        }
      }, [sessionId, workspaceId, chatDir, chatLabel, ensureSession, mode, minimized])

      const rows = useMemo(
        () => buildChatRows(chatSnapshot, sessionSnapshot),
        [chatSnapshot, sessionSnapshot],
      )
      const running = Boolean(sessionSnapshot && sessionSnapshot.running)
      const openState = sessionSnapshot ? sessionSnapshot.openState : ''
      const loadingConversation = sessionId !== '' && (openState === 'cold' || openState === 'loading')
      const targetPath = chatLabel !== ''
        ? `${workspaceRoot.replace(/[/\\]+$/, '')}/${chatLabel}`
        : (chatDir === '' ? workspaceRoot : `${workspaceRoot.replace(/[/\\]+$/, '')}/${chatDir}`)
      const latestRound = useMemo(() => {
        if (rows.length === 0) return []
        let start = rows.length - 1
        while (start > 0 && rows[start].role !== 'user') start -= 1
        if (rows[start].role === 'user') return rows.slice(start)
        return rows.slice(-1)
      }, [rows])
      const tickerText = useMemo(() => {
        for (let index = latestRound.length - 1; index >= 0; index -= 1) {
          const text = String(latestRound[index].text || '').trim()
          if (text === '') continue
          const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
          if (lines.length > 0) return lines[lines.length - 1]
        }
        if (retainError !== '') return retainError
        if (running) return t('panel.chatRunning')
        if (loadingConversation) return t('panel.chatLoading')
        return t('panel.chatPlaceholder')
      }, [latestRound, retainError, running, loadingConversation, t])

      useEffect(() => {
        const wasRunning = turnWasRunningRef.current
        turnWasRunningRef.current = running
        if (wasRunning && !running && typeof onTurnComplete === 'function') onTurnComplete()
      }, [running, onTurnComplete])

      useEffect(() => {
        const element = tickerRef.current
        if (element) element.scrollLeft = element.scrollWidth
      }, [tickerText])

      const canRenderNative = Boolean(
        chatReference
        && chatReference.sessionId === sessionId
        && chatReady
        && typeof renderFactorySlot === 'function'
        && typeof SessionProvider === 'function',
      )
      const renderNativeConversation = (slots, { key, className, placeholderClassName }) => {
        if (!canRenderNative) {
          return h('div', { key, className: placeholderClassName },
            typeof renderFactorySlot !== 'function' || typeof SessionProvider !== 'function'
              ? t('panel.chatUnavailable')
              : (retainError !== '' ? retainError : t('panel.chatLoading')))
        }
        return h('div', { key, className },
          h(SessionProvider, { session: chatReference.reference },
            renderFactorySlot('conversation.content', {
              variant: 'embedded',
              phase: 'active',
              hero: false,
              onWorkspaceSelected: handleChatWorkspaceSelected,
            }, { slots })))
      }

      if (mode === 'full') {
        return h('section', {
          key: 'chat-panel',
          className: 'dsh-files-chat dsh-files-chat-full',
          'aria-label': t('panel.chatTitle'),
        }, [
          renderNativeConversation(CHAT_CONVERSATION_SLOTS, {
            key: 'native',
            className: 'dsh-files-chat-native',
            placeholderClassName: 'dsh-files-chat-placeholder',
          }),
          canRenderNative && retainError !== ''
            ? h('div', { key: 'error', className: 'dsh-files-chat-error', role: 'alert' }, retainError)
            : null,
        ])
      }

      const statusText = retainError !== ''
        ? t('panel.chatStatusError')
        : running
          ? t('panel.chatRunning')
          : loadingConversation
            ? t('panel.chatLoading')
            : (rows.length > 0 ? t('panel.chatReady') : t('panel.chatIdle'))

      const chatFab = minimized
        ? h(TooltipButton, {
          key: 'chat-fab',
          type: 'button',
          className: 'dsh-files-chat-fab',
          title: running ? `${t('panel.chatRestore')} · ${t('panel.chatRunning')}` : t('panel.chatRestore'),
          'aria-label': t('panel.chatRestore'),
          'data-running': running ? 'true' : undefined,
          onClick: () => setMinimized(false),
        }, [
          h(IconChat, { key: 'icon', size: 18 }),
          running ? h('span', { key: 'dot', className: 'dsh-files-chat-fab-dot' }) : null,
        ])
        : null
      return h(React.Fragment, null, [
        chatFab,
        h('section', {
        key: 'chat-panel',
        className: 'dsh-files-chat dsh-files-chat-compact',
        'data-running': running ? 'true' : undefined,
        'aria-label': t('panel.chatTitle'),
        style: minimized ? { display: 'none' } : undefined,
      }, [
        h('div', { key: 'status-row', className: 'dsh-files-chat-status-row' }, [
          h('span', {
            key: 'status',
            className: 'dsh-files-chat-status-left',
            title: statusText,
            'aria-label': statusText,
          }, [
            h('span', {
              key: 'whale',
              className: 'dsh-files-chat-status-whale',
              'data-running': running ? 'true' : undefined,
              'data-loading': loadingConversation ? 'true' : undefined,
              'data-error': retainError !== '' ? 'true' : undefined,
            }, h(IconWhaleTail, { key: 'icon', size: 14 })),
          ]),
          h('div', {
            key: 'ticker',
            className: 'dsh-files-chat-ticker',
            ref: tickerRef,
            title: tickerText,
          }, tickerText),
          h(TooltipButton, {
            key: 'expand',
            type: 'button',
            className: 'dsh-files-chat-expand',
            title: `${t('panel.chatExpand')}${targetPath !== '' ? ` · ${targetPath}` : ''}`,
            'aria-label': t('panel.chatExpand'),
            onClick: () => {
              if (typeof onExpand === 'function') onExpand()
            },
          }, h(IconOpenExternal, { size: 14 })),
          typeof onOpenSessionDetail === 'function'
            ? h(TooltipButton, {
              key: 'session-detail',
              type: 'button',
              className: 'dsh-files-chat-expand',
              title: t('panel.openSessionDetail'),
              'aria-label': t('panel.openSessionDetail'),
              onClick: () => {
                void onOpenSessionDetail()
              },
            }, h(IconSession, { size: 14 }))
            : null,
          h(TooltipButton, {
            key: 'minimize',
            type: 'button',
            className: 'dsh-files-chat-minimize',
            title: t('panel.chatMinimize'),
            'aria-label': t('panel.chatMinimize'),
            onClick: () => setMinimized(true),
          }, h(IconMinimize, { size: 14 })),
        ]),
        h('div', { key: 'composer', className: 'dsh-files-chat-composer-area' },
          renderNativeConversation(CHAT_COMPOSER_ONLY_SLOTS, {
            key: 'composer-native',
            className: 'dsh-files-chat-composer-native',
            placeholderClassName: 'dsh-files-chat-composer-placeholder',
          })),
      ]),
      ])
    }

    function normalizeCreateName(value) {
      if (typeof value !== 'string') return null
      const trimmed = value.trim().replace(/^\/+|\/+$/g, '')
      if (trimmed === '' || trimmed.includes('\\')) return null
      const parts = trimmed.split('/')
      if (parts.some(part => part === '' || part === '.' || part === '..')) return null
      return trimmed
    }

    function remapPathKeys(map, oldPath, newPath) {
      const next = {}
      for (const [key, value] of Object.entries(map)) {
        if (key === oldPath) next[newPath] = value
        else if (key.startsWith(oldPath + '/')) next[newPath + key.slice(oldPath.length)] = value
        else next[key] = value
      }
      return next
    }

    function selectionRoots(paths) {
      const sorted = [...new Set(paths)].sort((left, right) => left.length - right.length)
      const roots = []
      for (const path of sorted) {
        if (path === '') continue
        if (roots.some(root => path === root || path.startsWith(root + '/'))) continue
        roots.push(path)
      }
      return roots
    }

    function naturalCompare(a, b) {
      let i = 0
      let j = 0
      let digitsResult = 0
      while (i < a.length || j < b.length) {
        if (i >= a.length) return digitsResult !== 0 ? digitsResult : -1
        if (j >= b.length) return digitsResult !== 0 ? digitsResult : 1
        const x = a[i]
        const y = b[j]
        const xDigit = x >= '0' && x <= '9'
        const yDigit = y >= '0' && y <= '9'
        if (xDigit && yDigit) {
          const startI = i
          const startJ = j
          while (i < a.length && a[i] >= '0' && a[i] <= '9') i += 1
          while (j < b.length && b[j] >= '0' && b[j] <= '9') j += 1
          const rawA = a.slice(startI, i)
          const rawB = b.slice(startJ, j)
          const numA = rawA.replace(/^0+/, '') || '0'
          const numB = rawB.replace(/^0+/, '') || '0'
          if (numA.length !== numB.length) return numA.length < numB.length ? -1 : 1
          if (numA !== numB) return numA < numB ? -1 : 1
          if (digitsResult === 0 && rawA.length !== rawB.length) {
            digitsResult = rawA.length < rawB.length ? -1 : 1
          }
        } else {
          const lowerX = x.toLowerCase()
          const lowerY = y.toLowerCase()
          if (lowerX !== lowerY) return lowerX < lowerY ? -1 : 1
          i += 1
          j += 1
        }
      }
      if (digitsResult !== 0) return digitsResult
      return a < b ? -1 : a > b ? 1 : 0
    }

    function foldChar(ch) {
      if (ch.length === 1 && ch.charCodeAt(0) < 128) return ch.toLowerCase()
      const lower = ch.toLowerCase()
      return lower.length > 0 ? lower[0] : ch
    }

    function normalizeFuzzyQuery(query) {
      const chars = []
      for (const ch of query) {
        if (/\s/.test(ch)) continue
        chars.push(foldChar(ch === '\\' ? '/' : ch))
        if (chars.length >= 200) break
      }
      return chars
    }

    function isFuzzySubsequence(needle, haystack) {
      let j = 0
      for (const ch of haystack) {
        if (j < needle.length && ch === needle[j]) j += 1
        if (j === needle.length) return true
      }
      return needle.length === 0
    }

    function rateFuzzy(positions, haystack, original, nameStart, needleLength) {
      let total = 0
      let run = 0
      const wholeName = positions[0] >= nameStart
      for (let index = 0; index < positions.length; index += 1) {
        const pos = positions[index]
        let points = 10
        const prev = pos > 0 ? original[pos - 1] : ''
        const current = original[pos]
        const boundary = pos === 0
          || (haystack[pos - 1] === '/' || haystack[pos - 1] === '_' || haystack[pos - 1] === '-' || haystack[pos - 1] === '.' || haystack[pos - 1] === ' ')
          || (current !== current.toLowerCase() && prev === prev.toLowerCase())
        if (boundary) points += 15
        if (index > 0 && positions[index - 1] + 1 === pos) {
          run += 1
          points += 15 * run
        } else {
          run = 0
        }
        if (pos >= nameStart) points += 10
        if (wholeName) points += 5
        total += points
      }
      const span = positions[positions.length - 1] - positions[0] + 1
      const density = Math.min(20, Math.floor((needleLength * 20) / Math.max(1, span)))
      const startBonus = Math.max(0, 20 - positions[0])
      const lengthPenalty = Math.min(30, Math.floor(haystack.length / 8))
      return Math.max(0, total + density + startBonus - lengthPenalty)
    }

    function prepareFuzzyIndex(files) {
      const prepared = []
      for (const path of files) {
        if (typeof path !== 'string') continue
        const original = Array.from(path)
        prepared.push({
          path,
          original,
          lower: original.map(foldChar),
          nameLength: Array.from(baseNameOf(path)).length,
        })
      }
      return prepared
    }

    function fuzzyScore(needle, entry) {
      if (needle.length === 0) return 0
      const { original, lower: haystack, nameLength } = entry
      if (!isFuzzySubsequence(needle, haystack)) return null
      const nameStart = Math.max(0, haystack.length - nameLength)
      const forward = new Array(needle.length)
      let hay = 0
      for (let index = 0; index < needle.length; index += 1) {
        let found = -1
        for (let pos = hay; pos < haystack.length; pos += 1) {
          if (haystack[pos] === needle[index]) {
            found = pos
            break
          }
        }
        if (found === -1) return null
        forward[index] = found
        hay = found + 1
      }
      let best = 0
      for (const limit of [hay, haystack.length]) {
        const positions = new Array(needle.length)
        let bound = limit
        let valid = true
        for (let index = needle.length - 1; index >= 0; index -= 1) {
          let found = -1
          for (let pos = bound - 1; pos >= 0; pos -= 1) {
            if (haystack[pos] === needle[index]) {
              found = pos
              break
            }
          }
          if (found === -1) {
            valid = false
            break
          }
          positions[index] = found
          bound = found
        }
        if (!valid) continue
        const points = rateFuzzy(positions, haystack, original, nameStart, needle.length)
        if (points > best) best = points
      }
      return best
    }

    function joinWorkspacePath(root, relativePath) {
      if (!root) return relativePath
      if (relativePath === '') return root
      return root.replace(/[/\\]+$/, '') + '/' + relativePath
    }

    function tabsStorageKey(workspaceId) {
      return `dsh.files.tabs.${workspaceId}`
    }

    function loadStoredTabs(workspaceId) {
      try {
        if (typeof window === 'undefined') return { paths: [], active: '' }
        const raw = window.localStorage.getItem(tabsStorageKey(workspaceId))
        if (!raw) return { paths: [], active: '' }
        const parsed = JSON.parse(raw)
        if (!parsed || !Array.isArray(parsed.paths)) return { paths: [], active: '' }
        const paths = parsed.paths.filter(path => typeof path === 'string').slice(0, 50)
        return {
          paths: [...new Set(paths)],
          active: typeof parsed.active === 'string' ? parsed.active : '',
        }
      } catch {
        return { paths: [], active: '' }
      }
    }

    function expandedStorageKey(workspaceId) {
      return `dsh.files.expanded.${workspaceId}`
    }

    function loadStoredExpanded(workspaceId) {
      try {
        if (typeof window === 'undefined' || workspaceId === '') return {}
        const raw = window.localStorage.getItem(expandedStorageKey(workspaceId))
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        const paths = Array.isArray(parsed)
          ? parsed
          : (parsed && Array.isArray(parsed.paths) ? parsed.paths : [])
        const next = {}
        for (const path of paths) {
          if (typeof path !== 'string' || path === '' || path.length > 4096) continue
          if (path.split(/[\\/]/).some(part => part === '' || part === '.' || part === '..')) continue
          next[path] = true
          if (Object.keys(next).length >= 200) break
        }
        return next
      } catch {
        return {}
      }
    }

    function treeFilterStorageKey(workspaceId) {
      return `dsh.files.filter.${workspaceId}`
    }

    function loadStoredTreeFilter(workspaceId) {
      try {
        if (typeof window === 'undefined' || workspaceId === '') return ''
        const value = window.localStorage.getItem(treeFilterStorageKey(workspaceId))
        return typeof value === 'string' ? value.slice(0, 4096) : ''
      } catch {
        return ''
      }
    }

    function treeScrollStorageKey(workspaceId) {
      return `dsh.files.treeScroll.${workspaceId}`
    }

    function loadStoredTreeScroll(workspaceId) {
      try {
        if (typeof window === 'undefined' || workspaceId === '') return 0
        const value = Number(window.localStorage.getItem(treeScrollStorageKey(workspaceId)))
        return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
      } catch {
        return 0
      }
    }

    function chatTargetStorageKey(workspaceId) {
      return `dsh.files.chatTarget.${workspaceId}`
    }

    function loadStoredChatTarget(workspaceId) {
      try {
        if (typeof window === 'undefined' || workspaceId === '') return { dir: '', label: '' }
        const raw = window.localStorage.getItem(chatTargetStorageKey(workspaceId))
        if (!raw) return { dir: '', label: '' }
        const parsed = JSON.parse(raw)
        return {
          dir: parsed && typeof parsed.dir === 'string' ? parsed.dir.slice(0, 4096) : '',
          label: parsed && typeof parsed.label === 'string' ? parsed.label.slice(0, 4096) : '',
        }
      } catch {
        return { dir: '', label: '' }
      }
    }

    function chatSessionsStorageKey() {
      return 'dsh.files.chatSessions.v5'
    }

    function loadStoredChatSessions() {
      const sessions = new Map()
      try {
        if (typeof window === 'undefined') return sessions
        const raw = window.localStorage.getItem(chatSessionsStorageKey())
        if (!raw) return sessions
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return sessions
        const entries = Object.entries(parsed)
        for (const [key, value] of entries.slice(-200)) {
          if (typeof key === 'string' && key !== '' && typeof value === 'string' && value !== '') {
            sessions.set(key, value)
          }
        }
      } catch {
        return new Map()
      }
      return sessions
    }

    function saveStoredChatSessions(sessions) {
      try {
        if (typeof window === 'undefined' || !(sessions instanceof Map)) return
        const entries = Array.from(sessions.entries()).slice(-200)
        window.localStorage.setItem(chatSessionsStorageKey(), JSON.stringify(Object.fromEntries(entries)))
      } catch {
        // Storage may be unavailable; the in-memory map still works for this mount.
      }
    }

    function loadStoredAskSessions() {
      const sessions = new Map()
      try {
        if (typeof window === 'undefined') return sessions
        const raw = window.localStorage.getItem(ASK_SESSIONS_STORAGE_KEY)
        if (!raw) return sessions
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return sessions
        for (const [key, value] of Object.entries(parsed).slice(-200)) {
          if (typeof key === 'string' && key !== '' && typeof value === 'string' && value !== '') {
            sessions.set(key, value)
          }
        }
      } catch {
        return new Map()
      }
      return sessions
    }

    function saveStoredAskSessions(sessions) {
      try {
        if (typeof window === 'undefined' || !(sessions instanceof Map)) return
        const entries = Array.from(sessions.entries()).slice(-200)
        window.localStorage.setItem(ASK_SESSIONS_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)))
      } catch {
        // Storage may be unavailable; the in-memory map still works for this mount.
      }
    }

    function fileScrollStorageKey(workspaceId, sessionId, path) {
      if (path === '') return ''
      const scope = workspaceId !== ''
        ? `w:${workspaceId}`
        : sessionId !== ''
          ? `s:${sessionId}`
          : ''
      if (scope === '') return ''
      return `dsh.files.scroll.${scope}.${encodeURIComponent(path)}`
    }

    function fileModeStorageKey(workspaceId, sessionId, path) {
      if (path === '') return ''
      const scope = workspaceId !== ''
        ? `w:${workspaceId}`
        : sessionId !== ''
          ? `s:${sessionId}`
          : ''
      if (scope === '') return ''
      return `dsh.files.mode.${scope}.${encodeURIComponent(path)}`
    }

    function loadStoredFileMode(workspaceId, sessionId, path) {
      try {
        if (typeof window === 'undefined') return ''
        const key = fileModeStorageKey(workspaceId, sessionId, path)
        if (key === '') return ''
        const value = window.localStorage.getItem(key)
        return value === 'preview' || value === 'edit' || value === 'wysiwyg' ? value : ''
      } catch {
        return ''
      }
    }

    function saveStoredFileMode(workspaceId, sessionId, path, mode) {
      try {
        if (typeof window === 'undefined') return
        const key = fileModeStorageKey(workspaceId, sessionId, path)
        if (key === '' || (mode !== 'preview' && mode !== 'edit' && mode !== 'wysiwyg')) return
        window.localStorage.setItem(key, mode)
      } catch {
        // Storage may be unavailable; the mode still applies for this mount.
      }
    }

    function loadStoredFileScroll(workspaceId, sessionId, path) {
      try {
        if (typeof window === 'undefined') return { preview: 0, editor: 0 }
        const key = fileScrollStorageKey(workspaceId, sessionId, path)
        if (key === '') return { preview: 0, editor: 0 }
        const raw = window.localStorage.getItem(key)
        if (!raw) return { preview: 0, editor: 0 }
        const parsed = JSON.parse(raw)
        return {
          preview: parsed && Number.isFinite(parsed.preview) && parsed.preview > 0
            ? Math.floor(parsed.preview)
            : 0,
          editor: parsed && Number.isFinite(parsed.editor) && parsed.editor > 0
            ? Math.floor(parsed.editor)
            : 0,
        }
      } catch {
        return { preview: 0, editor: 0 }
      }
    }

    function saveStoredFileScroll(key, scroll) {
      try {
        if (typeof window === 'undefined' || key === '') return
        window.localStorage.setItem(key, JSON.stringify({
          preview: Number.isFinite(scroll.preview) && scroll.preview > 0 ? Math.floor(scroll.preview) : 0,
          editor: Number.isFinite(scroll.editor) && scroll.editor > 0 ? Math.floor(scroll.editor) : 0,
        }))
      } catch {
        // Storage may be unavailable; scroll state still lives for this mount.
      }
    }

    function draftStorageKey(workspaceId, sessionId, path) {
      if (path === '') return ''
      const scope = workspaceId !== ''
        ? `w:${workspaceId}`
        : sessionId !== ''
          ? `s:${sessionId}`
          : ''
      if (scope === '') return ''
      return `dsh.files.draft.${scope}.${encodeURIComponent(path)}`
    }

    function clearStoredDraft(workspaceId, sessionId, path) {
      try {
        if (typeof window === 'undefined') return
        const key = draftStorageKey(workspaceId, sessionId, path)
        if (key !== '') window.localStorage.removeItem(key)
      } catch {
        // Storage may be unavailable.
      }
    }

    function createPanel(t, FileEditor) {
      const sortedEntriesCache = new WeakMap()
      return function EditorPanel(props) {
        const {
          useWorkspaces,
          addWorkspace,
          openSession,
          sessionsService,
          uiConversationService,
          renderFactorySlot,
          SessionProvider,
          useMobile = () => false,
          lockedSessionId = '',
          lockedRootPath = '',
          composerOverlay = false,
          pluginConfigForm,
          askFromEditor,
          getDshTasks,
        } = props
        const locked = lockedSessionId !== ''
        const dshMobile = useMobile()
        const { askConfirm, pending: confirmPending, dialog: confirmDialog } = useConfirmDialog(t)
        const confirmDiscard = useCallback(() => askConfirm(t('confirmDiscard'), {
          title: t('unsavedChangesTitle'),
          confirmLabel: t('discardChangesShort'),
          confirmTitle: t('discardChanges'),
        }), [askConfirm, t])
        const [showRecycleBin, setShowRecycleBin] = useState(() => {
          try {
            return pluginConfigForm?.getSnapshot?.().value?.showRecycleBin !== false
          } catch {
            return true
          }
        })
        useEffect(() => {
          if (!pluginConfigForm || typeof pluginConfigForm.getSnapshot !== 'function') return undefined
          const update = () => {
            try {
              setShowRecycleBin(pluginConfigForm.getSnapshot().value?.showRecycleBin !== false)
            } catch {
              // Keep the last known value if the configuration mirror is unavailable.
            }
          }
          update()
          return typeof pluginConfigForm.subscribe === 'function'
            ? pluginConfigForm.subscribe(update)
            : undefined
        }, [pluginConfigForm])
        const workspaceSnapshot = useWorkspaces(state => state)
        const workspaces = locked
          ? (lockedRootPath === ''
            ? []
            : [{
              workspaceId: lockedSessionId,
              path: lockedRootPath,
              title: baseNameOf(lockedRootPath) || lockedRootPath,
            }])
          : workspaceSnapshot.items
        const workspacesReady = locked ? true : workspaceSnapshot.phase === 'ready'

        const [workspaceId, setWorkspaceId] = useState(() => {
          if (locked) return lockedSessionId
          try {
            return typeof window !== 'undefined'
              ? (window.localStorage.getItem(WORKSPACE_STORAGE_KEY) || '')
              : ''
          } catch {
            return ''
          }
        })
        useEffect(() => {
          if (locked) {
            if (workspaceId !== lockedSessionId) setWorkspaceId(lockedSessionId)
            return
          }
          if (workspaceId !== '' && workspaces.some(workspace => workspace.workspaceId === workspaceId)) return
          if (!workspacesReady) return
          setWorkspaceId(workspaces.length > 0 ? workspaces[0].workspaceId : '')
        }, [locked, lockedSessionId, workspaceId, workspaces, workspacesReady])
        useEffect(() => {
          if (locked || workspaceId === '') return
          try {
            if (typeof window !== 'undefined') window.localStorage.setItem(WORKSPACE_STORAGE_KEY, workspaceId)
          } catch {
            // Storage may be unavailable; selection still lives for this mount.
          }
        }, [locked, workspaceId])

        const workspace = workspaces.find(item => item.workspaceId === workspaceId) || workspaces[0]
        const rootPath = locked ? lockedRootPath : (workspace ? workspace.path : '')
        const requestScope = locked ? { sessionId: lockedSessionId } : { workspaceId }
        const requestScopeRef = useRef(requestScope)
        requestScopeRef.current = requestScope
        const draftScopeWorkspaceId = locked ? '' : workspaceId
        const draftScopeSessionId = locked ? lockedSessionId : ''
        const askWorkspaceLabel = workspace && typeof workspace.title === 'string' && workspace.title.trim() !== ''
          ? workspace.title.trim()
          : (baseNameOf(rootPath) || rootPath)
        const askSessionTitle = `${t('panel.askTab')}${askWorkspaceLabel !== '' ? ` · ${askWorkspaceLabel}` : ''}`

        const [tree, setTree] = useState({})
        const [expanded, setExpanded] = useState({})
        const [tabs, setTabs] = useState([])
        const [activeTabKey, setActiveTabKey] = useState('')
        const [chatTabOpen, setChatTabOpen] = useState(false)
        const [chatTabActive, setChatTabActive] = useState(false)
        const [askTabOpen, setAskTabOpen] = useState(false)
        const [askTabActive, setAskTabActive] = useState(false)
        const [askSessionId, setAskSessionId] = useState('')
        const [askPendingQuote, setAskPendingQuote] = useState(null)
        const [pendingExternalAsk, setPendingExternalAsk] = useState(null)
        const [tabsWorkspaceId, setTabsWorkspaceId] = useState('')
        const [dirtyMap, setDirtyMap] = useState({})
        const [fileClipboard, setFileClipboard] = useState(null)
        const [adding, setAdding] = useState(false)
        const [panelError, setPanelError] = useState('')
        const [panelNotice, setPanelNotice] = useState('')
        const [uploading, setUploading] = useState(false)
        const [menu, setMenu] = useState(null)
        const [tabMenu, setTabMenu] = useState(null)
        const [dialog, setDialog] = useState(null)
        const [quickOpen, setQuickOpen] = useState(false)
        const [quickQuery, setQuickQuery] = useState('')
        const [quickSelected, setQuickSelected] = useState(0)
        const [quickLoading, setQuickLoading] = useState(false)
        const [quickError, setQuickError] = useState('')
        const [fileIndex, setFileIndex] = useState([])
        const [searchOpen, setSearchOpen] = useState(false)
        const [searchQuery, setSearchQuery] = useState('')
        const [searchResults, setSearchResults] = useState([])
        const [searchLoading, setSearchLoading] = useState(false)
        const [searchError, setSearchError] = useState('')
        const [searchSelected, setSearchSelected] = useState(0)
        const [searchCaseSensitive, setSearchCaseSensitive] = useState(false)
        const [searchWholeWord, setSearchWholeWord] = useState(false)
        const [searchRegex, setSearchRegex] = useState(false)
        const [searchInclude, setSearchInclude] = useState('')
        const [searchExclude, setSearchExclude] = useState('')
        const [searchIncludeIgnored, setSearchIncludeIgnored] = useState(false)
        const [searchReplace, setSearchReplace] = useState('')
        const [searchReplacing, setSearchReplacing] = useState(false)
        const [treeFilter, setTreeFilter] = useState('')
        const [treeSelection, setTreeSelection] = useState(new Set())
        const [chatDir, setChatDir] = useState('')
        const [chatLabel, setChatLabel] = useState('')
        const chatSessionTitle = `${t('panel.askTab')} · ${chatDir !== '' ? chatDir : (askWorkspaceLabel || t('panel.chatWorkspaceRoot'))}`
        const chatDirRef = useRef('')
        chatDirRef.current = chatDir

        const resolveExistingDirectory = useCallback(async (startDir) => {
          let dir = typeof startDir === 'string' ? startDir : ''
          let guard = 0
          while (dir !== '' && guard < 256) {
            try {
              await postJson(LIST_ENDPOINT, { ...requestScopeRef.current, path: dir })
              return dir
            } catch (caught) {
              if (!isMissingFileError(caught)) return dir
            }
            dir = parentDirOf(dir)
            guard += 1
          }
          return ''
        }, [])

        const settleChatDirectory = useCallback(async (startDir) => {
          const target = typeof startDir === 'string' ? startDir : ''
          const resolved = await resolveExistingDirectory(target)
          if (resolved !== target && chatDirRef.current === target) {
            setChatDir(resolved)
            setChatLabel(resolved)
          }
          return resolved
        }, [resolveExistingDirectory])

        const [chatSessionId, setChatSessionId] = useState('')
        const [outlineByTab, setOutlineByTab] = useState({})
        const [outlineHeight, setOutlineHeight] = useState(() => {
          try {
            if (typeof window === 'undefined') return null
            const raw = window.localStorage.getItem(OUTLINE_HEIGHT_STORAGE_KEY)
            if (raw === null) return null
            const parsed = Number(raw)
            return Number.isFinite(parsed) && parsed >= 80 ? Math.round(parsed) : null
          } catch {
            return null
          }
        })
        const [outlineCollapsed, setOutlineCollapsed] = useState(() => {
          try {
            if (typeof window === 'undefined') return false
            return window.localStorage.getItem(OUTLINE_COLLAPSED_STORAGE_KEY) === 'true'
          } catch {
            return false
          }
        })
        const [headingTarget, setHeadingTarget] = useState(null)
        const [immersive, setImmersive] = useState(() => {
          if (locked) return false
          try {
            if (typeof window === 'undefined') return false
            return window.localStorage.getItem(IMMERSIVE_STORAGE_KEY) === 'true'
          } catch {
            return false
          }
        })
        const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
          try {
            if (typeof window === 'undefined') return false
            return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true'
          } catch {
            return false
          }
        })
        const [collapsedSidebarWidth, setCollapsedSidebarWidth] = useState(32)
        const tabsBarRef = useRef(null)
        const [sidebarWidth, setSidebarWidth] = useState(() => {
          try {
            if (typeof window === 'undefined') return null
            const raw = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)
            if (raw === null) return null
            const parsed = Number(raw)
            if (!Number.isFinite(parsed)) return null
            return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, parsed)))
          } catch {
            return null
          }
        })
        const [mobileSidebarWidth, setMobileSidebarWidth] = useState(() => {
          try {
            if (typeof window === 'undefined') return null
            const raw = window.localStorage.getItem(SIDEBAR_WIDTH_MOBILE_STORAGE_KEY)
            if (raw === null) return null
            const parsed = Number(raw)
            if (!Number.isFinite(parsed)) return null
            return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, parsed)))
          } catch {
            return null
          }
        })
        const [narrowViewport, setNarrowViewport] = useState(() => {
          try {
            if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
            return window.matchMedia('(max-width: 1024px), (pointer: coarse), (max-height: 520px) and (orientation: landscape)').matches
          } catch {
            return false
          }
        })
        const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
        const mobile = dshMobile || narrowViewport
        const activeSidebarWidth = mobile ? mobileSidebarWidth : sidebarWidth
        useLayoutEffect(() => {
          if (!sidebarCollapsed || mobile) return undefined
          const bar = tabsBarRef.current
          if (!bar) {
            setCollapsedSidebarWidth(32)
            return undefined
          }
          const measure = () => {
            const active = bar.querySelector('.dsh-files-tab-item[aria-selected="true"]')
            const width = active ? Math.round(active.getBoundingClientRect().width) : 0
            setCollapsedSidebarWidth(width > 0 ? width : 32)
          }
          measure()
          if (typeof ResizeObserver === 'undefined') return undefined
          const observer = new ResizeObserver(measure)
          observer.observe(bar)
          const active = bar.querySelector('.dsh-files-tab-item[aria-selected="true"]')
          if (active) observer.observe(active)
          return () => observer.disconnect()
        }, [sidebarCollapsed, mobile, tabs, activeTabKey, chatTabActive, askTabActive])
        const openChatTab = useCallback(() => {
          setChatTabOpen(true)
          setChatTabActive(true)
          setAskTabActive(false)
        }, [])
        const closeChatTab = useCallback(() => {
          setChatTabOpen(false)
          setChatTabActive(false)
          if (askTabOpen) setAskTabActive(true)
        }, [askTabOpen])
        const openAskTab = useCallback(() => {
          setAskTabOpen(true)
          setAskTabActive(true)
          setChatTabActive(false)
        }, [])
        const closeAskTab = useCallback(() => {
          setAskTabOpen(false)
          setAskTabActive(false)
          setAskPendingQuote(null)
          if (chatTabOpen) setChatTabActive(true)
        }, [chatTabOpen])
        useEffect(() => {
          if (chatTabOpen && !askTabOpen && tabs.length === 0) setChatTabActive(true)
        }, [chatTabOpen, askTabOpen, tabs.length])
        const [dragTarget, setDragTarget] = useState(null)
        const tabsRef = useRef([])
        tabsRef.current = tabs
        const dirtyMapRef = useRef({})
        dirtyMapRef.current = dirtyMap
        const treeRef = useRef({})
        treeRef.current = tree
        const treeElementRef = useRef(null)
        const fileUploadInputRef = useRef(null)
        const folderUploadInputRef = useRef(null)
        const uploadTargetDirRef = useRef('')
        const treeSelectionRef = useRef(treeSelection)
        treeSelectionRef.current = treeSelection
        const treeAnchorRef = useRef(null)
        const outlinePanelRef = useRef(null)
        const outlineResizeDragRef = useRef(null)
        const sidebarResizeDragRef = useRef(null)
        const visiblePathsRef = useRef([])
        const chatSessionsRef = useRef(null)
        if (chatSessionsRef.current === null) chatSessionsRef.current = loadStoredChatSessions()
        const chatTargetKeyRef = useRef('')
        const chatEnsureInFlightRef = useRef(null)
        const chatRecoveryInFlightRef = useRef(null)
        const askSessionsRef = useRef(null)
        if (askSessionsRef.current === null) askSessionsRef.current = loadStoredAskSessions()
        const askWorkspaceRef = useRef('')
        askWorkspaceRef.current = workspaceId
        const askEnsureInFlightRef = useRef(null)
        const askRecoveryInFlightRef = useRef(null)
        const headingTokenRef = useRef(0)
        const panelRef = useRef(null)
        const expandedRef = useRef(expanded)
        expandedRef.current = expanded
        const dragTargetRef = useRef(dragTarget)
        dragTargetRef.current = dragTarget
        const performMoveRef = useRef(null)
        const openProjectSearchRef = useRef(null)
        const createSessionInDirRef = useRef(null)
        const handleOutlineChange = useCallback((tabKey, outline) => {
          setOutlineByTab((previous) => {
            const existing = previous[tabKey]
            if (
              existing
              && existing.length === outline.length
              && existing.every((item, index) => (
                item.line === outline[index].line
                && item.level === outline[index].level
                && item.text === outline[index].text
              ))
            ) return previous
            return { ...previous, [tabKey]: outline }
          })
        }, [])
        useEffect(() => {
          if (outlineHeight === null) return
          try {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(OUTLINE_HEIGHT_STORAGE_KEY, String(outlineHeight))
            }
          } catch {
            // Storage may be unavailable; the height still applies for this mount.
          }
        }, [outlineHeight])
        useEffect(() => {
          try {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(OUTLINE_COLLAPSED_STORAGE_KEY, outlineCollapsed ? 'true' : 'false')
            }
          } catch {
            // Storage may be unavailable; the state still applies for this mount.
          }
        }, [outlineCollapsed])
        useEffect(() => {
          try {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, sidebarCollapsed ? 'true' : 'false')
            }
          } catch {
            // Storage may be unavailable; the state still applies for this mount.
          }
        }, [sidebarCollapsed])
        useEffect(() => {
          try {
            if (typeof window === 'undefined') return
            if (sidebarWidth === null) window.localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY)
            else window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(sidebarWidth))
            if (mobileSidebarWidth === null) window.localStorage.removeItem(SIDEBAR_WIDTH_MOBILE_STORAGE_KEY)
            else window.localStorage.setItem(SIDEBAR_WIDTH_MOBILE_STORAGE_KEY, String(mobileSidebarWidth))
          } catch {
            // Storage may be unavailable; the width still applies for this mount.
          }
        }, [sidebarWidth, mobileSidebarWidth])
        useEffect(() => {
          if (locked) return
          try {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(IMMERSIVE_STORAGE_KEY, immersive ? 'true' : 'false')
            }
          } catch {
            // Storage may be unavailable; the state still applies for this mount.
          }
        }, [immersive, locked])
        useEffect(() => {
          if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
          const query = window.matchMedia('(max-width: 1024px), (pointer: coarse), (max-height: 520px) and (orientation: landscape)')
          const update = () => setNarrowViewport(query.matches)
          update()
          if (typeof query.addEventListener === 'function') query.addEventListener('change', update)
          else if (typeof query.addListener === 'function') query.addListener(update)
          return () => {
            if (typeof query.removeEventListener === 'function') query.removeEventListener('change', update)
            else if (typeof query.removeListener === 'function') query.removeListener(update)
          }
        }, [])
        useEffect(() => {
          if (!mobile) setMobileSidebarOpen(false)
        }, [mobile])
        useEffect(() => {
          if (!mobile || workspaceId === '' || tabsWorkspaceId !== workspaceId) return
          if (tabs.length === 0) setMobileSidebarOpen(true)
        }, [mobile, workspaceId, tabsWorkspaceId, tabs.length])
        useEffect(() => {
          if (!mobile || typeof window === 'undefined') return undefined
          const viewport = window.visualViewport
          if (!viewport) return undefined
          let frame = 0
          let basePadding = null
          const update = () => {
            if (frame) cancelAnimationFrame(frame)
            frame = requestAnimationFrame(() => {
              frame = 0
              const panel = panelRef.current
              if (!panel) return
              const active = document.activeElement
              const editing = Boolean(
                active
                && panel.contains(active)
                && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
              )
              if (!editing) {
                if (panel.style.paddingBottom !== '') panel.style.paddingBottom = ''
                basePadding = null
                return
              }
              if (panel.style.paddingBottom === '' || basePadding === null) {
                basePadding = parseFloat(window.getComputedStyle(panel).paddingBottom) || 0
                if (panel.style.paddingBottom !== '') basePadding -= parseFloat(panel.style.paddingBottom) || 0
              }
              const rect = panel.getBoundingClientRect()
              const visibleBottom = (viewport.offsetTop || 0) + viewport.height
              const covered = Math.max(0, Math.ceil(rect.bottom - visibleBottom))
              const maxCovered = Math.max(0, Math.floor(rect.height - basePadding - 220))
              const paddingBottom = Math.min(covered, maxCovered)
              if (paddingBottom > 0) {
                if (panel.style.paddingBottom !== `${basePadding + paddingBottom}px`) {
                  panel.style.paddingBottom = `${basePadding + paddingBottom}px`
                }
              } else {
                if (panel.style.paddingBottom !== '') panel.style.paddingBottom = ''
                basePadding = null
              }
            })
          }
          viewport.addEventListener('resize', update)
          viewport.addEventListener('scroll', update)
          update()
          return () => {
            if (frame) cancelAnimationFrame(frame)
            viewport.removeEventListener('resize', update)
            viewport.removeEventListener('scroll', update)
            const panel = panelRef.current
            if (panel) panel.style.paddingBottom = ''
          }
        }, [mobile])
        const toggleImmersive = useCallback(async () => {
          const panel = panelRef.current
          if (immersive) {
            setImmersive(false)
            if (
              typeof document !== 'undefined'
              && document.fullscreenElement
              && typeof document.exitFullscreen === 'function'
            ) {
              try {
                await document.exitFullscreen()
              } catch {
                // Fullscreen state is best effort.
              }
            }
            return
          }
          setImmersive(true)
          if (mobile && tabs.length === 0) setMobileSidebarOpen(true)
          if (
            typeof document !== 'undefined'
            && panel
            && !document.fullscreenElement
            && typeof panel.requestFullscreen === 'function'
          ) {
            try {
              await panel.requestFullscreen()
            } catch {
              // Keep the in-panel immersive layout when native fullscreen is unavailable.
            }
          }
        }, [immersive, mobile, tabs.length])
        useEffect(() => {
          if (typeof document === 'undefined') return undefined
          const onFullscreenChange = () => {
            if (!document.fullscreenElement) setImmersive(false)
          }
          document.addEventListener('fullscreenchange', onFullscreenChange)
          return () => {
            document.removeEventListener('fullscreenchange', onFullscreenChange)
            const panel = panelRef.current
            if (
              panel
              && document.fullscreenElement === panel
              && typeof document.exitFullscreen === 'function'
            ) {
              try {
                void document.exitFullscreen().catch(() => {})
              } catch {
                // Best effort cleanup.
              }
            }
          }
        }, [])
        useEffect(() => {
          if (!immersive || typeof document === 'undefined') return undefined
          const onKeyDown = (event) => {
            if (
              event.key !== 'Escape'
              || document.fullscreenElement
              || confirmPending
              || dialog !== null
              || menu !== null
              || quickOpen
              || searchOpen
            ) return
            event.preventDefault()
            void toggleImmersive()
          }
          document.addEventListener('keydown', onKeyDown)
          return () => document.removeEventListener('keydown', onKeyDown)
        }, [immersive, toggleImmersive, confirmPending, dialog, menu, quickOpen, searchOpen])
        useEffect(() => {
          if (!immersive || locked || typeof document === 'undefined') return
          const panel = panelRef.current
          if (
            !panel
            || document.fullscreenElement
            || typeof panel.requestFullscreen !== 'function'
          ) return
          try {
            void panel.requestFullscreen().catch(() => {})
          } catch {
            // Native fullscreen may require a fresh user gesture; immersive layout still applies.
          }
        }, [])
        const treeGenRef = useRef(0)
        const tabCounterRef = useRef(0)
        const noticeTimerRef = useRef(null)
        const quickGenRef = useRef(0)
        const fileIndexRef = useRef([])
        const fileIndexWorkspaceRef = useRef('')
        const fileIndexStaleRef = useRef(false)
        const fileIndexLoadedAtRef = useRef(0)
        const fuzzyIndexRef = useRef([])
        const searchGenRef = useRef(0)
        const searchTimerRef = useRef(null)
        const searchAbortRef = useRef(null)
        const dragSourceRef = useRef(null)
        const tRef = useRef(t)
        tRef.current = t

        const loadDir = useCallback(async (dir) => {
          if (workspaceId === '') return
          const gen = treeGenRef.current
          setTree(previous => ({
            ...previous,
            [dir]: { status: 'loading', entries: previous[dir] ? previous[dir].entries : [], error: '' },
          }))
          try {
            const data = await postJson(LIST_ENDPOINT, { ...requestScope, path: dir })
            if (gen !== treeGenRef.current) return undefined
            const entries = Array.isArray(data.entries) ? data.entries : []
            setTree(previous => ({
              ...previous,
              [dir]: { status: 'ready', entries },
            }))
            return entries
          } catch (caught) {
            if (gen !== treeGenRef.current) return undefined
            setTree(previous => ({
              ...previous,
              [dir]: {
                status: 'error',
                entries: previous[dir] ? previous[dir].entries : [],
                error: errorMessage(tRef.current, caught),
              },
            }))
            return undefined
          }
        }, [workspaceId])

        const revealPath = useCallback(async (relativePath) => {
          const parent = parentDirOf(relativePath)
          if (parent === '') {
            const rootNode = treeRef.current['']
            if (rootNode === undefined || rootNode.status === 'error') await loadDir('')
            return
          }
          const ancestors = []
          let current = ''
          for (const part of parent.split('/')) {
            current = current === '' ? part : current + '/' + part
            ancestors.push(current)
          }
          setExpanded(previous => {
            let changed = false
            const next = { ...previous }
            for (const dir of ancestors) {
              if (next[dir] !== true) {
                next[dir] = true
                changed = true
              }
            }
            return changed ? next : previous
          })
          const toLoad = new Set(ancestors.filter((dir) => {
            const node = treeRef.current[dir]
            return node === undefined || node.status === 'error'
          }))
          const rootNode = treeRef.current['']
          if (rootNode === undefined || rootNode.status === 'error') toLoad.add('')
          if (toLoad.size > 0) await Promise.all(Array.from(toLoad, dir => loadDir(dir)))
        }, [loadDir])

        const expandRecursive = async (dir) => {
          if (workspaceId === '') return
          let frontier = [dir]
          const seen = new Set()
          const expand = []
          let entryCount = 0
          while (frontier.length > 0 && expand.length < 1000 && entryCount < 50000) {
            const currentLevel = frontier.slice(0, 1000 - expand.length)
            frontier = frontier.slice(currentLevel.length)
            for (let index = 0; index < currentLevel.length; index += 8) {
              const batch = currentLevel.slice(index, index + 8)
              const results = await Promise.all(batch.map(async (current) => {
                if (seen.has(current)) return { current, entries: undefined }
                seen.add(current)
                const existing = treeRef.current[current]
                const entries = existing && existing.status === 'ready'
                  ? existing.entries
                  : await loadDir(current)
                return { current, entries }
              }))
              for (const { current, entries } of results) {
                if (!Array.isArray(entries) || expand.length >= 1000) continue
                expand.push(current)
                for (const entry of entries) {
                  entryCount += 1
                  if (entryCount >= 50000) break
                  if (entry.type === 'directory' && entry.symlink !== true) {
                    const child = current === '' ? entry.name : current + '/' + entry.name
                    if (!seen.has(child)) frontier.push(child)
                  }
                }
              }
            }
          }
          if (expand.length > 0) {
            setExpanded(previous => {
              const next = { ...previous }
              for (const item of expand) next[item] = true
              return next
            })
          }
        }

        const collapseRecursive = (dir) => {
          if (dir === '') {
            setExpanded({})
            return
          }
          setExpanded(previous => {
            const next = {}
            for (const [key, value] of Object.entries(previous)) {
              if (key === dir || key.startsWith(dir + '/')) continue
              next[key] = value
            }
            return next
          })
        }

        useEffect(() => {
          if (tabsWorkspaceId !== '' && tabsWorkspaceId !== workspaceId) {
            for (const tab of tabsRef.current) {
              if (locked) clearStoredDraft('', tabsWorkspaceId, tab.path)
              else clearStoredDraft(tabsWorkspaceId, '', tab.path)
            }
          }
          treeGenRef.current += 1
          setTree({})
          const stored = workspaceId !== '' ? loadStoredTabs(workspaceId) : { paths: [], active: '' }
          const restoredTabs = []
          for (const filePath of stored.paths) {
            tabCounterRef.current += 1
            restoredTabs.push({ key: `${workspaceId}:${tabCounterRef.current}`, path: filePath })
          }
          const restoredActive = restoredTabs.find(tab => tab.path === stored.active) || restoredTabs[0]
          const restoredExpanded = workspaceId !== '' ? loadStoredExpanded(workspaceId) : {}
          const restoredTreeScroll = workspaceId !== '' ? loadStoredTreeScroll(workspaceId) : 0
          const restoredPriorityDirs = []
          if (restoredActive) {
            const parent = parentDirOf(restoredActive.path)
            if (parent !== '') {
              let current = ''
              for (const part of parent.split('/')) {
                current = current === '' ? part : current + '/' + part
                restoredExpanded[current] = true
                restoredPriorityDirs.push(current)
              }
            }
          }
          setExpanded(restoredExpanded)
          setTabs(restoredTabs)
          tabsRef.current = restoredTabs
          setActiveTabKey(restoredActive ? restoredActive.key : '')
          setTabsWorkspaceId(workspaceId)
          setDirtyMap({})
          dirtyMapRef.current = {}
          setFileClipboard(null)
          setMenu(null)
          setTabMenu(null)
          setDialog(null)
          setQuickOpen(false)
          setQuickQuery('')
          setQuickSelected(0)
          setQuickError('')
          setFileIndex([])
          fileIndexRef.current = []
          fileIndexWorkspaceRef.current = ''
          fileIndexStaleRef.current = false
          fileIndexLoadedAtRef.current = 0
          fuzzyIndexRef.current = []
          quickGenRef.current += 1
          setSearchOpen(false)
          setSearchQuery('')
          setSearchResults([])
          setSearchLoading(false)
          setSearchError('')
          setSearchSelected(0)
          setTreeFilter(workspaceId !== '' ? loadStoredTreeFilter(workspaceId) : '')
          const restoredChatTarget = workspaceId !== '' ? loadStoredChatTarget(workspaceId) : { dir: '', label: '' }
          setChatDir(restoredActive ? parentDirOf(restoredActive.path) : restoredChatTarget.dir)
          setChatLabel(restoredActive ? restoredActive.path : restoredChatTarget.label)
          setAskSessionId(workspaceId !== '' ? (askSessionsRef.current.get(workspaceId) || '') : '')
          setAskTabOpen(false)
          setAskTabActive(false)
          setAskPendingQuote(null)
          askEnsureInFlightRef.current = null
          askRecoveryInFlightRef.current = null
          const emptyTreeSelection = new Set()
          treeSelectionRef.current = emptyTreeSelection
          setTreeSelection(emptyTreeSelection)
          treeAnchorRef.current = null
          visiblePathsRef.current = []
          if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current)
            searchTimerRef.current = null
          }
          if (searchAbortRef.current) {
            searchAbortRef.current.abort()
            searchAbortRef.current = null
          }
          searchGenRef.current += 1
          dragSourceRef.current = null
          setDragTarget(null)
          if (workspaceId !== '') {
            const generation = treeGenRef.current
            const dirs = [...new Set([...restoredPriorityDirs, ...Object.keys(restoredExpanded)])]
            void (async () => {
              await loadDir('')
              for (let index = 0; index < dirs.length; index += 8) {
                if (generation !== treeGenRef.current) return
                await Promise.all(dirs.slice(index, index + 8).map(dir => loadDir(dir)))
              }
              if (generation !== treeGenRef.current) return
              const applyScroll = () => {
                const element = treeElementRef.current
                if (element) element.scrollTop = restoredTreeScroll
              }
              if (typeof requestAnimationFrame === 'function') requestAnimationFrame(applyScroll)
              else applyScroll()
            })()
          }
        }, [workspaceId, loadDir])

        const chatTargetKey = `${workspaceId}\u0000${chatDir}`
        chatTargetKeyRef.current = chatTargetKey
        const chatSessionArchived = chatSessionId !== ''
          && Array.isArray(workspaceSnapshot.archivedSessionIds)
          && workspaceSnapshot.archivedSessionIds.includes(chatSessionId)
        const askSessionArchived = askSessionId !== ''
          && Array.isArray(workspaceSnapshot.archivedSessionIds)
          && workspaceSnapshot.archivedSessionIds.includes(askSessionId)

        useEffect(() => {
          if (workspaceId === '') {
            setChatSessionId('')
            return
          }
          setChatSessionId(chatSessionsRef.current.get(chatTargetKey) || '')
        }, [chatTargetKey, workspaceId])

        useEffect(() => {
          if (locked || workspaceId === '' || tabsWorkspaceId !== workspaceId) return
          try {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(chatTargetStorageKey(workspaceId), JSON.stringify({
                dir: chatDir,
                label: chatLabel,
              }))
            }
          } catch {
            // Storage may be unavailable; the target still applies for this mount.
          }
        }, [locked, workspaceId, tabsWorkspaceId, chatDir, chatLabel])

        const watchExpandedKey = Object.keys(expanded).join('\u0000')

        useEffect(() => {
          if (workspaceId === '' || typeof EventSource === 'undefined') return undefined
          let source = null
          let openTimer = null
          let timer = null
          let closed = false
          const pendingPaths = new Set()
          let refreshAll = false
          const schedule = (changedPath, forceRefreshAll = false) => {
            if (forceRefreshAll) refreshAll = true
            pendingPaths.add(typeof changedPath === 'string' ? changedPath : '')
            if (timer) clearTimeout(timer)
            timer = setTimeout(() => {
              timer = null
              if (closed) return
              const directories = new Set()
              if (refreshAll) {
                for (const dir of Object.keys(treeRef.current)) directories.add(dir)
                refreshAll = false
                pendingPaths.clear()
              } else {
                for (const changedPath of pendingPaths) {
                  const parent = parentDirOf(changedPath)
                  if (treeRef.current[parent] !== undefined) directories.add(parent)
                  if (treeRef.current[changedPath] !== undefined) directories.add(changedPath)
                }
                pendingPaths.clear()
              }
              for (const dir of directories) void loadDir(dir)
            }, 250)
          }
          const connect = () => {
            openTimer = null
            if (closed) return
            try {
              const params = new URLSearchParams(requestScope)
              let added = 0
              for (const dir of Object.keys(expanded)) {
                if (added >= 128) break
                params.append('dir', dir)
                if (params.toString().length > 7000) {
                  params.delete('dir')
                  break
                }
                added += 1
              }
              const url = new URL(`${WATCH_ENDPOINT}?${params.toString()}`, document.baseURI).href
              source = new EventSource(url)
              source.onmessage = (event) => {
                fileIndexStaleRef.current = true
                try {
                  const change = JSON.parse(event.data)
                  const hasPath = Boolean(change && typeof change.path === 'string')
                  const changedPath = hasPath ? change.path : ''
                  schedule(changedPath, !hasPath)
                  if (
                    changedPath !== ''
                    && (chatDirRef.current === changedPath || chatDirRef.current.startsWith(changedPath + '/'))
                  ) {
                    void settleChatDirectory(chatDirRef.current)
                  }
                  if (changedPath === '') return
                  const affected = tabsRef.current.filter(tab => (
                    tab.path === changedPath
                    || (changedPath === ''
                      ? parentDirOf(tab.path) === ''
                      : tab.path.startsWith(changedPath + '/'))
                  ))
                  if (affected.length === 0) return
                  const nextTabs = tabsRef.current.map(tab => (
                    affected.includes(tab)
                      ? { ...tab, externalToken: (tab.externalToken || 0) + 1 }
                      : tab
                  ))
                  tabsRef.current = nextTabs
                  setTabs(nextTabs)
                } catch {
                  schedule('', true)
                }
              }
              source.onerror = () => {
                // EventSource reconnects automatically; keep the current tree.
              }
            } catch {
              // A malformed URL or unavailable EventSource disables live refresh.
            }
          }
          openTimer = setTimeout(connect, 250)
          return () => {
            closed = true
            if (openTimer) clearTimeout(openTimer)
            if (source) source.close()
            if (timer) clearTimeout(timer)
          }
        }, [workspaceId, loadDir, watchExpandedKey, settleChatDirectory])

        useEffect(() => {
          if (workspaceId === '' || tabsWorkspaceId !== workspaceId) return
          try {
            if (typeof window === 'undefined') return
            const activePath = tabs.find(tab => tab.key === activeTabKey)?.path || ''
            window.localStorage.setItem(tabsStorageKey(workspaceId), JSON.stringify({
              paths: tabs.map(tab => tab.path),
              active: activePath,
            }))
          } catch {
            // Storage may be unavailable; tabs still live for this mount.
          }
        }, [workspaceId, tabsWorkspaceId, tabs, activeTabKey])

        useEffect(() => {
          if (workspaceId === '' || tabsWorkspaceId !== workspaceId) return
          try {
            if (typeof window === 'undefined') return
            const paths = Object.keys(expanded)
              .filter(path => path !== '')
              .slice(0, 200)
            window.localStorage.setItem(expandedStorageKey(workspaceId), JSON.stringify({ paths }))
          } catch {
            // Storage may be unavailable; expanded state still lives for this mount.
          }
        }, [workspaceId, tabsWorkspaceId, expanded])

        useEffect(() => () => {
          if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
          if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
          if (searchAbortRef.current) searchAbortRef.current.abort()
        }, [])

        useEffect(() => {
          if (menu === null) return undefined
          const onKeyDown = (event) => {
            if (event.key === 'Escape') setMenu(null)
          }
          window.addEventListener('keydown', onKeyDown)
          return () => window.removeEventListener('keydown', onKeyDown)
        }, [menu])

        useEffect(() => {
          if (tabMenu === null) return undefined
          const onKeyDown = (event) => {
            if (event.key === 'Escape') setTabMenu(null)
          }
          window.addEventListener('keydown', onKeyDown)
          return () => window.removeEventListener('keydown', onKeyDown)
        }, [tabMenu])

        useEffect(() => {
          if (dialog === null) return undefined
          const onKeyDown = (event) => {
            if (event.key === 'Escape') setDialog(null)
          }
          window.addEventListener('keydown', onKeyDown)
          return () => window.removeEventListener('keydown', onKeyDown)
        }, [dialog])

        useEffect(() => {
          if (!quickOpen) return undefined
          const onKeyDown = (event) => {
            if (event.key === 'Escape') setQuickOpen(false)
          }
          window.addEventListener('keydown', onKeyDown)
          return () => window.removeEventListener('keydown', onKeyDown)
        }, [quickOpen])

        useEffect(() => {
          if (!searchOpen) return undefined
          const onKeyDown = (event) => {
            if (event.key === 'Escape') setSearchOpen(false)
          }
          window.addEventListener('keydown', onKeyDown)
          return () => window.removeEventListener('keydown', onKeyDown)
        }, [searchOpen])

        const refreshAfterChatTurn = useCallback(() => {
          fileIndexStaleRef.current = true
          const directories = Object.keys(treeRef.current)
          if (directories.length === 0) {
            if (workspaceId !== '') void loadDir('')
          } else {
            for (const dir of directories) void loadDir(dir)
          }
          const currentTabs = tabsRef.current
          if (currentTabs.length === 0) return
          const nextTabs = currentTabs.map(tab => ({
            ...tab,
            externalToken: (tab.externalToken || 0) + 1,
          }))
          tabsRef.current = nextTabs
          setTabs(nextTabs)
        }, [workspaceId, loadDir])

        const updateTreeFilter = useCallback((value) => {
          setTreeFilter(value)
          try {
            if (typeof window !== 'undefined' && workspaceId !== '') {
              window.localStorage.setItem(treeFilterStorageKey(workspaceId), value)
            }
          } catch {
            // Storage may be unavailable; the filter still applies for this mount.
          }
        }, [workspaceId])

        const toggleDir = useCallback((dir) => {
          const isOpen = expandedRef.current[dir] === true
          setExpanded(previous => {
            const next = { ...previous }
            if (isOpen) delete next[dir]
            else next[dir] = true
            return next
          })
          if (!isOpen) void loadDir(dir)
        }, [loadDir])

        const openFile = useCallback((filePath, line) => {
          if (workspaceId === '') return
          if (mobile) setMobileSidebarOpen(false)
          setChatTabActive(false)
          setAskTabActive(false)
          setChatDir(parentDirOf(filePath))
          setChatLabel(filePath)
          void revealPath(filePath)
          const existing = tabsRef.current.find(tab => tab.path === filePath)
          if (existing) {
            let changed = false
            const nextTabs = tabsRef.current.map(tab => {
              if (tab.key !== existing.key) return tab
              let next = tab
              if (tab.deleted === true) {
                next = { ...next, deleted: false, externalToken: (next.externalToken || 0) + 1 }
                changed = true
              }
              if (line) {
                next = { ...next, line, lineToken: (next.lineToken || 0) + 1 }
                changed = true
              }
              return next
            })
            if (changed) {
              tabsRef.current = nextTabs
              setTabs(nextTabs)
            }
            setActiveTabKey(existing.key)
            return
          }
          tabCounterRef.current += 1
          const key = `${workspaceId}:${tabCounterRef.current}`
          const tab = { key, path: filePath }
          if (line) {
            tab.line = line
            tab.lineToken = 1
          }
          const nextTabs = [...tabsRef.current, tab]
          tabsRef.current = nextTabs
          setTabs(nextTabs)
          setActiveTabKey(key)
        }, [workspaceId, revealPath, mobile])

        const setTabDirty = useCallback((key, dirty) => {
          if (dirtyMapRef.current[key] === dirty) return
          const next = { ...dirtyMapRef.current, [key]: dirty }
          dirtyMapRef.current = next
          setDirtyMap(next)
        }, [])

        const anyDirty = () => Object.values(dirtyMapRef.current).some(Boolean)

        const dirtyTabsUnder = (prefix) => tabsRef.current.filter(tab => (
          prefix === ''
          || tab.path === prefix
          || tab.path.startsWith(prefix + '/')
        ) && dirtyMapRef.current[tab.key] === true)

        const closeTabKeys = useCallback(async (keys) => {
          const targetKeys = new Set(keys)
          const oldTabs = tabsRef.current
          const targets = oldTabs.filter(tab => targetKeys.has(tab.key))
          if (targets.length === 0) return
          if (
            targets.some(tab => dirtyMapRef.current[tab.key] === true)
            && !(await confirmDiscard())
          ) return
          for (const tab of targets) {
            clearStoredDraft(draftScopeWorkspaceId, draftScopeSessionId, tab.path)
          }
          const removedKeys = new Set(targets.map(tab => tab.key))
          const remaining = oldTabs.filter(tab => !removedKeys.has(tab.key))
          const activeIndex = oldTabs.findIndex(tab => tab.key === activeTabKey)
          tabsRef.current = remaining
          setTabs(remaining)
          const nextDirty = { ...dirtyMapRef.current }
          for (const key of removedKeys) delete nextDirty[key]
          dirtyMapRef.current = nextDirty
          setDirtyMap(nextDirty)
          if (removedKeys.has(activeTabKey)) {
            const nextIndex = activeIndex === -1 ? 0 : activeIndex
            const next = remaining[Math.min(nextIndex, remaining.length - 1)]
            setActiveTabKey(next ? next.key : '')
            if (next) {
              setChatDir(parentDirOf(next.path))
              setChatLabel(next.path)
            }
          }
        }, [activeTabKey, confirmDiscard, draftScopeWorkspaceId, draftScopeSessionId])
        const closeTab = useCallback((key) => closeTabKeys([key]), [closeTabKeys])

        const remapTabs = (oldPath, newPath) => {
          const oldTabs = tabsRef.current
          const affected = oldTabs.filter(tab => tab.path === oldPath || tab.path.startsWith(oldPath + '/'))
          if (affected.length === 0) return
          for (const tab of affected) clearStoredDraft(draftScopeWorkspaceId, draftScopeSessionId, tab.path)
          const nextTabs = oldTabs.map(tab => {
            if (tab.path === oldPath) return { ...tab, path: newPath }
            if (tab.path.startsWith(oldPath + '/')) {
              return { ...tab, path: newPath + tab.path.slice(oldPath.length) }
            }
            return tab
          })
          tabsRef.current = nextTabs
          setTabs(nextTabs)
          const nextDirty = { ...dirtyMapRef.current }
          let changed = false
          for (const tab of affected) {
            if (nextDirty[tab.key]) {
              nextDirty[tab.key] = false
              changed = true
            }
          }
          if (changed) {
            dirtyMapRef.current = nextDirty
            setDirtyMap(nextDirty)
          }
        }

        const setTabDeleted = useCallback((key, value) => {
          const oldTabs = tabsRef.current
          let changed = false
          const nextTabs = oldTabs.map(tab => {
            if (tab.key !== key || (tab.deleted === true) === value) return tab
            changed = true
            return { ...tab, deleted: value }
          })
          if (!changed) return
          tabsRef.current = nextTabs
          setTabs(nextTabs)
          if (value) void settleChatDirectory(chatDirRef.current)
        }, [settleChatDirectory])

        const markTabsDeletedUnder = (prefix) => {
          const oldTabs = tabsRef.current
          let changed = false
          const nextTabs = oldTabs.map(tab => {
            if (tab.path !== prefix && !tab.path.startsWith(prefix + '/')) return tab
            if (tab.deleted === true) return tab
            changed = true
            return { ...tab, deleted: true }
          })
          if (!changed) return
          tabsRef.current = nextTabs
          setTabs(nextTabs)
        }

        const selectWorkspace = async (nextId) => {
          if (nextId === workspaceId) return
          if (anyDirty() && !(await confirmDiscard())) return
          setWorkspaceId(nextId)
        }

        const handleAddWorkspace = async () => {
          if (adding || typeof addWorkspace !== 'function') return
          if (anyDirty() && !(await confirmDiscard())) return
          setAdding(true)
          setPanelError('')
          try {
            const created = await addWorkspace()
            if (created && created.workspaceId) setWorkspaceId(created.workspaceId)
          } catch (caught) {
            setPanelError(caught && caught.message ? caught.message : t('panel.addWorkspaceFailed'))
          } finally {
            setAdding(false)
          }
        }

        const createSessionInDir = async (dir) => {
          if (locked || workspaceId === '') return
          if (typeof openSession === 'function' && anyDirty() && !(await confirmDiscard())) return
          setPanelError('')
          try {
            const data = await postJson(SESSION_ENDPOINT, {
              workspaceId,
              path: dir,
              fresh: dir === '',
            })
            const notice = t(data.reused ? 'panel.sessionReused' : 'panel.sessionCreated')
            showNotice(data.title !== '' ? `${notice}: ${data.title}` : notice)
            if (typeof openSession === 'function') {
              try {
                openSession(data.sessionId)
              } catch {
                // The session exists even when navigation is unavailable.
              }
            }
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }
        createSessionInDirRef.current = createSessionInDir

        const ensureChatSession = useCallback(async (fresh = false) => {
          if (locked || workspaceId === '') throw new Error(t('panel.chatUnavailable'))
          const key = `${workspaceId}\u0000${chatDir}`
          if (!fresh) {
            const existing = chatSessionsRef.current.get(key)
            if (existing) return existing
            if (chatEnsureInFlightRef.current) return chatEnsureInFlightRef.current
          }
          const pending = (async () => {
            const data = await postJson(SESSION_ENDPOINT, {
              workspaceId,
              path: chatDir,
              ...(fresh ? { fresh: true } : {}),
            })
            chatSessionsRef.current.set(key, data.sessionId)
            saveStoredChatSessions(chatSessionsRef.current)
            if (sessionsService && typeof sessionsService.refresh === 'function') {
              try {
                await sessionsService.refresh()
              } catch {
                // The prompt call reports an unknown session if the refresh failed.
              }
            }
            if (chatTargetKeyRef.current === key) setChatSessionId(data.sessionId)
            return data.sessionId
          })()
          if (!fresh) chatEnsureInFlightRef.current = pending
          try {
            return await pending
          } finally {
            if (!fresh && chatEnsureInFlightRef.current === pending) chatEnsureInFlightRef.current = null
          }
        }, [locked, workspaceId, chatDir, t, sessionsService])

        const recoverChatSession = useCallback(async (staleSessionId) => {
          if (locked || workspaceId === '' || typeof staleSessionId !== 'string' || staleSessionId === '') return ''
          const key = `${workspaceId}\u0000${chatDir}`
          const mapped = chatSessionsRef.current.get(key)
          if (mapped && mapped !== staleSessionId) {
            if (chatTargetKeyRef.current === key) setChatSessionId(mapped)
            return mapped
          }
          if (chatRecoveryInFlightRef.current) return chatRecoveryInFlightRef.current
          const pending = (async () => {
            chatSessionsRef.current.delete(key)
            saveStoredChatSessions(chatSessionsRef.current)
            if (chatTargetKeyRef.current === key) setChatSessionId('')
            return ensureChatSession(true)
          })()
          chatRecoveryInFlightRef.current = pending
          try {
            return await pending
          } finally {
            if (chatRecoveryInFlightRef.current === pending) chatRecoveryInFlightRef.current = null
          }
        }, [locked, workspaceId, chatDir, ensureChatSession])

        const ensureAskSession = useCallback(async (fresh = false) => {
          if (locked || workspaceId === '') throw new Error(t('panel.chatUnavailable'))
          if (!fresh) {
            const existing = askSessionsRef.current.get(workspaceId) || ''
            if (existing !== '') return existing
            if (askEnsureInFlightRef.current) return askEnsureInFlightRef.current
          }
          const pending = (async () => {
            const data = await postJson(SESSION_ENDPOINT, {
              workspaceId,
              path: chatDir,
              fresh: true,
            })
            askSessionsRef.current.set(workspaceId, data.sessionId)
            saveStoredAskSessions(askSessionsRef.current)
            if (sessionsService && typeof sessionsService.refresh === 'function') {
              try {
                await sessionsService.refresh()
              } catch {
                // The session still works even if the list refresh failed.
              }
            }
            if (askWorkspaceRef.current === workspaceId) setAskSessionId(data.sessionId)
            return data.sessionId
          })()
          askEnsureInFlightRef.current = pending
          try {
            return await pending
          } finally {
            if (askEnsureInFlightRef.current === pending) askEnsureInFlightRef.current = null
          }
        }, [locked, workspaceId, chatDir, t, sessionsService])

        const recoverAskSession = useCallback(async (staleSessionId) => {
          if (locked || workspaceId === '' || typeof staleSessionId !== 'string' || staleSessionId === '') return ''
          const mapped = askSessionsRef.current.get(workspaceId) || ''
          if (mapped !== '' && mapped !== staleSessionId) {
            if (askWorkspaceRef.current === workspaceId) setAskSessionId(mapped)
            return mapped
          }
          if (askRecoveryInFlightRef.current) return askRecoveryInFlightRef.current
          const pending = (async () => {
            askSessionsRef.current.delete(workspaceId)
            saveStoredAskSessions(askSessionsRef.current)
            if (askWorkspaceRef.current === workspaceId) setAskSessionId('')
            return ensureAskSession(true)
          })()
          askRecoveryInFlightRef.current = pending
          try {
            return await pending
          } finally {
            if (askRecoveryInFlightRef.current === pending) askRecoveryInFlightRef.current = null
          }
        }, [locked, workspaceId, ensureAskSession])

        const askAboutSelection = useCallback((payload) => {
          if (locked || workspaceId === '') return
          const external = payload !== null && typeof payload === 'object'
          const selectionText = typeof payload === 'string'
            ? payload
            : (external && typeof payload.text === 'string' ? payload.text : '')
          const sourcePath = external
            ? (typeof payload.path === 'string' && payload.path !== ''
              ? payload.path
              : (typeof payload.absolutePath === 'string' ? payload.absolutePath : ''))
            : (tabsRef.current.find(tab => tab.key === activeTabKey)?.path || '')
          const quote = buildSelectionQuote(selectionText, sourcePath, t)
          if (quote === null) return
          setAskPendingQuote(quote)
          openAskTab()
          setMenu(null)
        }, [locked, workspaceId, activeTabKey, openAskTab, t])

        const handleAskQuoteApplied = useCallback((key) => {
          setAskPendingQuote(previous => previous && previous.key === key ? null : previous)
        }, [])

        useEffect(() => {
          if (locked) return undefined
          const accept = (request) => {
            if (!request || typeof request !== 'object' || typeof request.text !== 'string') return
            setPendingExternalAsk(request)
          }
          const dispose = registerSelectionAskListener(accept)
          const queued = takePendingSelectionAsks()
          if (queued.length > 0) accept(queued[queued.length - 1])
          return dispose
        }, [locked])

        useEffect(() => {
          if (pendingExternalAsk === null || locked) return
          const request = pendingExternalAsk
          const requestedWorkspaceId = typeof request.workspaceId === 'string' ? request.workspaceId : ''
          const switchable = requestedWorkspaceId !== ''
            && workspaces.some(workspace => workspace.workspaceId === requestedWorkspaceId)
          if (switchable && workspaceId !== requestedWorkspaceId) {
            setWorkspaceId(requestedWorkspaceId)
            return
          }
          if (tabsWorkspaceId !== workspaceId) return
          setPendingExternalAsk(null)
          if (typeof request.path === 'string' && request.path !== '') {
            setChatDir(parentDirOf(request.path))
            setChatLabel(request.path)
          }
          askAboutSelection(request)
        }, [pendingExternalAsk, locked, workspaceId, workspaces, tabsWorkspaceId, askAboutSelection])

        const openChatSessionDetail = useCallback(async () => {
          if (typeof openSession !== 'function') return
          if (typeof anyDirty === 'function' && anyDirty() && typeof confirmDiscard === 'function' && !(await confirmDiscard())) return
          try {
            let targetSessionId = chatSessionId
            if (targetSessionId === '') targetSessionId = await ensureChatSession()
            if (targetSessionId !== '') openSession(targetSessionId)
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }, [openSession, anyDirty, confirmDiscard, chatSessionId, ensureChatSession, t])

        const showNotice = (text) => {
          setPanelNotice(text)
          if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
          noticeTimerRef.current = setTimeout(() => {
            noticeTimerRef.current = null
            setPanelNotice('')
          }, 2000)
        }

        const addSelectedToTasks = async (menuPath) => {
          const tasksService = typeof getDshTasks === 'function' ? getDshTasks() : undefined
          if (!tasksService || typeof tasksService.addTodo !== 'function') return
          const selection = treeSelectionRef.current
          const rawPaths = menuPath !== '' && selection.has(menuPath) && selection.size > 1
            ? Array.from(selection)
            : [menuPath]
          const targets = selectionRoots(rawPaths).filter(path => path !== '')
          if (targets.length === 0) return
          let added = 0
          try {
            for (const target of targets) {
              const absolutePath = joinWorkspacePath(rootPath, target)
              const parent = parentDirOf(target)
              await tasksService.addTodo({
                title: target,
                note: absolutePath,
                cwd: parent === '' ? rootPath : joinWorkspacePath(rootPath, parent),
                sessionId: lockedSessionId || undefined,
                source: 'right-click',
              })
              added += 1
            }
            showNotice(added > 1 ? t('panel.addTodoAddedMany', { count: added }) : t('panel.addTodoAdded'))
          } catch (caught) {
            setPanelError(t('panel.addTodoFailed', { message: errorMessage(t, caught) }))
          }
        }

        const openUploadPicker = (kind, dir) => {
          if (uploading || workspaceId === '') return
          uploadTargetDirRef.current = dir
          const input = kind === 'folder' ? folderUploadInputRef.current : fileUploadInputRef.current
          if (!input) return
          input.value = ''
          input.click()
        }

        const uploadTargetEntries = async (entries, dir) => {
          if (uploading || workspaceId === '' || entries.length === 0) return
          setUploading(true)
          setPanelError('')
          try {
            let uploaded = 0
            for (const entry of entries) {
              const relativePath = String(entry.relativePath || entry.file.name).replace(/\\/g, '/').replace(/^\/+/, '')
              if (relativePath === '' || relativePath.split('/').some(part => part === '' || part === '.' || part === '..')) {
                continue
              }
              const destination = dir === '' ? relativePath : `${dir}/${relativePath}`
              const params = new URLSearchParams(requestScope)
              params.set('path', destination)
              showNotice(`${t('panel.uploading')} ${uploaded + 1}/${entries.length}`)
              await postBinaryFile(`${UPLOAD_ENDPOINT}?${params.toString()}`, entry.file)
              uploaded += 1
            }
            fileIndexStaleRef.current = true
            const topDirs = new Set()
            for (const entry of entries) {
              const relativePath = String(entry.relativePath || entry.file.name).replace(/\\/g, '/').replace(/^\/+/, '')
              const first = relativePath.split('/')[0]
              if (relativePath.includes('/') && first !== '') {
                topDirs.add(dir === '' ? first : `${dir}/${first}`)
              }
            }
            if (topDirs.size > 0) {
              setExpanded((previous) => {
                const next = { ...previous }
                for (const topDir of topDirs) next[topDir] = true
                return next
              })
            }
            await loadDir(dir)
            for (const topDir of topDirs) await loadDir(topDir)
            showNotice(`${t('panel.uploaded')} ${uploaded}`)
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          } finally {
            setUploading(false)
          }
        }

        const uploadInputEntries = (files) => Array.from(files || []).map(file => ({
          file,
          relativePath: file.webkitRelativePath && file.webkitRelativePath !== ''
            ? file.webkitRelativePath
            : file.name,
        }))

        const handleUploadInputChange = (event) => {
          const files = Array.from(event.target.files || [])
          event.target.value = ''
          if (files.length === 0) return
          void uploadTargetEntries(uploadInputEntries(files), uploadTargetDirRef.current)
        }

        const collectDroppedEntry = async (entry, prefix, entries) => {
          if (!entry) return
          if (entry.isFile) {
            try {
              const file = await new Promise((resolve, reject) => entry.file(resolve, reject))
              entries.push({ file, relativePath: prefix + entry.name })
            } catch {
              // Skip unreadable dropped entries.
            }
            return
          }
          if (!entry.isDirectory) return
          try {
            const reader = entry.createReader()
            const children = []
            while (true) {
              const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject))
              if (!batch || batch.length === 0) break
              children.push(...batch)
            }
            for (const child of children) await collectDroppedEntry(child, prefix + entry.name + '/', entries)
          } catch {
            // Skip directories that cannot be read.
          }
        }

        const uploadDroppedFiles = async (dataTransfer, dir) => {
          if (uploading || workspaceId === '' || !dataTransfer) return
          const entries = []
          try {
            const items = dataTransfer.items ? Array.from(dataTransfer.items) : []
            for (const item of items) {
              if (!item || item.kind !== 'file' || typeof item.webkitGetAsEntry !== 'function') continue
              const entry = item.webkitGetAsEntry()
              if (entry) await collectDroppedEntry(entry, '', entries)
            }
          } catch {
            // Fall back to DataTransfer.files below.
          }
          if (entries.length === 0) {
            const files = dataTransfer.files ? Array.from(dataTransfer.files) : []
            for (const file of files) entries.push({ file, relativePath: file.name })
          }
          await uploadTargetEntries(entries, dir)
        }

        const downloadTarget = (relativePath) => {
          if (workspaceId === '') return
          try {
            const params = new URLSearchParams(requestScope)
            params.set('path', relativePath)
            const anchor = document.createElement('a')
            anchor.href = `${DOWNLOAD_ENDPOINT}?${params.toString()}`
            anchor.rel = 'noopener'
            anchor.style.display = 'none'
            document.body.appendChild(anchor)
            anchor.click()
            anchor.remove()
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }

        const openInBrowser = (relativePath) => {
          if (relativePath === '' || rootPath === '') return
          try {
            if (/\.(md|markdown)$/i.test(relativePath)) {
              const preview = [...document.querySelectorAll('.dsh-files-md')].find(element => (
                element.getAttribute('data-file-path') === relativePath
                && element.getBoundingClientRect().width > 0
              ))
              if (preview) {
                if (!openHtmlInBrowser(standaloneMarkdownHtml(preview, relativePath))) {
                  throw new Error('Unable to open the rendered Markdown preview.')
                }
                return
              }
            }
            const absolutePath = joinWorkspacePath(rootPath, relativePath)
            const params = new URLSearchParams({ path: absolutePath, v: String(Date.now()) })
            const anchor = document.createElement('a')
            anchor.href = new URL(`api/file?${params.toString()}`, document.baseURI).href
            anchor.target = '_blank'
            anchor.rel = 'noopener noreferrer'
            anchor.style.display = 'none'
            document.body.appendChild(anchor)
            anchor.click()
            anchor.remove()
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }

        const openMenu = useCallback((event, targetPath, kind) => {
          event.preventDefault()
          event.stopPropagation()
          let selectedTargets = []
          if (targetPath !== '') {
            const selection = treeSelectionRef.current
            if (!selection.has(targetPath)) {
              const single = new Set([targetPath])
              treeSelectionRef.current = single
              setTreeSelection(single)
              treeAnchorRef.current = targetPath
              selectedTargets = [targetPath]
            } else if (treeAnchorRef.current === null) {
              treeAnchorRef.current = targetPath
              selectedTargets = selection.size > 1
                ? selectionRoots(Array.from(selection))
                : [targetPath]
            } else {
              selectedTargets = selection.size > 1
                ? selectionRoots(Array.from(selection))
                : [targetPath]
            }
          }
          const width = 220
          const height = kind === 'file' ? 410 : 470
          const viewWidth = typeof window !== 'undefined' ? window.innerWidth : 0
          const viewHeight = typeof window !== 'undefined' ? window.innerHeight : 0
          setMenu({
            x: Math.min(event.clientX, Math.max(8, viewWidth - width - 8)),
            y: Math.min(event.clientY, Math.max(8, viewHeight - height - 8)),
            path: targetPath,
            kind,
            targets: selectedTargets,
          })
        }, [])

        const openNewMenu = useCallback((event) => {
          event.preventDefault()
          event.stopPropagation()
          const rect = event.currentTarget.getBoundingClientRect()
          const width = 220
          const height = 96
          const viewWidth = typeof window !== 'undefined' ? window.innerWidth : 0
          const viewHeight = typeof window !== 'undefined' ? window.innerHeight : 0
          setMenu({
            x: Math.min(rect.left, Math.max(8, viewWidth - width - 8)),
            y: Math.min(rect.bottom + 4, Math.max(8, viewHeight - height - 8)),
            path: '',
            kind: 'new',
          })
        }, [])

        const remapTreeSelection = (oldPath, newPath) => {
          const previous = treeSelectionRef.current
          if (previous.size === 0) return
          const next = new Set()
          for (const selected of previous) {
            if (selected === oldPath) next.add(newPath)
            else if (selected.startsWith(oldPath + '/')) next.add(newPath + selected.slice(oldPath.length))
            else next.add(selected)
          }
          treeSelectionRef.current = next
          setTreeSelection(next)
        }

        const copyPath = async (relativePath, absolute) => {
          const selection = treeSelectionRef.current
          const paths = relativePath !== '' && selection.has(relativePath) && selection.size > 1
            ? selectionRoots(Array.from(selection))
            : [relativePath]
          const text = paths
            .map(path => (absolute ? joinWorkspacePath(rootPath, path) : path))
            .join('\n')
          try {
            if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
              throw new Error('clipboard unavailable')
            }
            await navigator.clipboard.writeText(text)
            showNotice(t('panel.copied'))
          } catch {
            setPanelError(t('panel.copyFailed'))
          }
        }

        const setClipboard = (mode, targetPath) => {
          const selection = treeSelectionRef.current
          const paths = targetPath !== '' && selection.has(targetPath) && selection.size > 1
            ? selectionRoots(Array.from(selection))
            : [targetPath]
          setFileClipboard({ workspaceId, paths, mode })
          showNotice(mode === 'cut' ? t('panel.cut') : t('panel.copy'))
        }

        const performRename = async (targetPath, nextName) => {
          if (workspaceId === '') return
          const currentName = baseNameOf(targetPath)
          if (nextName === '' || nextName === currentName) return
          if (nextName === '.' || nextName === '..' || nextName.includes('/') || nextName.includes('\\')) {
            setPanelError(t('panel.invalidName'))
            return
          }
          const affected = tabsRef.current.filter(tab => tab.path === targetPath || tab.path.startsWith(targetPath + '/'))
          if (affected.some(tab => dirtyMapRef.current[tab.key]) && !(await confirmDiscard())) return
          const dir = parentDirOf(targetPath)
          const toPath = dir === '' ? nextName : dir + '/' + nextName
          setPanelError('')
          try {
            await postJson(RENAME_ENDPOINT, { ...requestScope, from: targetPath, to: toPath })
            remapTabs(targetPath, toPath)
            remapTreeSelection(targetPath, toPath)
            setTree(previous => remapPathKeys(previous, targetPath, toPath))
            setExpanded(previous => remapPathKeys(previous, targetPath, toPath))
            await loadDir(dir)
            await revealPath(toPath)
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }

        const performDelete = async (targetPath, selectedTargets = null) => {
          if (workspaceId === '') return
          const selection = treeSelectionRef.current
          const targets = Array.isArray(selectedTargets) && selectedTargets.length > 0
            ? selectedTargets
            : targetPath !== '' && selection.has(targetPath) && selection.size > 1
              ? selectionRoots(Array.from(selection))
              : [targetPath]
          if (targets.length === 0) return
          const prompt = targets.length > 1
            ? t('panel.deleteConfirmMany').replace('{count}', String(targets.length))
            : t('panel.deleteConfirmOne').replace('{name}', baseNameOf(targets[0]))
          if (!(await askConfirm(prompt, {
            title: t('panel.delete'),
            confirmLabel: t('panel.delete'),
            danger: true,
          }))) return
          setPanelError('')
          let trashedCount = 0
          let deletedCount = 0
          const removedTargets = []
          for (const target of targets) {
            try {
              const data = await postJson(DELETE_ENDPOINT, { ...requestScope, path: target })
              markTabsDeletedUnder(target)
              removedTargets.push(target)
              if (data && data.trashed) trashedCount += 1
              else deletedCount += 1
            } catch (caught) {
              setPanelError(errorMessage(t, caught))
            }
          }
          const directories = new Set(targets.map(parentDirOf))
          for (const directory of directories) await loadDir(directory)
          if (removedTargets.length > 0) {
            setExpanded(previous => {
              let changed = false
              const next = {}
              for (const [dir, open] of Object.entries(previous)) {
                if (removedTargets.some(target => dir === target || dir.startsWith(target + '/'))) {
                  changed = true
                  continue
                }
                next[dir] = open
              }
              return changed ? next : previous
            })
            void settleChatDirectory(chatDirRef.current)
            const nextSelection = new Set()
            for (const selected of treeSelectionRef.current) {
              if (!removedTargets.some(target => selected === target || selected.startsWith(target + '/'))) {
                nextSelection.add(selected)
              }
            }
            treeSelectionRef.current = nextSelection
            setTreeSelection(nextSelection)
            showNotice(trashedCount === removedTargets.length ? t('panel.movedToTrash') : t('panel.deleted'))
          }
        }

        const performCreateFile = async (dir, name) => {
          if (workspaceId === '') return
          const normalized = normalizeCreateName(name)
          if (normalized === null) {
            setPanelError(t('panel.invalidName'))
            return
          }
          const filePath = dir === '' ? normalized : dir + '/' + normalized
          setPanelError('')
          try {
            await postJson(CREATE_ENDPOINT, { ...requestScope, path: filePath, content: '' })
            await revealPath(filePath)
            openFile(filePath)
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }

        const performCreateFolder = async (dir, name) => {
          if (workspaceId === '') return
          const normalized = normalizeCreateName(name)
          if (normalized === null) {
            setPanelError(t('panel.invalidName'))
            return
          }
          const folderPath = dir === '' ? normalized : dir + '/' + normalized
          setPanelError('')
          try {
            await postJson(MKDIR_ENDPOINT, { ...requestScope, path: folderPath })
            await revealPath(folderPath)
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }

        const performPaste = async (dir) => {
          if (workspaceId === '' || fileClipboard === null || fileClipboard.workspaceId !== workspaceId) return
          const mode = fileClipboard.mode
          const rawPaths = Array.isArray(fileClipboard.paths)
            ? fileClipboard.paths
            : (typeof fileClipboard.path === 'string' ? [fileClipboard.path] : [])
          const sources = selectionRoots(rawPaths)
          if (sources.length === 0) return
          setPanelError('')
          let movedCount = 0
          let copiedCount = 0
          let lastPath = ''
          const sourceDirs = new Set()
          try {
            for (const source of sources) {
              if (dir === source || dir.startsWith(source + '/')) {
                setPanelError(t('panel.invalidPaste'))
                continue
              }
              const targetPath = dir === '' ? baseNameOf(source) : dir + '/' + baseNameOf(source)
              if (mode === 'cut' && targetPath === source) continue
              if (mode === 'cut') {
                const affected = dirtyTabsUnder(source)
                if (affected.length > 0 && !(await confirmDiscard())) continue
                await postJson(RENAME_ENDPOINT, { ...requestScope, from: source, to: targetPath })
                remapTabs(source, targetPath)
                remapTreeSelection(source, targetPath)
                setTree(previous => remapPathKeys(previous, source, targetPath))
                setExpanded(previous => remapPathKeys(previous, source, targetPath))
                sourceDirs.add(parentDirOf(source))
                movedCount += 1
                lastPath = targetPath
              } else {
                const data = await postJson(COPY_ENDPOINT, { ...requestScope, from: source, to: targetPath })
                lastPath = data && typeof data.to === 'string' ? data.to : targetPath
                copiedCount += 1
              }
              await revealPath(lastPath)
            }
            if (mode === 'cut') {
              if (movedCount === sources.length) setFileClipboard(null)
              for (const fromDir of sourceDirs) {
                if (fromDir !== dir) await loadDir(fromDir)
              }
              if (movedCount > 0) {
                showNotice(movedCount > 1
                  ? `${t('panel.movedAs')} ${movedCount}`
                  : `${t('panel.movedAs')} ${baseNameOf(lastPath)}`)
              }
            } else if (copiedCount > 0) {
              showNotice(copiedCount > 1
                ? `${t('panel.copiedAs')} ${copiedCount}`
                : `${t('panel.copiedAs')} ${baseNameOf(lastPath)}`)
            } else {
              // Nothing was copied.
            }
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }

        const performMove = async (sourcePaths, dir) => {
          if (workspaceId === '') return
          const rawPaths = Array.isArray(sourcePaths) ? sourcePaths : [sourcePaths]
          const sources = selectionRoots(rawPaths)
          if (sources.length === 0) return
          setPanelError('')
          const sourceDirs = new Set()
          let movedCount = 0
          try {
            for (const source of sources) {
              if (dir === source || dir.startsWith(source + '/')) {
                setPanelError(t('panel.invalidPaste'))
                continue
              }
              const targetPath = dir === '' ? baseNameOf(source) : dir + '/' + baseNameOf(source)
              if (targetPath === source) continue
              const affected = dirtyTabsUnder(source)
              if (affected.length > 0 && !(await confirmDiscard())) continue
              await postJson(RENAME_ENDPOINT, { ...requestScope, from: source, to: targetPath })
              remapTabs(source, targetPath)
              setTree(previous => remapPathKeys(previous, source, targetPath))
              setExpanded(previous => remapPathKeys(previous, source, targetPath))
              remapTreeSelection(source, targetPath)
              sourceDirs.add(parentDirOf(source))
              movedCount += 1
              await revealPath(targetPath)
            }
            for (const fromDir of sourceDirs) {
              if (fromDir !== dir) await loadDir(fromDir)
            }
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }
        performMoveRef.current = performMove

        const canDropInto = useCallback((dir) => {
          const source = dragSourceRef.current
          if (!source) return false
          const paths = Array.isArray(source.paths) ? source.paths : [source.path]
          return paths.every(path => !(dir === path || dir.startsWith(path + '/')))
        }, [])

        const handleDragStart = useCallback((event, path) => {
          const selection = treeSelectionRef.current
          const paths = path !== '' && selection.has(path) && selection.size > 1
            ? selectionRoots(Array.from(selection))
            : [path]
          dragSourceRef.current = { paths }
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', paths.join('\n'))
          }
        }, [])

        const handleDragEnd = useCallback(() => {
          dragSourceRef.current = null
          dragTargetRef.current = null
          setDragTarget(null)
        }, [])

        const handleDragOver = useCallback((event, dir) => {
          const externalFiles = Boolean(
            event.dataTransfer
            && Array.from(event.dataTransfer.types || []).includes('Files')
          )
          if (externalFiles) {
            event.preventDefault()
            event.stopPropagation()
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
            if (dragTargetRef.current !== dir) {
              dragTargetRef.current = dir
              setDragTarget(dir)
            }
            return
          }
          if (!canDropInto(dir)) return
          event.preventDefault()
          event.stopPropagation()
          if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
          if (dragTargetRef.current !== dir) {
            dragTargetRef.current = dir
            setDragTarget(dir)
          }
        }, [canDropInto])

        const handleDrop = useCallback((event, dir) => {
          event.preventDefault()
          event.stopPropagation()
          const externalFiles = Boolean(
            event.dataTransfer
            && Array.from(event.dataTransfer.types || []).includes('Files')
          )
          const source = dragSourceRef.current
          if (externalFiles && !source) {
            dragTargetRef.current = null
            setDragTarget(null)
            void uploadDroppedFiles(event.dataTransfer, dir)
            return
          }
          const allowed = canDropInto(dir)
          dragSourceRef.current = null
          dragTargetRef.current = null
          setDragTarget(null)
          if (!source || !allowed) return
          void performMoveRef.current(source.paths, dir)
        }, [canDropInto, uploadDroppedFiles])

        const handleTreeRowClick = useCallback((event, path, kind) => {
          if (typeof event.button === 'number' && event.button !== 0) return
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault()
            event.stopPropagation()
            const next = new Set(treeSelectionRef.current)
            if (next.has(path)) next.delete(path)
            else next.add(path)
            treeSelectionRef.current = next
            setTreeSelection(next)
            treeAnchorRef.current = path
            return
          }
          if (event.shiftKey) {
            event.preventDefault()
            event.stopPropagation()
            const anchor = treeAnchorRef.current
            const visible = visiblePathsRef.current
            const start = anchor ? visible.indexOf(anchor) : -1
            const end = visible.indexOf(path)
            if (start !== -1 && end !== -1) {
              const [low, high] = start < end ? [start, end] : [end, start]
              const next = new Set(visible.slice(low, high + 1))
              treeSelectionRef.current = next
              setTreeSelection(next)
              return
            }
          }
          const single = new Set([path])
          treeSelectionRef.current = single
          setTreeSelection(single)
          treeAnchorRef.current = path
          if (kind === 'directory') {
            setChatDir(path)
            setChatLabel(path)
            toggleDir(path)
          } else {
            openFile(path)
          }
        }, [toggleDir, openFile])

        const openRenameDialog = (targetPath) => {
          setDialog({
            kind: 'rename',
            targetPath,
            dir: parentDirOf(targetPath),
            value: baseNameOf(targetPath),
            error: '',
          })
        }

        const openNewFileDialog = (dir) => {
          setDialog({ kind: 'new-file', dir, targetPath: '', value: '', error: '' })
        }

        const openNewFolderDialog = (dir) => {
          setDialog({ kind: 'new-folder', dir, targetPath: '', value: '', error: '' })
        }

        const submitDialog = async () => {
          if (dialog === null) return
          const current = dialog
          const name = current.kind === 'rename'
            ? current.value.trim()
            : normalizeCreateName(current.value)
          if (
            name === null
            || name === ''
            || name === '.'
            || name === '..'
            || (current.kind === 'rename' && (name.includes('/') || name.includes('\\')))
          ) {
            setDialog(previous => (previous ? { ...previous, error: t('panel.invalidName') } : previous))
            return
          }
          setDialog(null)
          if (current.kind === 'rename') await performRename(current.targetPath, name)
          else if (current.kind === 'new-folder') await performCreateFolder(current.dir, name)
          else await performCreateFile(current.dir, name)
        }

        const openQuickOpen = useCallback(() => {
          if (workspaceId === '') return
          setQuickOpen(true)
          setQuickQuery('')
          setQuickSelected(0)
          setQuickError('')
          const cached = fileIndexWorkspaceRef.current === workspaceId ? fileIndexRef.current : null
          if (cached !== null) {
            setFileIndex(cached)
            setQuickLoading(false)
          } else {
            setQuickLoading(true)
          }
          if (
            cached !== null
            && !fileIndexStaleRef.current
            && Date.now() - fileIndexLoadedAtRef.current < 15000
          ) return
          const gen = ++quickGenRef.current
          postJson(FILES_ENDPOINT, requestScope).then((data) => {
            if (gen !== quickGenRef.current) return
            const files = Array.isArray(data.files) ? data.files.filter(path => typeof path === 'string') : []
            fileIndexRef.current = files
            fileIndexWorkspaceRef.current = workspaceId
            fileIndexStaleRef.current = false
            fileIndexLoadedAtRef.current = Date.now()
            fuzzyIndexRef.current = prepareFuzzyIndex(files)
            setFileIndex(files)
            setQuickLoading(false)
          }).catch((caught) => {
            if (gen !== quickGenRef.current) return
            if (cached === null) setQuickError(errorMessage(t, caught))
            setQuickLoading(false)
          })
        }, [workspaceId, t])

        const deferredQuickQuery = useDeferredValue(quickQuery)
        const quickResults = useMemo(() => {
          const needle = normalizeFuzzyQuery(deferredQuickQuery)
          if (needle.length === 0) return fileIndex.slice(0, 200)
          const scored = []
          for (const entry of fuzzyIndexRef.current) {
            const score = fuzzyScore(needle, entry)
            if (score !== null) scored.push({ path: entry.path, score })
          }
          scored.sort((left, right) => right.score - left.score || naturalCompare(left.path, right.path))
          return scored.slice(0, 200).map(item => item.path)
        }, [fileIndex, deferredQuickQuery])

        const performProjectSearch = async (value) => {
          if (workspaceId === '') return
          const query = value.trim()
          if (query === '') return
          if (searchAbortRef.current) searchAbortRef.current.abort()
          const controller = new AbortController()
          searchAbortRef.current = controller
          const gen = ++searchGenRef.current
          setSearchLoading(true)
          setSearchError('')
          try {
            const data = await postJson(SEARCH_ENDPOINT, {
              ...requestScope,
              query,
              caseSensitive: searchCaseSensitive,
              wholeWord: searchWholeWord,
              regex: searchRegex,
              include: searchInclude,
              exclude: searchExclude,
              includeIgnored: searchIncludeIgnored,
            }, controller.signal)
            if (gen !== searchGenRef.current) return
            setSearchResults(Array.isArray(data.matches) ? data.matches : [])
            setSearchSelected(0)
          } catch (caught) {
            if (caught?.name === 'AbortError' || controller.signal.aborted) return
            if (gen !== searchGenRef.current) return
            setSearchError(errorMessage(t, caught))
            setSearchResults([])
          } finally {
            if (gen === searchGenRef.current) setSearchLoading(false)
          }
        }

        const performProjectReplace = async () => {
          if (workspaceId === '' || searchQuery.trim() === '' || searchReplacing) return
          if (!(await askConfirm(t('panel.replaceAllConfirm'), {
            title: t('panel.replaceAll'),
            confirmLabel: t('panel.replace'),
            confirmTitle: t('panel.replaceAll'),
          }))) return
          setSearchReplacing(true)
          setSearchError('')
          try {
            const data = await postJson(REPLACE_ENDPOINT, {
              ...requestScope,
              query: searchQuery.trim(),
              replacement: searchReplace,
              caseSensitive: searchCaseSensitive,
              wholeWord: searchWholeWord,
              regex: searchRegex,
              include: searchInclude,
              exclude: searchExclude,
              includeIgnored: searchIncludeIgnored,
            })
            const replaced = data && typeof data.replacements === 'number' ? data.replacements : 0
            const skipped = data && Array.isArray(data.skipped) ? data.skipped.length : 0
            showNotice(skipped > 0
              ? `${t('panel.replaced')} ${replaced} · ${t('panel.replaceSkipped')} ${skipped}`
              : `${t('panel.replaced')} ${replaced}`)
            await performProjectSearch(searchQuery)
          } catch (caught) {
            setSearchError(errorMessage(t, caught))
          } finally {
            setSearchReplacing(false)
          }
        }

        const scheduleProjectSearch = (value) => {
          setSearchQuery(value)
          setSearchSelected(0)
          if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current)
            searchTimerRef.current = null
          }
          if (value.trim() === '') {
            if (searchAbortRef.current) {
              searchAbortRef.current.abort()
              searchAbortRef.current = null
            }
            searchGenRef.current += 1
            setSearchResults([])
            setSearchLoading(false)
            setSearchError('')
            return
          }
          searchTimerRef.current = setTimeout(() => {
            searchTimerRef.current = null
            void performProjectSearch(value)
          }, 250)
        }

        useEffect(() => {
          if (!searchOpen || searchQuery.trim() === '') return
          scheduleProjectSearch(searchQuery)
        }, [searchCaseSensitive, searchWholeWord, searchRegex, searchInclude, searchExclude, searchIncludeIgnored])

        const openProjectSearch = () => {
          if (workspaceId === '') return
          setSearchOpen(true)
          setSearchSelected(0)
          setSearchError('')
          if (searchQuery.trim() !== '') void performProjectSearch(searchQuery)
        }
        openProjectSearchRef.current = openProjectSearch
        const stableOpenProjectSearch = useCallback(() => {
          openProjectSearchRef.current?.()
        }, [])

        const closeProjectSearch = () => {
          setSearchOpen(false)
          if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current)
            searchTimerRef.current = null
          }
          if (searchAbortRef.current) {
            searchAbortRef.current.abort()
            searchAbortRef.current = null
          }
        }

        const openSearchMatch = (match) => {
          closeProjectSearch()
          openFile(match.path, match.line)
        }

        const activeTab = tabs.find(tab => tab.key === activeTabKey) || null
        const activePath = activeTab ? activeTab.path : ''
        const openInFileManager = async (relativePath) => {
          if (workspaceId === '') return
          setPanelError('')
          try {
            await postJson(REVEAL_ENDPOINT, { ...requestScope, path: relativePath })
          } catch (caught) {
            setPanelError(errorMessage(t, caught))
          }
        }
        const rows = useMemo(() => {
        const filterText = treeFilter.trim().toLowerCase()
        const filterActive = filterText !== ''
        const matchesFilterName = name => !filterActive || name.toLowerCase().includes(filterText)
        const filterMatchCache = new Map()
        const directoryHasMatch = (dir) => {
          if (!filterActive) return true
          if (filterMatchCache.has(dir)) return filterMatchCache.get(dir)
          let found = false
          const node = tree[dir]
          if (node && Array.isArray(node.entries)) {
            for (const entry of node.entries) {
              if (matchesFilterName(entry.name)) {
                found = true
                break
              }
              if (entry.type === 'directory') {
                const child = dir === '' ? entry.name : dir + '/' + entry.name
                if (expanded[child] === true && directoryHasMatch(child)) {
                  found = true
                  break
                }
              }
            }
          }
          filterMatchCache.set(dir, found)
          return found
        }

        const visibleEntries = (node) => {
          const entries = node.entries || []
          let sorted = sortedEntriesCache.get(entries)
          if (sorted === undefined) {
            sorted = entries
              .slice()
              .sort((left, right) => {
                const leftDir = left.type === 'directory' ? 0 : 1
                const rightDir = right.type === 'directory' ? 0 : 1
                return leftDir - rightDir || naturalCompare(left.name, right.name)
              })
            sortedEntriesCache.set(entries, sorted)
          }
          return sorted
        }

        const rows = []
        const visiblePaths = []
        const appendDir = (dir, depth) => {
          const node = tree[dir]
          if (node === undefined) {
            rows.push(h('div', {
              key: 'loading:' + dir,
              className: 'dsh-files-tree-status',
              style: { paddingLeft: 26 + depth * 14 },
            }, t('panel.loadingDir')))
            return
          }
          if (node.status === 'error') {
            rows.push(h('div', {
              key: 'error:' + dir,
              className: 'dsh-files-tree-status',
              style: { paddingLeft: 26 + depth * 14 },
              role: 'status',
            }, [
              h('span', { key: 'text' }, node.error || t('panel.dirError')),
              h('button', {
                key: 'retry',
                type: 'button',
                onClick: (event) => {
                  event.stopPropagation()
                  void loadDir(dir)
                },
              }, t('retry')),
            ]))
          }
          let entries = visibleEntries(node)
          entries = entries.filter(entry => !isAtomicTempName(entry.name))
          if (dir === '' && !showRecycleBin) {
            entries = entries.filter(entry => entry.name !== '.recycle')
          }
          if (entries.length === 0) {
            if (node.status === 'loading') {
              rows.push(h('div', {
                key: 'loading-entries:' + dir,
                className: 'dsh-files-tree-status',
                style: { paddingLeft: 26 + depth * 14 },
              }, t('panel.loadingDir')))
            } else if (node.status === 'ready') {
              rows.push(h('div', {
                key: 'empty:' + dir,
                className: 'dsh-files-tree-status',
                style: { paddingLeft: 26 + depth * 14 },
              }, t('panel.emptyDir')))
            }
            return
          }
          for (const entry of entries) {
            const childPath = dir === '' ? entry.name : dir + '/' + entry.name
            if (entry.type === 'directory') {
              const rowPath = childPath
              const rowLabel = entry.name
              const isOpen = expanded[rowPath] === true
              if (filterActive && !matchesFilterName(entry.name) && !(isOpen && directoryHasMatch(childPath))) {
                continue
              }
              visiblePaths.push(rowPath)
              rows.push(h('div', {
                key: 'dir:' + childPath,
                role: 'button',
                tabIndex: 0,
                className: 'dsh-files-tree-row',
                'data-kind': 'directory',
                'data-selected': treeSelection.has(rowPath) ? 'true' : undefined,
                'aria-expanded': isOpen,
                draggable: true,
                'data-drop-target': dragTarget === rowPath ? 'true' : undefined,
                style: { paddingLeft: 8 + depth * 14 },
                title: rowPath,
                onClick: event => handleTreeRowClick(event, rowPath, 'directory'),
                onKeyDown: (event) => {
                  if (event.target !== event.currentTarget) return
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    handleTreeRowClick(event, rowPath, 'directory')
                  }
                },
                onContextMenu: event => openMenu(event, rowPath, 'directory'),
                onDragStart: event => handleDragStart(event, rowPath),
                onDragEnd: handleDragEnd,
                onDragOver: event => handleDragOver(event, rowPath),
                onDrop: event => handleDrop(event, rowPath),
              }, [
                h('span', {
                  key: 'caret',
                  className: 'dsh-files-tree-caret',
                  'aria-hidden': true,
                  'data-open': isOpen ? 'true' : 'false',
                }, h(IconChevron, { size: 12 })),
                h('span', { key: 'icon', className: 'dsh-files-tree-icon' }, h(IconFolder, { size: 15 })),
                h('span', { key: 'name', className: 'dsh-files-tree-name' }, rowLabel),
                locked
                  ? null
                  : h(TooltipButton, {
                    key: 'new-session',
                    type: 'button',
                    className: 'dsh-files-tree-action',
                    title: t('panel.newSessionHere'),
                    'aria-label': `${t('panel.newSessionHere')}: ${rowLabel}`,
                    onClick: (event) => {
                      event.stopPropagation()
                      void createSessionInDirRef.current?.(rowPath)
                    },
                  }, h(IconSession, { size: 14 })),
              ]))
              if (isOpen) appendDir(rowPath, depth + 1)
            } else if (entry.type === 'file') {
              if (filterActive && !matchesFilterName(entry.name)) continue
              visiblePaths.push(childPath)
              rows.push(h('button', {
                key: 'file:' + childPath,
                type: 'button',
                className: 'dsh-files-tree-row',
                'data-kind': 'file',
                'data-selected': treeSelection.has(childPath) ? 'true' : undefined,
                draggable: true,
                'aria-current': activePath === childPath ? 'true' : undefined,
                style: { paddingLeft: 28 + depth * 14 },
                title: childPath,
                onClick: event => handleTreeRowClick(event, childPath, 'file'),
                onContextMenu: event => openMenu(event, childPath, 'file'),
                onDragStart: event => handleDragStart(event, childPath),
                onDragEnd: handleDragEnd,
                onDragOver: event => handleDragOver(event, parentDirOf(childPath)),
                onDrop: event => handleDrop(event, parentDirOf(childPath)),
              }, [
                h('span', { key: 'icon', className: 'dsh-files-tree-icon' }, h(FileTypeIcon, { path: childPath, size: 15 })),
                h('span', { key: 'name', className: 'dsh-files-tree-name' }, entry.name),
              ]))
            } else {
              if (filterActive && !matchesFilterName(entry.name)) continue
              rows.push(h('div', {
                key: 'other:' + childPath,
                className: 'dsh-files-tree-row',
                'data-kind': 'other',
                style: { paddingLeft: 28 + depth * 14 },
                title: childPath,
              }, [
                h('span', { key: 'icon', className: 'dsh-files-tree-icon' }, h(FileTypeIcon, { path: childPath, size: 15 })),
                h('span', { key: 'name', className: 'dsh-files-tree-name' }, entry.name),
              ]))
            }
          }
        }
        if (workspaceId !== '') appendDir('', 0)
        visiblePathsRef.current = visiblePaths
        return rows
        }, [
          tree,
          expanded,
          treeFilter,
          activePath,
          dragTarget,
          treeSelection,
          workspaceId,
          toggleDir,
          openFile,
          handleTreeRowClick,
          openMenu,
          handleDragStart,
          handleDragEnd,
          handleDragOver,
          handleDrop,
          t,
        ])

        const sessionTargetDir = activePath !== '' ? parentDirOf(activePath) : chatDir
        const header = locked ? null : h('header', { key: 'header', className: 'dsh-files-panel-header' }, [
          mobile
            ? h(TooltipButton, {
              key: 'mobile-sidebar',
              type: 'button',
              className: 'dsh-files-icon-btn dsh-files-mobile-sidebar-toggle',
              title: t(mobileSidebarOpen ? 'panel.collapseSidebar' : 'panel.expandSidebar'),
              'aria-label': t(mobileSidebarOpen ? 'panel.collapseSidebar' : 'panel.expandSidebar'),
              'aria-expanded': mobileSidebarOpen ? 'true' : 'false',
              onClick: () => setMobileSidebarOpen(value => !value),
            }, [
              h(IconFolder, { key: 'icon', size: 16 }),
              h('span', {
                key: 'label',
                className: 'dsh-files-mobile-sidebar-toggle-label',
              }, t('panel.directory')),
            ])
            : null,
          h('div', { key: 'heading', className: 'dsh-files-panel-heading' }, [
            h(IconEditor, { key: 'icon', size: 17 }),
            h('h2', { key: 'title', className: 'dsh-files-panel-title' }, t('panel.title')),
          ]),
          h('span', { key: 'spacer', className: 'dsh-files-spacer' }),
          workspaceId !== ''
            ? h(TooltipButton, {
              key: 'upload-files',
              type: 'button',
              className: 'dsh-files-icon-btn',
              title: t('panel.uploadFiles'),
              'aria-label': t('panel.uploadFiles'),
              disabled: uploading,
              onClick: () => openUploadPicker('files', sessionTargetDir),
            }, h(IconUpload, { size: 15 }))
            : null,
          workspaceId !== ''
            ? h(TooltipButton, {
              key: 'upload-folder',
              type: 'button',
              className: 'dsh-files-icon-btn',
              title: t('panel.uploadFolder'),
              'aria-label': t('panel.uploadFolder'),
              disabled: uploading,
              onClick: () => openUploadPicker('folder', sessionTargetDir),
            }, h(IconFolder, { size: 15 }))
            : null,
          h(TooltipButton, {
            key: 'fullscreen',
            type: 'button',
            className: 'dsh-files-icon-btn',
            title: t('panel.fullscreen'),
            'aria-label': t('panel.fullscreen'),
            onClick: () => {
              void toggleImmersive()
            },
          }, h(IconFullscreen, { size: 15 })),
        ])

        const controls = h('div', { key: 'controls', className: 'dsh-files-left-head' }, [
          h('div', { key: 'head-top', className: 'dsh-files-left-head-top' }, [
            h('div', { key: 'label', className: 'dsh-files-field-label' }, locked ? t('panel.currentDirectory') : t('panel.workspace')),
            workspace
              ? h(TooltipButton, {
                key: 'collapse-sidebar',
                type: 'button',
                className: 'dsh-files-icon-btn',
                title: t('panel.collapseSidebar'),
                'aria-label': t('panel.collapseSidebar'),
                onClick: () => {
                  if (mobile) setMobileSidebarOpen(false)
                  else setSidebarCollapsed(true)
                },
              }, h('span', {
                key: 'icon',
                style: { display: 'inline-flex', transform: 'rotate(180deg)' },
              }, h(IconChevron, { size: 12 })))
              : null,
          ]),
          locked
            ? null
            : h('div', { key: 'workspace-row', className: 'dsh-files-workspace-row' }, [
              workspaces.length > 0
                ? h('div', { key: 'select', className: 'dsh-files-select-wrap' }, [
                  h('select', {
                    key: 'control',
                    value: workspace ? workspace.workspaceId : '',
                    'aria-label': t('panel.workspace'),
                    title: workspace ? workspace.path : '',
                    onChange: event => selectWorkspace(event.target.value),
                  }, workspaces.map(item => h('option', {
                    key: item.workspaceId,
                    value: item.workspaceId,
                    title: item.path,
                  }, item.title || item.path))),
                  h('span', {
                    key: 'caret',
                    className: 'dsh-files-select-caret',
                    'aria-hidden': true,
                  }, h(IconChevron, { size: 12 })),
                ])
                : h('div', { key: 'empty', className: 'dsh-files-select-empty' }, t('panel.noWorkspacePlaceholder')),
              h(TooltipButton, {
                key: 'add-workspace',
                type: 'button',
                className: 'dsh-files-icon-btn',
                title: adding ? t('panel.addingWorkspace') : t('panel.addWorkspace'),
                'aria-label': t('panel.addWorkspace'),
                disabled: adding || typeof addWorkspace !== 'function',
                onClick: () => {
                  void handleAddWorkspace()
                },
              }, h(adding ? IconRefresh : IconPlus, { size: 15 })),
            ]),
          workspace
            ? h('div', { key: 'meta', className: 'dsh-files-left-meta' }, [
              h('span', {
                key: 'path',
                className: 'dsh-files-left-path',
                title: rootPath,
              }, rootPath),
              h(TooltipButton, {
                key: 'open-in-file-manager',
                type: 'button',
                className: 'dsh-files-icon-btn',
                title: t('panel.openInFileManager'),
                'aria-label': t('panel.openInFileManager'),
                disabled: workspaceId === '',
                onClick: () => {
                  void openInFileManager(activePath !== '' ? parentDirOf(activePath) : chatDir)
                },
              }, h(IconOpenExternal, { size: 15 })),
              h(TooltipButton, {
                key: 'quick-open',
                type: 'button',
                className: 'dsh-files-icon-btn',
                title: t('panel.quickOpen'),
                'aria-label': t('panel.quickOpen'),
                onClick: openQuickOpen,
              }, h(IconFile, { size: 15 })),
              h(TooltipButton, {
                key: 'search-in-files',
                type: 'button',
                className: 'dsh-files-icon-btn',
                title: t('panel.searchInFiles'),
                'aria-label': t('panel.searchInFiles'),
                onClick: openProjectSearch,
              }, h(IconSearch, { size: 15 })),
              h(TooltipButton, {
                key: 'new-entry',
                type: 'button',
                className: 'dsh-files-icon-btn dsh-files-new-menu-btn',
                title: t('panel.newFileOrFolder'),
                'aria-label': t('panel.newFileOrFolder'),
                'aria-haspopup': 'menu',
                'aria-expanded': menu !== null && menu.kind === 'new',
                onClick: openNewMenu,
              }, [
                h('span', { key: 'plus', className: 'dsh-files-new-menu-plus' }, h(IconPlus, { size: 15 })),
                h('span', { key: 'caret', className: 'dsh-files-new-menu-caret' }, h(IconChevron, { size: 10 })),
              ]),
              locked
                ? null
                : h(TooltipButton, {
                  key: 'new-session',
                  type: 'button',
                  className: 'dsh-files-icon-btn',
                  title: t('panel.newSessionHere'),
                  'aria-label': t('panel.newSessionHere'),
                  onClick: () => {
                    void createSessionInDir(sessionTargetDir)
                  },
                }, h(IconSession, { size: 15 })),
            ])
            : null,
          workspace
            ? h('div', { key: 'filter', className: 'dsh-files-tree-filter-wrap' }, [
              h('input', {
                key: 'input',
                className: 'dsh-files-tree-filter',
                value: treeFilter,
                placeholder: t('panel.filterTree'),
                'aria-label': t('panel.filterTree'),
                onChange: event => updateTreeFilter(event.target.value),
              }),
              treeFilter !== ''
                ? h(TooltipButton, {
                  key: 'clear',
                  type: 'button',
                  className: 'dsh-files-filter-clear',
                  title: t('panel.clearFilter'),
                  'aria-label': t('panel.clearFilter'),
                  onClick: () => updateTreeFilter(''),
                }, h(IconClose, { size: 10 }))
                : null,
            ])
            : null,
        ])

        let treeContent
        if (workspaces.length === 0) {
          treeContent = [h('div', {
            key: 'no-workspace',
            className: 'dsh-files-tree-status',
            style: { paddingLeft: 12 },
          }, t('panel.noWorkspace'))]
        } else {
          treeContent = rows.length > 0
            ? rows
            : treeFilter.trim() !== ''
              ? [h('div', { key: 'tree-empty-filter', className: 'dsh-files-tree-status', style: { paddingLeft: 12 } }, t('panel.noMatches'))]
              : [h('div', { key: 'tree-loading', className: 'dsh-files-tree-status' }, t('panel.loadingDir'))]
        }

        const markdownOutline = activeTab && /\.(md|markdown)$/i.test(activeTab.path)
          ? (outlineByTab[activeTab.key] || [])
          : []
        const navigateMarkdownHeading = (item) => {
          if (!activeTab) return
          headingTokenRef.current += 1
          setHeadingTarget({
            tabKey: activeTab.key,
            path: activeTab.path,
            line: item.line,
            token: headingTokenRef.current,
          })
        }
        const maxOutlineHeight = () => {
          const panel = outlinePanelRef.current
          const parent = panel ? panel.parentElement : null
          const parentHeight = parent
            ? parent.getBoundingClientRect().height
            : (typeof window !== 'undefined' ? window.innerHeight : 0)
          return Math.max(80, Math.floor(parentHeight * 0.8))
        }
        const applyOutlineHeight = (height) => {
          setOutlineHeight(Math.round(Math.min(maxOutlineHeight(), Math.max(80, height))))
        }
        const onOutlineResizeStart = (event) => {
          if (event.button !== undefined && event.button !== 0) return
          const panel = outlinePanelRef.current
          if (!panel) return
          event.preventDefault()
          outlineResizeDragRef.current = {
            pointerId: event.pointerId,
            startY: event.clientY,
            startHeight: panel.getBoundingClientRect().height,
          }
          try {
            event.currentTarget.setPointerCapture(event.pointerId)
          } catch {
            // Pointer capture is best effort.
          }
        }
        const onOutlineResizeMove = (event) => {
          const drag = outlineResizeDragRef.current
          if (!drag || drag.pointerId !== event.pointerId) return
          applyOutlineHeight(drag.startHeight + (drag.startY - event.clientY))
        }
        const onOutlineResizeEnd = (event) => {
          const drag = outlineResizeDragRef.current
          if (!drag || drag.pointerId !== event.pointerId) return
          outlineResizeDragRef.current = null
          try {
            event.currentTarget.releasePointerCapture(event.pointerId)
          } catch {
            // Pointer capture may already be released.
          }
        }
        const onOutlineResizeKeyDown = (event) => {
          const panel = outlinePanelRef.current
          if (!panel) return
          const current = panel.getBoundingClientRect().height
          const step = event.shiftKey ? 40 : 16
          let next
          if (event.key === 'ArrowUp') next = current + step
          else if (event.key === 'ArrowDown') next = current - step
          else if (event.key === 'Home') next = 80
          else if (event.key === 'End') next = maxOutlineHeight()
          else return
          event.preventDefault()
          applyOutlineHeight(next)
        }
        const maxSidebarWidth = () => {
          const panel = panelRef.current
          const panelWidth = panel
            ? panel.getBoundingClientRect().width
            : (typeof window !== 'undefined' ? window.innerWidth : 0)
          const ratio = mobile ? 0.88 : 0.42
          const available = panelWidth > 0
            ? Math.floor(panelWidth * ratio)
            : (mobile ? 320 : SIDEBAR_MAX_WIDTH)
          return Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, available))
        }
        const applySidebarWidth = (width) => {
          const next = Math.round(Math.min(maxSidebarWidth(), Math.max(SIDEBAR_MIN_WIDTH, width)))
          if (mobile) setMobileSidebarWidth(next)
          else setSidebarWidth(next)
        }
        const onSidebarResizeStart = (event) => {
          if (event.button !== undefined && event.button !== 0) return
          const aside = event.currentTarget.parentElement
          if (!aside) return
          event.preventDefault()
          sidebarResizeDragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startWidth: aside.getBoundingClientRect().width,
          }
          try {
            event.currentTarget.setPointerCapture(event.pointerId)
          } catch {
            // Pointer capture is best effort.
          }
        }
        const onSidebarResizeMove = (event) => {
          const drag = sidebarResizeDragRef.current
          if (!drag || drag.pointerId !== event.pointerId) return
          applySidebarWidth(drag.startWidth + (event.clientX - drag.startX))
        }
        const onSidebarResizeEnd = (event) => {
          const drag = sidebarResizeDragRef.current
          if (!drag || drag.pointerId !== event.pointerId) return
          sidebarResizeDragRef.current = null
          try {
            event.currentTarget.releasePointerCapture(event.pointerId)
          } catch {
            // Pointer capture may already be released.
          }
        }
        const onSidebarResizeKeyDown = (event) => {
          const aside = event.currentTarget.parentElement
          if (!aside) return
          const current = aside.getBoundingClientRect().width
          const step = event.shiftKey ? 40 : 16
          let next
          if (event.key === 'ArrowLeft') next = current - step
          else if (event.key === 'ArrowRight') next = current + step
          else if (event.key === 'Home') next = SIDEBAR_MIN_WIDTH
          else if (event.key === 'End') next = maxSidebarWidth()
          else return
          event.preventDefault()
          applySidebarWidth(next)
        }
        const outlinePanel = markdownOutline.length > 0
          ? h('section', {
            key: 'outline',
            className: 'dsh-files-outline',
            ref: outlinePanelRef,
            'data-resized': !outlineCollapsed && outlineHeight !== null ? 'true' : undefined,
            'data-collapsed': outlineCollapsed ? 'true' : undefined,
            'aria-label': t('panel.outline'),
            style: !outlineCollapsed && outlineHeight !== null
              ? { height: `${outlineHeight}px`, maxHeight: '80%' }
              : undefined,
          }, [
            !outlineCollapsed
              ? h('div', {
                key: 'resizer',
                className: 'dsh-files-outline-resizer',
                role: 'separator',
                'aria-orientation': 'horizontal',
                'aria-label': t('panel.outlineResize'),
                'aria-valuemin': 80,
                'aria-valuemax': Math.round(maxOutlineHeight()),
                'aria-valuenow': outlineHeight !== null ? Math.round(outlineHeight) : undefined,
                tabIndex: 0,
                title: t('panel.outlineResize'),
                onPointerDown: onOutlineResizeStart,
                onPointerMove: onOutlineResizeMove,
                onPointerUp: onOutlineResizeEnd,
                onPointerCancel: onOutlineResizeEnd,
                onKeyDown: onOutlineResizeKeyDown,
              })
              : null,
            h('button', {
              key: 'head',
              type: 'button',
              className: 'dsh-files-outline-head',
              title: t(outlineCollapsed ? 'panel.expandOutline' : 'panel.collapseOutline'),
              'aria-label': t(outlineCollapsed ? 'panel.expandOutline' : 'panel.collapseOutline'),
              'aria-expanded': outlineCollapsed ? 'false' : 'true',
              onClick: () => setOutlineCollapsed(value => !value),
            }, [
              h('span', { key: 'label' }, t('panel.outline')),
              h('span', {
                key: 'toggle',
                className: 'dsh-files-outline-toggle',
              }, h('span', {
                style: {
                  display: 'inline-flex',
                  transform: outlineCollapsed ? 'none' : 'rotate(90deg)',
                },
              }, h(IconChevron, { size: 11 }))),
            ]),
            !outlineCollapsed
              ? h('div', { key: 'list', className: 'dsh-files-outline-list' }, markdownOutline.map(item => h('button', {
                key: item.line,
                type: 'button',
                className: 'dsh-files-outline-item',
                style: { paddingLeft: `${8 + (item.level - 1) * 12}px` },
                title: item.text,
                'aria-label': item.text,
                'data-level': item.level,
                onClick: () => navigateMarkdownHeading(item),
              }, h('span', { className: 'dsh-files-outline-text' }, item.text))))
              : null,
          ])
          : null

        const left = h('aside', {
          key: 'left',
          className: 'dsh-files-left',
          'data-collapsed': !mobile && sidebarCollapsed ? 'true' : undefined,
          style: {
            ...(activeSidebarWidth !== null
              ? { '--dsh-files-sidebar-width': `${activeSidebarWidth}px` }
              : {}),
            ...(!mobile && sidebarCollapsed
              ? { '--dsh-files-sidebar-collapsed-width': `${collapsedSidebarWidth}px` }
              : {}),
          },
        }, [
          !mobile && sidebarCollapsed
            ? h(TooltipButton, {
              key: 'expand-sidebar',
              type: 'button',
              className: 'dsh-files-sidebar-expand',
              title: t('panel.expandSidebar'),
              'aria-label': t('panel.expandSidebar'),
              onClick: () => setSidebarCollapsed(false),
            }, h(IconChevron, { size: 12 }))
            : null,
          controls,
          panelError !== ''
            ? h('div', {
              key: 'panel-error',
              className: 'dsh-files-tree-status',
              role: 'alert',
              style: { paddingLeft: 12 },
            }, panelError)
            : null,
          panelNotice !== ''
            ? h('div', {
              key: 'panel-notice',
              className: 'dsh-files-tree-status',
              role: 'status',
              style: { paddingLeft: 12 },
            }, panelNotice)
            : null,
          h('div', {
            key: 'tree',
            className: 'dsh-files-tree',
            ref: treeElementRef,
            'data-drop-target': dragTarget === '' ? 'true' : undefined,
            onScroll: (event) => {
              if (workspaceId === '') return
              try {
                if (typeof window !== 'undefined') {
                  window.localStorage.setItem(
                    treeScrollStorageKey(workspaceId),
                    String(Math.max(0, Math.floor(event.currentTarget.scrollTop))),
                  )
                }
              } catch {
                // Storage may be unavailable; the scroll position still applies for this mount.
              }
            },
            onContextMenu: (event) => {
              if (event.target !== event.currentTarget) return
              openMenu(event, '', 'directory')
            },
            onDragOver: (event) => {
              handleDragOver(event, '')
            },
            onDrop: (event) => {
              handleDrop(event, '')
            },
          }, treeContent),
          outlinePanel,
          (mobile ? mobileSidebarOpen : !sidebarCollapsed)
            ? h('div', {
              key: 'sidebar-resizer',
              className: 'dsh-files-sidebar-resizer',
              role: 'separator',
              'aria-orientation': 'vertical',
              'aria-label': t('panel.resizeSidebar'),
              'aria-valuemin': SIDEBAR_MIN_WIDTH,
              'aria-valuemax': maxSidebarWidth(),
              'aria-valuenow': activeSidebarWidth !== null ? Math.round(activeSidebarWidth) : undefined,
              tabIndex: 0,
              title: t('panel.resizeSidebar'),
              onPointerDown: onSidebarResizeStart,
              onPointerMove: onSidebarResizeMove,
              onPointerUp: onSidebarResizeEnd,
              onPointerCancel: onSidebarResizeEnd,
              onDoubleClick: () => {
                if (mobile) setMobileSidebarWidth(null)
                else setSidebarWidth(null)
              },
              onKeyDown: onSidebarResizeKeyDown,
            })
            : null,
        ])

        const emptyState = (text, hint) => h('div', { className: 'dsh-files-panel-empty' }, [
          h('div', { key: 'icon', className: 'dsh-files-empty-icon' }, h(IconEditor, { size: 22 })),
          h('span', { key: 'text' }, text),
          hint ? h('span', { key: 'hint', className: 'dsh-files-empty-hint' }, hint) : null,
        ])

        const rightContent = useMemo(() => {
        let preview
        if (workspaces.length === 0) {
          preview = emptyState(t('panel.noWorkspace'))
        } else if (tabs.length === 0 && !chatTabOpen && !askTabOpen) {
          preview = emptyState(t('panel.selectFile'), t('panel.selectFileHint'))
        } else {
          const tabStrip = h('div', {
            key: 'tabs',
            className: 'dsh-files-tabs',
            role: 'tablist',
            ref: tabsBarRef,
          }, [...tabs.map(tab => {
            const isActive = tab.key === activeTabKey && !chatTabActive && !askTabActive
            const isDirty = dirtyMap[tab.key] === true
            const isDeleted = tab.deleted === true
            return h('div', {
              key: tab.key,
              role: 'tab',
              className: 'dsh-files-tab-item',
              'aria-selected': isActive,
              'data-active': isActive ? 'true' : 'false',
              'data-deleted': isDeleted ? 'true' : undefined,
              title: isDeleted ? `${tab.path} · ${t('panel.deleted')}` : tab.path,
              onClick: () => {
                setChatTabActive(false)
                setAskTabActive(false)
                setActiveTabKey(tab.key)
                setChatDir(parentDirOf(tab.path))
                setChatLabel(tab.path)
              },
              onContextMenu: (event) => {
                event.preventDefault()
                event.stopPropagation()
                const width = 220
                const height = 330
                const viewWidth = typeof window !== 'undefined' ? window.innerWidth : 0
                const viewHeight = typeof window !== 'undefined' ? window.innerHeight : 0
                setMenu(null)
                setTabMenu({
                  x: Math.min(event.clientX, Math.max(8, viewWidth - width - 8)),
                  y: Math.min(event.clientY, Math.max(8, viewHeight - height - 8)),
                  key: tab.key,
                })
              },
              onAuxClick: (event) => {
                if (event.button === 1) closeTab(tab.key)
              },
            }, [
              h('span', { key: 'icon', className: 'dsh-files-tab-icon' }, h(FileTypeIcon, { path: tab.path, size: 14 })),
              h('span', { key: 'name', className: 'dsh-files-tab-name' }, baseNameOf(tab.path)),
              isDeleted
                ? h('span', { key: 'deleted', className: 'dsh-files-tab-deleted', title: t('panel.deleted') }, t('panel.deleted'))
                : null,
              isDirty
                ? h('span', { key: 'dirty', className: 'dsh-files-tab-dirty', title: t('unsaved') })
                : null,
              h(TooltipButton, {
                key: 'close',
                type: 'button',
                className: 'dsh-files-tab-close',
                title: t('panel.closeTab'),
                'aria-label': t('panel.closeTab'),
                onClick: (event) => {
                  event.stopPropagation()
                  closeTab(tab.key)
                },
              }, h(IconClose, { size: 12 })),
            ])
          }), chatTabOpen
            ? h('div', {
              key: 'chat-tab',
              role: 'tab',
              className: 'dsh-files-tab-item dsh-files-chat-tab',
              'data-kind': 'chat',
              'aria-selected': chatTabActive,
              'data-active': chatTabActive ? 'true' : 'false',
              title: chatLabel !== '' ? chatLabel : (chatDir === '' ? t('panel.chatWorkspaceRoot') : chatDir),
              onClick: () => {
                setTabMenu(null)
                setAskTabActive(false)
                setChatTabActive(true)
              },
              onAuxClick: (event) => {
                if (event.button === 1) closeChatTab()
              },
            }, [
              h('span', { key: 'icon', className: 'dsh-files-tab-icon' }, h(IconChat, { size: 14 })),
              h('span', { key: 'name', className: 'dsh-files-tab-name' }, t('panel.chatTitle')),
              h(TooltipButton, {
                key: 'close',
                type: 'button',
                className: 'dsh-files-tab-close',
                title: t('panel.closeChatTab'),
                'aria-label': t('panel.closeChatTab'),
                onClick: (event) => {
                  event.stopPropagation()
                  closeChatTab()
                },
              }, h(IconClose, { size: 12 })),
            ])
            : null, askTabOpen
            ? h('div', {
              key: 'ask-tab',
              role: 'tab',
              className: 'dsh-files-tab-item dsh-files-ask-tab',
              'data-kind': 'ask',
              'aria-selected': askTabActive,
              'data-active': askTabActive ? 'true' : 'false',
              title: askSessionTitle,
              onClick: () => {
                setTabMenu(null)
                setChatTabActive(false)
                setAskTabActive(true)
              },
              onAuxClick: (event) => {
                if (event.button === 1) closeAskTab()
              },
            }, [
              h('span', { key: 'icon', className: 'dsh-files-tab-icon' }, h(IconAsk, { size: 14 })),
              h('span', { key: 'name', className: 'dsh-files-tab-name' }, t('panel.askTab')),
              h(TooltipButton, {
                key: 'close',
                type: 'button',
                className: 'dsh-files-tab-close',
                title: t('panel.closeAskTab'),
                'aria-label': t('panel.closeAskTab'),
                onClick: (event) => {
                  event.stopPropagation()
                  closeAskTab()
                },
              }, h(IconClose, { size: 12 })),
            ])
            : null])
          const panes = tabs.map(tab => {
            const active = tab.key === activeTabKey && !chatTabActive && !askTabActive
            const isPdf = /\.pdf$/i.test(tab.path)
            const isImage = /\.(png|jpe?g|gif|webp|bmp|ico|svg)$/i.test(tab.path)
            const isOffice = /\.(docx?|xlsx?|pptx?)$/i.test(tab.path)
            return h('div', {
              key: tab.key,
              className: 'dsh-files-tab-pane',
              style: { display: active ? 'flex' : 'none' },
            }, isPdf
              ? h(PdfPreview, { workspaceId: draftScopeWorkspaceId, sessionId: draftScopeSessionId, reloadToken: tab.reloadToken || 0, path: tab.path, t })
              : isImage
                ? h(ImageViewer, { path: tab.path, rootPath, reloadToken: tab.reloadToken || 0, t })
                : isOffice
                  ? h(OfficePreview, { workspaceId: draftScopeWorkspaceId, sessionId: draftScopeSessionId, reloadToken: tab.reloadToken || 0, path: tab.path, t })
              : h(FileEditor, {
                workspaceId: draftScopeWorkspaceId,
                sessionId: draftScopeSessionId,
                path: tab.path,
                wrap: true,
                standalone: true,
                includeStyles: false,
                onDirtyChange: (dirty) => setTabDirty(tab.key, dirty),
                onQuickOpen: openQuickOpen,
                onProjectSearch: stableOpenProjectSearch,
                onOutlineChange: outline => handleOutlineChange(tab.key, outline),
                revealLine: tab.line || 0,
                revealToken: tab.lineToken || 0,
                headingTarget: headingTarget && headingTarget.tabKey === tab.key ? headingTarget : null,
                externalToken: tab.externalToken || 0,
                reloadToken: tab.reloadToken || 0,
                deleted: tab.deleted === true,
                onDeletedChange: (value) => setTabDeleted(tab.key, value),
                onAskSelection: locked ? askFromEditor : askAboutSelection,
                active,
                mobile,
              }))
          })
          const chatPane = chatTabOpen
            ? h('div', {
              key: 'chat-tab-pane',
              className: 'dsh-files-tab-pane dsh-files-chat-tab-pane',
              style: { display: chatTabActive ? 'flex' : 'none' },
            }, h(ChatPanel, {
              key: 'full-chat',
              mode: 'full',
              t,
              workspaceId,
              workspaceRoot: rootPath,
              chatDir,
              chatLabel,
              sessionId: chatSessionId,
              sessionArchived: chatSessionArchived,
              sessionsService,
              uiConversationService,
              ensureSession: ensureChatSession,
              onSessionUnavailable: recoverChatSession,
              onTurnComplete: refreshAfterChatTurn,
              renderFactorySlot,
              SessionProvider,
              mobile,
              sessionTitle: chatSessionTitle,
            }))
            : null
          const askPane = askTabOpen
            ? h('div', {
              key: 'ask-tab-pane',
              className: 'dsh-files-tab-pane dsh-files-chat-tab-pane dsh-files-ask-tab-pane',
              style: { display: askTabActive ? 'flex' : 'none' },
            }, h(ChatPanel, {
              key: `ask:${askSessionId}`,
              mode: 'full',
              t,
              workspaceId,
              workspaceRoot: rootPath,
              chatDir,
              chatLabel,
              sessionId: askSessionId,
              sessionArchived: askSessionArchived,
              sessionsService,
              uiConversationService,
              ensureSession: ensureAskSession,
              onSessionUnavailable: recoverAskSession,
              onTurnComplete: refreshAfterChatTurn,
              renderFactorySlot,
              SessionProvider,
              mobile,
              pendingQuote: askPendingQuote,
              onQuoteApplied: handleAskQuoteApplied,
              sessionTitle: askSessionTitle,
            }))
            : null
          preview = h('div', { className: 'dsh-files-editor-stack' }, [
            tabStrip,
            h('div', { key: 'panes', className: 'dsh-files-panes' }, [...panes, chatPane, askPane]),
          ])
        }
        if (locked || workspaceId === '' || workspaces.length === 0) return preview
        return h('div', { className: 'dsh-files-preview-area' }, [
          h('div', { key: 'preview-content', className: 'dsh-files-preview-content' }, preview),
          chatTabActive || askTabActive
            ? null
            : h(ChatPanel, {
              key: 'chat',
              mode: 'compact',
              onExpand: openChatTab,
              onOpenSessionDetail: openChatSessionDetail,
              t,
              workspaceId,
              workspaceRoot: rootPath,
              chatDir,
              chatLabel,
              sessionId: chatSessionId,
              sessionArchived: chatSessionArchived,
              sessionsService,
              uiConversationService,
              ensureSession: ensureChatSession,
              onSessionUnavailable: recoverChatSession,
              onTurnComplete: refreshAfterChatTurn,
              renderFactorySlot,
              SessionProvider,
              mobile,
              sessionTitle: chatSessionTitle,
            }),
        ])
        }, [
          workspaces.length,
          locked,
          tabs,
          activeTabKey,
          chatTabOpen,
          chatTabActive,
          askTabOpen,
          askTabActive,
          askSessionId,
          askPendingQuote,
          askSessionArchived,
          askSessionTitle,
          dirtyMap,
          workspaceId,
          chatDir,
          chatLabel,
          chatSessionTitle,
          chatSessionId,
          sessionsService,
          uiConversationService,
          ensureChatSession,
          recoverChatSession,
          ensureAskSession,
          recoverAskSession,
          handleAskQuoteApplied,
          openChatSessionDetail,
          refreshAfterChatTurn,
          renderFactorySlot,
          SessionProvider,
          rootPath,
          t,
          openQuickOpen,
          stableOpenProjectSearch,
          handleOutlineChange,
          headingTarget,
          setTabDirty,
          setTabDeleted,
          closeTab,
          openChatTab,
          closeChatTab,
          closeAskTab,
          mobile,
        ])

        const content = h('div', { key: 'content', className: 'dsh-files-panel-body' }, [
          left,
          h('section', { key: 'editor', className: 'dsh-files-panel-editor' }, rightContent),
        ])

        let menuLayer = null
        if (menu !== null) {
          const items = []
          const addItem = (key, label, onSelect, danger = false, fullLabel = label) => {
            items.push(h('button', {
              key,
              type: 'button',
              className: 'dsh-files-menu-item',
              role: 'menuitem',
              title: fullLabel,
              'aria-label': fullLabel,
              'data-danger': danger ? 'true' : undefined,
              onClick: () => {
                setMenu(null)
                onSelect()
              },
            }, label))
          }
          const separator = (key) => items.push(h('div', { key, className: 'dsh-files-menu-sep' }))
          const clipboardMatches = fileClipboard !== null && fileClipboard.workspaceId === workspaceId
          const multiSelection = menu.path !== '' && treeSelection.has(menu.path) && treeSelection.size > 1
          const tasksService = typeof getDshTasks === 'function' ? getDshTasks() : undefined
          const canAddTodo = Boolean(tasksService && typeof tasksService.addTodo === 'function')
          if (menu.kind === 'new') {
            addItem('new-file', t('panel.newFileShort'), () => openNewFileDialog(''), false, t('panel.newFile'))
            addItem('new-folder', t('panel.newFolderShort'), () => openNewFolderDialog(''), false, t('panel.newFolder'))
          } else if (menu.kind === 'file') {
            addItem('open', t('panel.open'), () => openFile(menu.path))
            addItem('reveal', t('panel.openInFileManagerShort'), () => {
              void openInFileManager(parentDirOf(menu.path))
            }, false, t('panel.openInFileManager'))
            addItem('download', t('panel.download'), () => downloadTarget(menu.path))
            if (isBrowserViewablePath(menu.path)) {
              addItem('open-browser', t('panel.openInBrowserShort'), () => openInBrowser(menu.path), false, t('panel.openInBrowser'))
            }
            if (canAddTodo) {
              addItem('add-todo', t('panel.addTodoShort'), () => {
                void addSelectedToTasks(menu.path)
              }, false, t('panel.addTodo'))
            }
            if (!multiSelection) addItem('rename', t('panel.rename'), () => openRenameDialog(menu.path))
            addItem('copy', t('panel.copy'), () => setClipboard('copy', menu.path))
            addItem('cut', t('panel.cut'), () => setClipboard('cut', menu.path))
            addItem('copy-path', t('panel.copyPathShort'), () => {
              void copyPath(menu.path, true)
            }, false, t('panel.copyPath'))
            addItem('copy-relative', t('panel.copyRelativePathShort'), () => {
              void copyPath(menu.path, false)
            }, false, t('panel.copyRelativePath'))
            separator('sep-delete')
            addItem('delete', t('panel.delete'), () => {
              void performDelete(menu.path, menu.targets)
            }, true)
          } else {
            addItem('new-file', t('panel.newFileShort'), () => openNewFileDialog(menu.path), false, t('panel.newFile'))
            addItem('new-folder', t('panel.newFolderShort'), () => openNewFolderDialog(menu.path), false, t('panel.newFolder'))
            addItem('upload-files', t('panel.uploadFilesShort'), () => openUploadPicker('files', menu.path), false, t('panel.uploadFiles'))
            addItem('upload-folder', t('panel.uploadFolderShort'), () => openUploadPicker('folder', menu.path), false, t('panel.uploadFolder'))
            addItem('download-folder', t('panel.downloadFolderShort'), () => downloadTarget(menu.path), false, t('panel.downloadFolder'))
            if (!locked) {
              addItem('new-session', t('panel.newSessionHereShort'), () => {
                void createSessionInDir(menu.path)
              }, false, t('panel.newSessionHere'))
            }
            addItem('reveal', t('panel.openInFileManagerShort'), () => {
              void openInFileManager(menu.path)
            }, false, t('panel.openInFileManager'))
            if (clipboardMatches) {
              addItem('paste', t('panel.paste'), () => {
                void performPaste(menu.path)
              })
            }
            addItem('expand-recursive', t('panel.expandRecursiveShort'), () => {
              void expandRecursive(menu.path)
            }, false, t('panel.expandRecursive'))
            addItem(
              'collapse-recursive',
              menu.path === '' ? t('panel.collapseEverythingShort') : t('panel.collapseRecursiveShort'),
              () => collapseRecursive(menu.path),
              false,
              menu.path === '' ? t('panel.collapseEverything') : t('panel.collapseRecursive'),
            )
            addItem('select-all', t('panel.selectAllShort'), () => {
              const next = new Set(visiblePathsRef.current)
              treeSelectionRef.current = next
              setTreeSelection(next)
              treeAnchorRef.current = visiblePathsRef.current[0] || null
            }, false, t('panel.selectAll'))
            if (menu.path !== '') {
              separator('sep-edit')
              if (!multiSelection) addItem('rename', t('panel.rename'), () => openRenameDialog(menu.path))
              addItem('copy', t('panel.copy'), () => setClipboard('copy', menu.path))
              addItem('cut', t('panel.cut'), () => setClipboard('cut', menu.path))
              separator('sep-delete')
              addItem('delete', t('panel.delete'), () => {
                void performDelete(menu.path, menu.targets)
              }, true)
            }
            separator('sep-copy-path')
            addItem('copy-path', t('panel.copyPathShort'), () => {
              void copyPath(menu.path, true)
            }, false, t('panel.copyPath'))
            addItem('copy-relative', t('panel.copyRelativePathShort'), () => {
              void copyPath(menu.path, false)
            }, false, t('panel.copyRelativePath'))
          }
          menuLayer = h('div', {
            key: 'menu-layer',
            className: 'dsh-files-menu-layer',
            onMouseDown: () => setMenu(null),
            onContextMenu: (event) => {
              event.preventDefault()
              setMenu(null)
            },
          }, h('div', {
            className: 'dsh-files-menu',
            role: 'menu',
            style: {
              left: menu.x,
              top: menu.y,
              maxHeight: `calc(100dvh - ${menu.y}px - 8px)`,
            },
            onMouseDown: event => event.stopPropagation(),
          }, items))
        }

        let tabMenuLayer = null
        if (tabMenu !== null) {
          const index = tabs.findIndex(tab => tab.key === tabMenu.key)
          if (index !== -1) {
            const tab = tabs[index]
            const allKeys = tabs.map(item => item.key)
            const otherKeys = tabs.filter(item => item.key !== tab.key).map(item => item.key)
            const rightKeys = tabs.slice(index + 1).map(item => item.key)
            const addTabItem = (key, label, onSelect, disabled = false, fullLabel = label) => h('button', {
              key,
              type: 'button',
              className: 'dsh-files-menu-item',
              role: 'menuitem',
              disabled,
              title: fullLabel,
              'aria-label': fullLabel,
              onClick: () => {
                setTabMenu(null)
                onSelect()
              },
            }, label)
            tabMenuLayer = h('div', {
              key: 'tab-menu-layer',
              className: 'dsh-files-menu-layer',
              onMouseDown: () => setTabMenu(null),
              onContextMenu: (event) => {
                event.preventDefault()
                setTabMenu(null)
              },
            }, h('div', {
              className: 'dsh-files-menu',
              role: 'menu',
              style: {
                left: tabMenu.x,
                top: tabMenu.y,
                maxHeight: `calc(100dvh - ${tabMenu.y}px - 8px)`,
              },
              onMouseDown: event => event.stopPropagation(),
            }, [
              addTabItem('open-session', t('panel.openSessionShort'), () => {
                void createSessionInDir(parentDirOf(tab.path))
              }, false, t('panel.openSession')),
              addTabItem('download', t('panel.download'), () => downloadTarget(tab.path)),
              isBrowserViewablePath(tab.path)
                ? addTabItem('open-browser', t('panel.openInBrowserShort'), () => openInBrowser(tab.path), false, t('panel.openInBrowser'))
                : null,
              h('div', { key: 'sep-close', className: 'dsh-files-menu-sep' }),
              addTabItem('close', t('panel.closeTabShort'), () => {
                void closeTab(tab.key)
              }, false, t('panel.closeTab')),
              addTabItem('close-others', t('panel.closeOthersShort'), () => {
                void closeTabKeys(otherKeys)
              }, otherKeys.length === 0, t('panel.closeOthers')),
              addTabItem('close-right', t('panel.closeRightShort'), () => {
                void closeTabKeys(rightKeys)
              }, rightKeys.length === 0, t('panel.closeRight')),
              addTabItem('close-all', t('panel.closeAllShort'), () => {
                void closeTabKeys(allKeys)
              }, false, t('panel.closeAll')),
            ]))
          }
        }

        let dialogLayer = null
        if (dialog !== null) {
          const title = dialog.kind === 'rename'
            ? t('panel.rename')
            : dialog.kind === 'new-folder'
              ? t('panel.newFolder')
              : t('panel.newFile')
          const label = dialog.kind === 'rename'
            ? t('panel.renamePrompt')
            : dialog.kind === 'new-folder'
              ? t('panel.newFolderPrompt')
              : t('panel.newFilePrompt')
          dialogLayer = h('div', {
            key: 'dialog-layer',
            className: 'dsh-files-dialog-layer dsh-files-dialog-layer-prompt',
            onMouseDown: () => setDialog(null),
          }, h('form', {
            className: 'dsh-files-dialog dsh-files-dialog-prompt',
            role: 'dialog',
            'aria-modal': true,
            'aria-label': title,
            noValidate: true,
            onMouseDown: event => event.stopPropagation(),
            onSubmit: (event) => {
              event.preventDefault()
              if (event.nativeEvent?.isComposing) return
              void submitDialog()
            },
          }, [
            h('div', { key: 'title', className: 'dsh-files-dialog-title' }, title),
            h('input', {
              key: 'input',
              className: 'dsh-files-dialog-input',
              value: dialog.value,
              autoFocus: true,
              enterKeyHint: 'done',
              autoCapitalize: 'off',
              autoCorrect: 'off',
              spellCheck: false,
              'aria-label': label,
              onChange: event => setDialog(previous => (
                previous ? { ...previous, value: event.target.value, error: '' } : previous
              )),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && (event.nativeEvent?.isComposing || event.keyCode === 229)) {
                  event.preventDefault()
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  setDialog(null)
                }
              },
            }),
            dialog.error
              ? h('div', { key: 'error', className: 'dsh-files-dialog-error', role: 'alert' }, dialog.error)
              : null,
            h('div', { key: 'actions', className: 'dsh-files-dialog-actions' }, [
              h('button', {
                key: 'cancel',
                type: 'button',
                className: 'dsh-files-btn-ghost',
                onClick: () => setDialog(null),
              }, t('cancel')),
              h('button', {
                key: 'confirm',
                type: 'submit',
                className: 'dsh-files-save',
              }, t('confirm')),
            ]),
          ]))
        }

        const selectedQuickIndex = Math.min(quickSelected, Math.max(0, quickResults.length - 1))
        let quickOpenLayer = null
        if (quickOpen) {
          const list = quickLoading && quickResults.length === 0
            ? h('div', { key: 'quick-loading', className: 'dsh-files-quickopen-status', role: 'status' }, t('panel.quickOpenLoading'))
            : quickError !== ''
              ? h('div', { key: 'quick-error', className: 'dsh-files-quickopen-status', role: 'alert' }, quickError)
              : quickResults.length === 0
                ? h('div', { key: 'quick-empty', className: 'dsh-files-quickopen-status' }, t('panel.quickOpenEmpty'))
                : h('div', { key: 'quick-list', className: 'dsh-files-quickopen-list', role: 'listbox' }, quickResults.map((filePath, index) => h('button', {
                  key: filePath,
                  type: 'button',
                  className: 'dsh-files-quickopen-item',
                  'data-selected': index === selectedQuickIndex ? 'true' : undefined,
                  onMouseEnter: () => setQuickSelected(index),
                  onClick: () => {
                    setQuickOpen(false)
                    openFile(filePath)
                  },
                }, [
                  h('span', { key: 'icon', className: 'dsh-files-quickopen-icon' }, h(FileTypeIcon, { path: filePath, size: 14 })),
                  h('span', { key: 'name', className: 'dsh-files-quickopen-name' }, baseNameOf(filePath)),
                  h('span', { key: 'dir', className: 'dsh-files-quickopen-dir' }, parentDirOf(filePath)),
                ])))
          quickOpenLayer = h('div', {
            key: 'quick-layer',
            className: 'dsh-files-quickopen-layer',
            onMouseDown: () => setQuickOpen(false),
          }, h('div', {
            className: 'dsh-files-quickopen',
            role: 'dialog',
            'aria-modal': true,
            onMouseDown: event => event.stopPropagation(),
          }, [
            h('input', {
              key: 'input',
              className: 'dsh-files-quickopen-input',
              value: quickQuery,
              autoFocus: true,
              placeholder: t('panel.quickOpenPlaceholder'),
              'aria-label': t('panel.quickOpen'),
              onChange: (event) => {
                setQuickQuery(event.target.value)
                setQuickSelected(0)
              },
              onKeyDown: (event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  setQuickOpen(false)
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setQuickSelected(Math.min(selectedQuickIndex + 1, Math.max(0, quickResults.length - 1)))
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setQuickSelected(Math.max(0, selectedQuickIndex - 1))
                } else if (event.key === 'Enter') {
                  event.preventDefault()
                  const selected = quickResults[selectedQuickIndex]
                  if (selected !== undefined) {
                    setQuickOpen(false)
                    openFile(selected)
                  }
                }
              },
            }),
            h('div', { key: 'search-options', className: 'dsh-files-search-options' }, [
              h('div', { key: 'toggles', className: 'dsh-files-search-toggle-row' }, [
                h('button', {
                  key: 'case',
                  type: 'button',
                  className: 'dsh-files-search-toggle',
                  'aria-pressed': searchCaseSensitive ? 'true' : 'false',
                  title: t('panel.searchCase'),
                  'aria-label': t('panel.searchCase'),
                  onClick: () => setSearchCaseSensitive(value => !value),
                }, 'Aa'),
                h('button', {
                  key: 'word',
                  type: 'button',
                  className: 'dsh-files-search-toggle',
                  'aria-pressed': searchWholeWord ? 'true' : 'false',
                  title: t('panel.searchWholeWord'),
                  'aria-label': t('panel.searchWholeWord'),
                  onClick: () => setSearchWholeWord(value => !value),
                }, t('panel.searchWholeWordShort')),
                h('button', {
                  key: 'regex',
                  type: 'button',
                  className: 'dsh-files-search-toggle',
                  'aria-pressed': searchRegex ? 'true' : 'false',
                  title: t('panel.searchRegex'),
                  'aria-label': t('panel.searchRegex'),
                  onClick: () => setSearchRegex(value => !value),
                }, '.*'),
                h('button', {
                  key: 'ignored',
                  type: 'button',
                  className: 'dsh-files-search-toggle',
                  'aria-pressed': searchIncludeIgnored ? 'true' : 'false',
                  title: t('panel.searchIncludeIgnored'),
                  'aria-label': t('panel.searchIncludeIgnored'),
                  onClick: () => setSearchIncludeIgnored(value => !value),
                }, t('panel.searchIgnoredShort')),
              ]),
              h('div', { key: 'globs', className: 'dsh-files-search-glob-row' }, [
                h('input', {
                  key: 'include',
                  className: 'dsh-files-search-field',
                  value: searchInclude,
                  placeholder: t('panel.searchIncludePlaceholder'),
                  'aria-label': t('panel.searchInclude'),
                  onChange: event => setSearchInclude(event.target.value),
                }),
                h('input', {
                  key: 'exclude',
                  className: 'dsh-files-search-field',
                  value: searchExclude,
                  placeholder: t('panel.searchExcludePlaceholder'),
                  'aria-label': t('panel.searchExclude'),
                  onChange: event => setSearchExclude(event.target.value),
                }),
              ]),
            ]),
            h('div', { key: 'search-replace', className: 'dsh-files-search-replace-row' }, [
              h('input', {
                key: 'replacement',
                className: 'dsh-files-search-field',
                value: searchReplace,
                placeholder: t('panel.searchReplace'),
                'aria-label': t('panel.searchReplace'),
                onChange: event => setSearchReplace(event.target.value),
              }),
              h('button', {
                key: 'replace-all',
                type: 'button',
                className: 'dsh-files-btn-ghost',
                disabled: searchReplacing || searchLoading || searchQuery.trim() === '',
                title: searchReplacing ? t('panel.replacing') : t('panel.replaceAll'),
                'aria-label': searchReplacing ? t('panel.replacing') : t('panel.replaceAll'),
                onClick: () => {
                  void performProjectReplace()
                },
              }, searchReplacing ? t('panel.replacingShort') : t('panel.replaceAllShort')),
            ]),
            list,
          ]))
        }

        const selectedSearchIndex = Math.min(searchSelected, Math.max(0, searchResults.length - 1))
        let searchLayer = null
        if (searchOpen) {
          const list = searchLoading && searchResults.length === 0
            ? h('div', { key: 'search-loading', className: 'dsh-files-quickopen-status', role: 'status' }, t('panel.searchLoading'))
            : searchError !== ''
              ? h('div', { key: 'search-error', className: 'dsh-files-quickopen-status', role: 'alert' }, searchError)
              : searchQuery.trim() === ''
                ? h('div', { key: 'search-idle', className: 'dsh-files-quickopen-status' }, t('panel.searchPlaceholder'))
                : searchResults.length === 0
                  ? h('div', { key: 'search-empty', className: 'dsh-files-quickopen-status' }, t('panel.searchEmpty'))
                  : h('div', { key: 'search-list', className: 'dsh-files-search-list', role: 'listbox' }, searchResults.map((match, index) => h('button', {
                    key: `${match.path}:${match.line}:${match.column}:${index}`,
                    type: 'button',
                    className: 'dsh-files-search-item',
                    'data-selected': index === selectedSearchIndex ? 'true' : undefined,
                    onMouseEnter: () => setSearchSelected(index),
                    onClick: () => openSearchMatch(match),
                  }, [
                    h('span', { key: 'text', className: 'dsh-files-search-text' }, match.text.trim() || ' '),
                    h('span', { key: 'meta', className: 'dsh-files-search-meta' }, `${match.path}:${match.line}:${match.column}`),
                  ])))
          searchLayer = h('div', {
            key: 'search-layer',
            className: 'dsh-files-quickopen-layer',
            onMouseDown: closeProjectSearch,
          }, h('div', {
            className: 'dsh-files-quickopen dsh-files-search-dialog',
            role: 'dialog',
            'aria-modal': true,
            onMouseDown: event => event.stopPropagation(),
          }, [
            h('input', {
              key: 'input',
              className: 'dsh-files-quickopen-input',
              value: searchQuery,
              autoFocus: true,
              placeholder: t('panel.searchPlaceholder'),
              'aria-label': t('panel.searchInFiles'),
              onChange: event => scheduleProjectSearch(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  closeProjectSearch()
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setSearchSelected(Math.min(selectedSearchIndex + 1, Math.max(0, searchResults.length - 1)))
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setSearchSelected(Math.max(0, selectedSearchIndex - 1))
                } else if (event.key === 'Enter') {
                  event.preventDefault()
                  const selected = searchResults[selectedSearchIndex]
                  if (selected !== undefined) openSearchMatch(selected)
                }
              },
            }),
            list,
          ]))
        }

        const handlePanelKeyDown = (event) => {
          if (event.defaultPrevented || confirmPending || dialog !== null || menu !== null || quickOpen || searchOpen) return
          if (
            (event.metaKey || event.ctrlKey)
            && !event.altKey
            && !event.shiftKey
            && event.key.toLowerCase() === 'p'
          ) {
            event.preventDefault()
            event.stopPropagation()
            openQuickOpen()
          } else if (
            (event.metaKey || event.ctrlKey)
            && !event.altKey
            && event.shiftKey
            && event.key.toLowerCase() === 'f'
          ) {
            event.preventDefault()
            event.stopPropagation()
            openProjectSearch()
          }
        }

        return h('div', {
          ref: panelRef,
          className: locked && composerOverlay
            ? 'dsh-files-panel dsh-files-conversation-view'
            : 'dsh-files-panel',
          'data-dsh-files-panel': true,
          'data-immersive': immersive ? 'true' : undefined,
          'data-locked': locked ? 'true' : undefined,
          'data-mobile': mobile ? 'true' : undefined,
          'data-mobile-sidebar-open': mobile && mobileSidebarOpen ? 'true' : undefined,
          'data-conversation-composer-overlay': locked && composerOverlay ? '' : undefined,
          onKeyDown: handlePanelKeyDown,
        }, [
          h('style', { key: 'styles' }, STYLES),
          header,
          h('input', {
            key: 'upload-files-input',
            ref: fileUploadInputRef,
            type: 'file',
            multiple: true,
            style: { display: 'none' },
            onChange: handleUploadInputChange,
          }),
          h('input', {
            key: 'upload-folder-input',
            ref: (element) => {
              folderUploadInputRef.current = element
              if (element) element.webkitdirectory = true
            },
            type: 'file',
            multiple: true,
            webkitdirectory: '',
            directory: '',
            style: { display: 'none' },
            onChange: handleUploadInputChange,
          }),
          content,
          mobile && mobileSidebarOpen
            ? h('div', {
              key: 'mobile-backdrop',
              className: 'dsh-files-mobile-backdrop',
              onClick: () => setMobileSidebarOpen(false),
            })
            : null,
          (immersive || locked) && mobile && !mobileSidebarOpen
            ? h(TooltipButton, {
              key: 'mobile-sidebar-fab',
              type: 'button',
              className: 'dsh-files-mobile-sidebar-fab',
              title: t('panel.expandSidebar'),
              'aria-label': t('panel.expandSidebar'),
              onClick: () => setMobileSidebarOpen(true),
            }, h(IconFolder, { size: 16 }))
            : null,
          locked && !immersive
            ? h(TooltipButton, {
              key: 'locked-fullscreen',
              type: 'button',
              className: 'dsh-files-locked-fullscreen',
              title: t('panel.fullscreen'),
              'aria-label': t('panel.fullscreen'),
              onClick: () => {
                void toggleImmersive()
              },
            }, h(IconFullscreen, { size: 15 }))
            : null,
          immersive
            ? h(TooltipButton, {
              key: 'immersive-exit',
              type: 'button',
              className: 'dsh-files-immersive-exit',
              title: t('panel.exitFullscreen'),
              'aria-label': t('panel.exitFullscreen'),
              onClick: () => {
                void toggleImmersive()
              },
            }, h(IconExitFullscreen, { size: 16 }))
            : null,
          menuLayer,
          tabMenuLayer,
          dialogLayer,
          quickOpenLayer,
          searchLayer,
          confirmDialog,
        ])
      }
    }

    export const inject = ['slots', 'locale', 'documentPreviews', 'configForms']
    export function apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, TRANSLATIONS))
        const t = ctx.locale.bind(NS)
        const pluginConfigForm = typeof ctx.configForms?.get === 'function' ? ctx.configForms.get('dsh-files') : undefined
        ctx.effect(() => ctx.documentPreviews.register({
          id: PLUGIN_ID,
          extensions: EDITOR_EXTENSIONS,
          priority: 'extension',
          title: () => t('title'),
          loading: 'renderer',
          wrap: true,
        }))
        const FileEditor = createEditor(t)
        ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: PLUGIN_ID,
          locale: NS,
          inject: () => ({ configForm: pluginConfigForm }),
        }, PluginConfigPage)))

        let layout
        try {
          layout = typeof ctx.get === 'function' ? ctx.get('layout') : undefined
        } catch {
          layout = undefined
        }
        let workspaceService
        let uiWorkspace
        let sessionsService
        let uiConversationService
        try {
          workspaceService = typeof ctx.get === 'function' ? ctx.get('workspaces') : undefined
          uiWorkspace = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
          sessionsService = typeof ctx.get === 'function' ? ctx.get('sessions') : undefined
          uiConversationService = typeof ctx.get === 'function' ? ctx.get('uiConversation') : undefined
        } catch {
          workspaceService = undefined
          uiWorkspace = undefined
          sessionsService = undefined
          uiConversationService = undefined
        }
        let dshTasksService
        const getDshTasks = () => dshTasksService
        ctx.inject(['dshTasks'], (scope) => {
          dshTasksService = scope.dshTasks
          scope.effect(() => () => {
            if (dshTasksService === scope.dshTasks) dshTasksService = undefined
          })
        })
        const addWorkspace = async () => {
          if (!uiWorkspace || typeof uiWorkspace.pickDirectory !== 'function') {
            throw new Error(t('panel.addWorkspaceFailed'))
          }
          const path = await uiWorkspace.pickDirectory()
          if (path === null || path === undefined || path === '') return null
          if (!workspaceService || typeof workspaceService.create !== 'function') {
            throw new Error(t('panel.addWorkspaceFailed'))
          }
          const created = await workspaceService.create({ path })
          if (!created || !created.workspaceId) return null
          return { workspaceId: created.workspaceId }
        }
        const openSession = (sessionId) => {
          if (!uiWorkspace || typeof uiWorkspace.openSession !== 'function') return false
          try {
            uiWorkspace.openSession(sessionId)
            return true
          } catch {
            return false
          }
        }

        const askFromEditor = (payload) => {
          if (!payload || typeof payload.text !== 'string' || payload.text.trim() === '') return
          let absolutePath = typeof payload.absolutePath === 'string' ? payload.absolutePath : ''
          if (absolutePath === '' && typeof payload.path === 'string') absolutePath = payload.path
          const target = absolutePath.replace(/[/\\]+$/, '')
          let workspaceId = ''
          let relativePath = typeof payload.path === 'string' ? payload.path : ''
          try {
            const snapshot = workspaceService && workspaceService.list && typeof workspaceService.list.getSnapshot === 'function'
              ? workspaceService.list.getSnapshot()
              : null
            const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
            let best = null
            for (const item of items) {
              if (!item || typeof item.path !== 'string') continue
              const root = item.path.replace(/[/\\]+$/, '')
              if (root === '') continue
              if (target === root || target.startsWith(root + '/') || target.startsWith(root + '\\')) {
                if (best === null || root.length > best.root.length) {
                  best = { workspaceId: item.workspaceId, root }
                }
              }
            }
            if (best !== null) {
              workspaceId = typeof best.workspaceId === 'string' ? best.workspaceId : ''
              if (target !== best.root) {
                relativePath = target.slice(best.root.length).replace(/^[/\\]+/, '').split('\\').join('/')
              }
            }
          } catch {
            // Fall back to the editor's own path when the workspace catalog is unavailable.
          }
          dispatchSelectionAsk({
            text: payload.text,
            path: relativePath,
            absolutePath,
            workspaceId,
          })
          try {
            if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PLUGIN_ID)
          } catch {
            // The session file editor still works when main-panel navigation is unavailable.
          }
        }

        const EditorBody = createBody(FileEditor, { onAskSelection: askFromEditor })
        ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register({
          name: 'sidebar.right.tab.document',
          key: PLUGIN_ID,
          locale: NS,
        }, EditorBody)))

        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PLUGIN_ID,
          order: 23,
          label: () => t('panel.title'),
          locale: NS,
        }, ({ size }) => h(IconEditor, { size: typeof size === 'number' ? size : 16 }))))

        const EditorPanel = createPanel(t, FileEditor)
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PLUGIN_ID,
          locale: NS,
          children: {
            'dsh-files.chat-session': { kind: 'single', scope: 'session' },
          },
        }, props => h(EditorPanel, {
          ...props,
          addWorkspace,
          openSession,
          sessionsService,
          uiConversationService,
          pluginConfigForm,
          askFromEditor,
          getDshTasks,
        }))))

        const SESSION_TAB_ID = 'dsh-files'
        const SESSION_TAB_KIND = 'dsh-files'
        function SessionFilesTab(props) {
          const { useSessions, sessionId, useWorkspaces } = props
          const cwd = useSessions(state => selectSessionDirectory(state, sessionId))
          return h(EditorPanel, {
            key: `${sessionId}:${cwd || ''}`,
            useWorkspaces,
            useMobile: props.useMobile,
            lockedSessionId: sessionId,
            lockedRootPath: cwd || '',
            composerOverlay: props.composerOverlay === true,
            pluginConfigForm,
            askFromEditor,
            getDshTasks,
          })
        }
        function SessionConversationFilesTab(props) {
          return h(SessionFilesTab, { ...props, composerOverlay: true })
        }
        ctx.inject(['sidebarRightTabs'], (scope) => {
          scope.effect(() => scope.sidebarRightTabs.register({
            id: SESSION_TAB_ID,
            kind: SESSION_TAB_KIND,
            priority: 'extension',
            title: () => t('panel.sessionTabTitle'),
            guide: [{
              id: 'file-editor',
              order: 20,
              title: () => t('panel.sessionTabTitle'),
              icon: IconEditor,
            }],
          }), 'dsh-files: session tab type')
          scope.effect(() => scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
            name: 'sidebar.right.pane.tab',
            key: SESSION_TAB_ID,
            locale: NS,
          }, SessionFilesTab)), 'dsh-files: session tab body')
          scope.effect(() => scope.slots.inject('sidebar.right.pane.tab.title', () => scope.slots.register({
            name: 'sidebar.right.pane.tab.title',
            key: SESSION_TAB_ID,
          }, props => h(SessionFilesTabTitle, { ...props, t }))), 'dsh-files: session tab title')
          scope.effect(() => scope.slots.inject('sidebar.right.tab.guide.entry', () => scope.slots.register({
            name: 'sidebar.right.tab.guide.entry',
            key: SESSION_TAB_ID,
            locale: NS,
          }, props => h(SessionFilesGuideEntry, { ...props, t }))), 'dsh-files: session tab guide')
        })
        const sessionFilesEnabled = () => {
          try {
            return pluginConfigForm?.getSnapshot?.().value?.showSessionFiles !== false
          } catch {
            return true
          }
        }
        ctx.effect(() => ctx.slots.inject('conversation.view', () => {
          let disposeEntry
          const sync = () => {
            const enabled = sessionFilesEnabled()
            if (enabled && !disposeEntry) {
              disposeEntry = ctx.slots.register({
                name: 'conversation.view',
                id: SESSION_TAB_ID,
                order: 20,
                label: () => t('panel.sessionViewTitle'),
                locale: NS,
              }, SessionConversationFilesTab)
            } else if (!enabled && disposeEntry) {
              const dispose = disposeEntry
              disposeEntry = undefined
              dispose()
            }
          }
          sync()
          const unsubscribe = pluginConfigForm && typeof pluginConfigForm.subscribe === 'function'
            ? pluginConfigForm.subscribe(sync)
            : undefined
          return () => {
            if (typeof unsubscribe === 'function') unsubscribe()
            if (typeof disposeEntry === 'function') {
              const dispose = disposeEntry
              disposeEntry = undefined
              dispose()
            }
          }
        }), 'dsh-files: session view tab')
    }
