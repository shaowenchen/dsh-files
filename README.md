# dsh-files
English | [简体中文](./README.zh-CN.md)

File editor for DeepSeek Harness. Its editor opens in the right sidebar, uses the
built-in workspace file tree for directories, edits text files, and previews
Markdown, PDF, images, and Office documents.

Repository: <https://github.com/shaowenchen/dsh-files>

## Overview

### Plugin

A file editor in the right sidebar.

It works directly with the workspace file tree: browse directories, edit text files, and preview Markdown, PDF, images, and Office documents.

![Files plugin](docs/images/dsh-files-plugin.png)

### Session

The editor opens next to the conversation.

Open it inside a session to read and edit files side by side with the chat, so changes are visible without switching windows.

![Files plugin in a session](docs/images/dsh-files-plugin-session.png)

![File editor in a session](docs/images/dsh-files-session.png)

## Install

Install the latest version straight from GitHub (the default `master` branch):

```sh
dsh plugin --profile web add github:shaowenchen/dsh-files
```

`dsh plugin` installs the package into the profile's `node_modules` and adds
`dsh-files` to the profile's `dsh.profile.bundles` automatically (the package
declares `dsh.bundle.patch`). Restart `dsh web` afterwards.

The same install is available from **Plugins** > **Add plugin** by entering:

```text
github:shaowenchen/dsh-files
```

To pin a specific commit, append `#<commit>`:

```sh
dsh plugin --profile web add github:shaowenchen/dsh-files#<commit>
```

### Switching from a local checkout

Local `link:` and `file:` installs are deprecated and must not be used for this
plugin. The profile must install `dsh-files` from GitHub. If the profile still
records a local dependency, replace it once:

```sh
dsh plugin --profile web remove dsh-files
dsh plugin --profile web add github:shaowenchen/dsh-files
```

Changing the local checkout alone does not update the profile. Commit and push
the changes to GitHub first, then update the profile from the GitHub source:

```sh
git push origin master
dsh plugin --profile web update dsh-files
```

You can also re-run `dsh plugin --profile web add github:shaowenchen/dsh-files`.
Run these commands when no sessions are running, then restart `dsh web`.

### Upgrade

```sh
dsh plugin --profile web update dsh-files
# or re-run the install command:
dsh plugin --profile web add github:shaowenchen/dsh-files
```

### Uninstall

```sh
dsh plugin --profile web remove dsh-files
```

## Requirements

- DSH `>=0.3.0-rc.1 <0.5.0`
- Node.js `>= 22`

## Configuration

The plugin adds two optional settings under Plugins → Files → Settings:

- **Show recycle bin** controls whether `.recycle` is shown in the workspace
  tree; deleted files and folders still move there when hidden.
- **Show Files in sessions** controls whether the **Files** tab appears in
  Session view tabs. The standalone Files page and right-sidebar **File editor**
  remain available when the tab is hidden.

Installing the bundle adds the profile entry automatically, and the editor is
driven by the selected Workspace and browser-stored UI state.

Optional host capabilities:

- ripgrep (`rg`) for file indexing, Quick open, project search, and replace.
  When it is unavailable, those actions report a clear error.
- The Host Office Kit for Word, Excel, and PowerPoint previews.
- A system file manager opener: `xdg-open` or `gio open` on Linux, `open` on
  macOS, and `explorer.exe` on Windows.
- `zip` on the Host for folder downloads (files download directly).
- Linux Trash as a fallback when the workspace `.recycle` folder cannot be used.

Browser state such as the selected Workspace, open tabs, active file, expanded
folders, tree filter and scroll position, preview/editor scroll position,
preview/edit view mode, sidebar collapse, outline height, target Session,
immersive layout, and unsaved drafts is stored in
`localStorage` under `dsh.files.*` keys. Switching to another page and returning
restores the same editor state.

## Usage

### Example workflow

1. Open **File editor** from the left sidebar.
2. Choose an existing Workspace, or click **Add workspace** and select a project
   folder.
3. Expand folders and click a file such as `src/example.ts` or `docs/guide.md`.
   Text files open in the **Editor**; Markdown files open in a rendered preview
   and can switch between **Preview** and **Edit**.
4. Edit the file; it auto-saves while dirty, or press `Ctrl/Cmd+S` to save
   immediately. If the file changed on disk, choose to reload or overwrite.
5. Use `Ctrl/Cmd+P` to jump to a file, or `Ctrl/Cmd+Shift+F` to search across the
   Workspace.
6. Right-click a folder for **New session here**, **Open in file manager**,
   recursive expand/collapse, copy/cut/paste, rename, and delete. The toolbar
   file-manager button opens the current file's folder.
7. Use the Session button above the file tree or a file tab's **Open session**
   action to create or reuse the directory Session and jump to it, or use the
   bottom chat entry to send a message while staying in the file preview.

### Features

- **File editor page**: the left sidebar shows a **File editor** entry. It opens
  a standalone page with a workspace directory tree on the left and the editor or
  Markdown preview on the right. The workspace picker, **Add workspace** (folder
  picker that registers the chosen directory) sit above the tree on the left;
  hidden entries are listed like ordinary entries. The editor is
  independent of Sessions and remembers the last opened Workspace, expanded
  folders, open tabs, and active file, and confines writes to it. The directory
  sidebar width can be dragged between 220px and 560px (also capped at 42% of
  the panel) and is remembered; double-click its handle to reset. Its default
  width is capped at 240px. The icon row above the tree combines New file and
  New folder into one menu button, and the sidebar collapse button sits at the
  top-right of the tree header. When the
  sidebar is collapsed to the narrow rail, the rail width tracks the width of
  the active top file tab, and the expand header aligns with the 34px tab row.
  The mobile
  file-tree drawer has the same resize handle, capped at 88vw, with its own
  remembered width.
- **Session file editor**: Session view tabs can include a **Files** tab (shown
  by default and controlled by **Show Files in sessions**), and the right sidebar
  guide offers the same **File editor** page scoped to the current Session.
  The session-scoped editor omits its redundant internal title bar to
  preserve canvas height, with fullscreen and mobile file-tree controls floating
  at the panel edge. It browses, previews, and edits files under the Session's
  working directory with the Workspace picker, **Add workspace**, and new Session
  actions hidden, so the directory cannot be switched; chat stays in the native
  Session view.
- **Mobile layout**: on narrow screens the file tree becomes an overlay drawer
  opened from the panel header (and from a floating button in fullscreen) and
  closes after opening a file or tapping the backdrop. The editor uses a 16px
  font, hides line numbers, and focuses when Edit is selected; the editor area
  yields height to the on-screen keyboard through `visualViewport`. The toolbar
  is one row with Preview/Edit and More; encoding, line endings, decode,
  and open-in-browser sit in the More menu. Inline chat uses the fixed compact
  bottom native composer with its status row; it can be minimized, expanded into
  the full chat tab, or jumped to the session details. Entering fullscreen with an open
  file no longer opens the file tree
  automatically. The minimap is hidden, and the left header,
  touch targets, dialogs, and inputs are sized for phones. Immersive fullscreen
  fills the viewport with a fixed `100dvh` layer, respects safe-area insets, and
  keeps the mobile layout in landscape orientation.
- **CodeMirror 6 editor**: syntax highlighting, line numbers, bracket matching,
  multiple cursors, undo/redo, indentation, autocomplete, and find/replace
  (`Ctrl/Cmd+F`). Open files stay in tabs with dirty indicators and close
  buttons; `Ctrl/Cmd+S` saves the active file. Content edits are auto-saved once
  per second while the tab is dirty. The editor toolbar shows the current
  character count and updates as the text changes, broken down into Chinese and
  English character counts. Left-button drag selection
  works across characters and multiple lines in Edit, Markdown/plain preview,
  and chat output, using a consistent blue selection highlight. The desktop
  toolbar keeps encoding selection, decode-with-encoding, and open-in-browser as
  icon actions whose text appears on hover; the mobile More menu keeps text
  labels for those actions. In Edit mode, selection works dragging forward,
  backward, or via Shift-click from the current caret; dragging in the
  line-number gutter uses the pointer position for character-level selection
  rather than whole-line snapping. The toolbar has no Save button;
  auto-save runs while dirty and `Ctrl/Cmd+S` still saves immediately.
- **Find and replace**: the editor toolbar has a find button and a winc-style
  floating bar at the top-right of the edit area. `Ctrl/Cmd+F` opens find,
  `Ctrl/Cmd+R` opens replace, `F3` / `Ctrl/Cmd+G` and `Shift+F3` /
  `Shift+Ctrl/Cmd+G` move between matches, and `Escape` closes it. The bar
  supports match count, case-sensitive, whole-word, regex, previous/next,
  expandable replace row, replace one/all, and select-all-matches. Opening find
  from Markdown or plain preview switches to Edit mode so the same bar is used.
- **Deleted files and directories**: deleting an open file or its parent folder
  from the file tree keeps the tab, preserves its content, and marks it
  **Deleted** instead of closing it; external deletion behaves the same way.
  Auto-save pauses while deleted, and a manual save recreates the file (and its
  parent folders). If the current directory disappears, the directory context
  repeatedly rolls back to the next parent until it reaches an existing folder.
- **Minimap**: text previews and the code editor show a compact minimap on the
  right side of the file pane. Click or drag it, or use the mouse wheel, arrow
  keys, Page Up/Page Down, Home, and End to scroll quickly.
- **Tab actions**: right-click an open file tab for **Close tab**,
  **Close other tabs**, **Close tabs to the right**, and **Close all tabs**;
  closing dirty tabs asks for confirmation.
- **Quick open**: `Ctrl/Cmd+P` (or the search icon) lists workspace files and
  fuzzy-matches by name or path; Enter opens the selected file.
- **Search in files**: `Ctrl/Cmd+Shift+F` searches file contents across the
  Workspace and opens a match at its line. Search supports case sensitivity,
  whole words, regular expressions, include/exclude globs, ignored files, and
  replace-all with regex capture references.
- **File management**: create files and folders, rename or delete files and
  folders, copy/cut/paste entries, and copy absolute or relative paths from the
  right-click menu. When the dsh-tasks plugin is available, selected files also
  offer **Add to Tasks**, creating one to-do per selected entry. Drag a file or folder onto another folder in
  the tree to move it; moves use rename and fall back to copy-then-delete on
  filesystems that reject rename/hardlinks. Use the toolbar button or a context
  menu's **Open in file manager** action to open the active file's folder or the
  selected folder in the system file manager. New names may contain `/` to create
  nested paths; copying into a name that already exists produces `name 2.ext`,
  `name 3.ext`, and so on. The tree uses natural sorting and refreshes
  automatically when files change on disk; upload files or whole folders from
  the header picker, the folder context menu, or by dropping them from the OS
  onto the tree (dropped folders are traversed recursively), and download files
  directly or folders as ZIP archives from the context menu. Open editors reload clean files and
  flag dirty ones when their file changes externally. The active tab also polls
  the file version every two seconds so external edits still refresh when the
  filesystem watcher cannot observe them. The watch stream also polls the entry
  list of watched directories every 1.5 seconds as a fallback for filesystems
  where `fs.watch` emits no events, so the left tree updates without a manual
  refresh. Directory events reload only the affected loaded folders, and a
  root-level change refreshes the root instead of every expanded folder.
- **Recycle bin**: deleted files and folders move to `.recycle` under the root
  of the Workspace that owns the current Session (or the selected Workspace),
  preserving their relative paths. Session file views share that Workspace
  recycle bin instead of creating one in each Session directory. The folder is
  created at the Workspace root, shown by default, and can be hidden with the
  **Show recycle bin** plugin setting. Deleting inside `.recycle` removes items
  permanently; the recycle bin folder itself cannot be deleted.
- **Tree filter**: the filter field above the tree keeps files whose names contain
  the query, along with the expanded parent folders needed to show them.
- **File type icons**: the file tree, tabs, and quick-open results use distinct
  icons for code, config, Markdown, images, PDF, Office, archives, and other file
  types instead of one generic file icon.
- **Tree navigation**: files and folders are always sorted directories-first by
  natural name order; opening a file reveals its parent folders, and folder
  context menus can recursively expand or collapse a subtree. Click with
  `Ctrl/Cmd` to toggle entries, `Shift` to select a range, and use the folder
  context menu to select all visible entries; copy/cut/delete and dragging act on
  the selected roots.
- **Encoding and line endings**: files are read as UTF-8, UTF-8 BOM, UTF-16
  LE/BE, or detected legacy encodings (for example GBK/GB18030, Big5, Shift JIS,
  EUC, Windows code pages); saving re-encodes with the detected encoding and the
  dominant CRLF/LF/CR line ending. The editor toolbar lets you choose the save
  encoding and line ending, or decode the file again with the selected encoding.
- **Recovery and delete**: unsaved editor drafts are kept in browser storage and
  restored after a reload; deleting moves files and folders to the workspace
  `.recycle` folder, keeps tabs open with a Deleted status, and lets a manual
  save recreate the file. Destructive, discard, and Replace all confirmations use an in-panel
  dialog instead of `window.confirm`, which browsers or embedded webviews may
  suppress.
- **New session from a folder**: right-click a folder (or the Workspace root) and
  choose **New session here**, use the folder-row quick action, or use the
  Workspace-header session button. At the Workspace root, the Session title is the
  current root directory name (the Workspace title, or the folder basename when
  no title is available); the session button creates a new Session with that
  name, while the file chat entry reuses an existing matching regular Session.
  For a subfolder, if a Session with the directory-derived title already
  exists for that folder, it is reused and opened instead of creating a duplicate;
  otherwise a Session is created with that folder as its working directory and
  attached to the currently opened Workspace. No new Workspace/session directory
  is created. Every target directory uses its own directory name (basename) as
  the Session title; the Workspace root uses the Workspace title or root basename.
  Reuse excludes subagent and archived Sessions. No numeric collision suffix is
  added.
- **Open session**: the Session button above the tree targets the active file's
  parent folder, the clicked folder, or the Workspace root, creates or reuses the
  matching directory Session, and navigates to it. Each file tab's context menu
  also offers **Open session** for that file's folder.
- **Inline chat entry**: the plugin file preview area has a bottom chat panel
  fixed to the bottom of the preview. A fixed status row shows the turn status,
  an auto-scrolling latest-output ticker, expand, jump-to-session-details, and
  minimize buttons; the native DSH composer sits directly below it, without a
  separate transcript list, reusing the same native conversation composer as
  the home/Session view. The panel auto-sizes to the status row and composer;
  minimizing collapses it into a floating chat button whose state is also
  remembered. Expanding opens a dedicated **Chat** tab with a chat icon in the
  file tab strip; that tab embeds the full native DSH Conversation view and
  composer for the target Session (native turn sending, stop while running,
  attachments, and model/access controls), while file editing stays available in
  its own tabs. The jump button opens the current Session details in the native
  Session page. If a remembered chat Session no longer exists, was removed, or
  has been archived, the stale mapping is cleared and a fresh Session is created
  automatically so the inline composer recovers; archived Sessions cannot run
  anyway. When a chat turn finishes, the file tree and open file tabs
  refresh automatically.
- The built-in workspace file tree (the folder toggle in a preview header, or the
  built-in Files page) browses directories.
- Opening a common text or source file selects the **Editor** viewer, which shows
  an editable file with `Ctrl/Cmd+S` saving.
- `.md` / `.markdown` files open in a rendered preview; switch between **Preview**
  and **Edit** in the editor toolbar. Preview renders the current draft. When a
  Markdown file is active, a heading outline is docked to the bottom of the file
  tree and grows upward; drag its top edge (or use the arrow keys) to adjust its
  height, which is remembered in the browser. Clicking anywhere on the outline
  header collapses or expands it (also remembered). Clicking a heading scrolls Preview or Edit to
  that line.
- **Fullscreen editing**: with a file open, use the header's fullscreen button to
  enter an immersive view. It keeps the folder sidebar visible (which can be
  collapsed and expanded, with that state remembered), keeps the bottom chat
  entry visible, hides the panel header, and requests native browser fullscreen
  when available; exit with the floating button or `Esc`.
- `.pdf` files open in an embedded PDF viewer in the editor area, with
  open-in-new-tab action.
- PNG, JPEG, GIF, WebP, BMP, ICO, and SVG files open in an image viewer with
  zoom-out, zoom-in, Fit to window, Actual size, and Ctrl/Cmd+wheel zoom controls,
  plus open-in-new-tab.
- Word, Excel, and PowerPoint files open in an embedded preview converted to PDF
  by the Host Office Kit.
- Text, Markdown, and source files have an **Open in browser** action in the
  editor toolbar (and mobile More menu); the same action is available for
  browser-viewable files from the file and tab context menus. PDF, Office, and
  image previews also keep their open-in-new-tab action.
- **Save** writes the file back through the Host, guarded by the version that was
  read. A conflict offers reloading from disk or overwriting, and read-only
  Sessions or files outside the writable workspace show a read-only banner.
- The file header's viewer menu keeps the built-in Code, Markdown, and Plain text
  previews available for switching back.

See [docs/DETAIL.md](docs/DETAIL.md) for usage, safety rules, and limitations.

## Development and testing

The browser client is bundled with esbuild so it can carry CodeMirror and its
language packages without runtime npm dependencies:

```sh
npm install
npm run build
```

`client.js` at the repository root is the built artifact; `src/client.js` is the
source.

Local `link:` and `file:` installs are deprecated. After changing and testing
this checkout, push the commit to GitHub and update the profile from the GitHub
source with `dsh plugin --profile web update dsh-files`.

There is no automated test script in this repository yet. After building, basic
syntax checks are available:

```sh
node --check index.js
node --check client.js
node --check src/client.js
```

## License

MIT. See [LICENSE](./LICENSE).
