# dsh-files

File editor for DeepSeek Harness. Its editor opens in the right sidebar, uses the
built-in workspace file tree for directories, edits text files, and previews
Markdown.

Repository: <https://github.com/shaowenchen/dsh-files>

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

If the profile already records a local `file:` install, remove the local
dependency and add the GitHub source:

```sh
dsh plugin --profile web remove dsh-files
dsh plugin --profile web add github:shaowenchen/dsh-files
```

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

Requirements: DSH `^0.3.0-rc.4`, Node.js `>= 22`.

## Development

The browser client is bundled with esbuild so it can carry CodeMirror and its
language packages without runtime npm dependencies:

```sh
npm install
npm run build
```

`client.js` at the repository root is the built artifact; `src/client.js` is the
source.

## Usage

- The left sidebar shows a **File editor** entry. It opens a standalone page with a
  workspace directory tree on the left and the editor or Markdown preview on the
  right. The workspace picker, **Add workspace** (folder picker that registers the
  chosen directory), and refresh sit above the tree on the left; hidden entries
  are listed like ordinary entries. The editor is independent of Sessions,
  remembers the last opened Workspace, expanded folders, open tabs, and active
  file, and confines writes to it.
- **CodeMirror 6 editor**: syntax highlighting, line numbers, bracket matching,
  multiple cursors, undo/redo, indentation, autocomplete, and find/replace
  (`Ctrl/Cmd+F`). Open files stay in tabs with dirty indicators and close buttons;
  `Ctrl/Cmd+S` saves the active file.
- **Quick open**: `Ctrl/Cmd+P` (or the search icon) lists workspace files and
  fuzzy-matches by name or path; Enter opens the selected file.
- **Search in files**: `Ctrl/Cmd+Shift+F` searches file contents across the
  Workspace and opens a match at its line. Search supports case sensitivity, whole
  words, regular expressions, include/exclude globs, ignored files, and replace-all
  with regex capture references.
- **File management**: create files and folders, rename or delete files and
  folders, copy/cut/paste entries, refresh the tree, and copy absolute or relative
  paths from the right-click menu. Drag a file or folder onto another folder in the
  tree to move it; moves use rename and fall back to copy-then-delete on
  filesystems that reject rename/hardlinks. Use the toolbar button or a context
  menu's **Open in file manager** action to open the active file's folder or the
  selected folder in the system file manager. New names may contain `/` to create nested paths; copying into a
  name that already exists produces `name 2.ext`, `name 3.ext`, and so on. The tree
  uses natural sorting and refreshes automatically when files change on disk; open
  editors reload clean files and flag dirty ones when their file changes externally.
- **Tree filter**: the filter field above the tree keeps files whose names contain
  the query, along with the expanded parent folders needed to show them.
- **File type icons**: the file tree, tabs, and quick-open results use distinct
  icons for code, config, Markdown, images, PDF, Office, archives, and other file
  types instead of one generic file icon.
- **Tree navigation**: files and folders are always sorted directories-first by
  natural name order; opening a file reveals its parent folders, and folder context
  menus can recursively expand or collapse a subtree.
  Click with `Ctrl/Cmd` to toggle entries, `Shift` to select a range, and use the
  folder context menu to select all visible entries; copy/cut/delete and dragging
  act on the selected roots.
- **Encoding and line endings**: files are read as UTF-8, UTF-8 BOM, UTF-16 LE/BE,
  or detected legacy encodings (for example GBK/GB18030, Big5, Shift JIS, EUC,
  Windows code pages); saving re-encodes with the detected encoding and the
  dominant CRLF/LF/CR line ending. The editor toolbar lets you choose the save
  encoding and line ending, or reload the file with the selected encoding.
- **Recovery and delete**: unsaved editor drafts are kept in browser storage and
  restored after a reload; deleting moves files to the Linux Trash when available,
  closes clean tabs, and keeps dirty tabs so their text can still be saved back.
  Destructive and discard confirmations use an in-panel dialog instead of
  `window.confirm`, which browsers or embedded webviews may suppress.
- **New session from a folder**: right-click a folder (or the Workspace root) and
  choose **New session here**, use the folder-row quick action, or use the
  Workspace-header session button. The session is
  created with that folder as its working directory and attached to the currently
  opened Workspace; no new Workspace/session directory is created. Its title is
  based on the directory path relative to the currently opened Workspace: one
  level uses the name, two levels join with `/` (`a/b`), and deeper paths omit the
  middle and join the first and last with `...` (`a/b/c/d` becomes `a...d`);
  collisions add a numeric suffix such as `(2)`.
- **Inline chat**: the chat panel sits at the bottom of the file preview area,
  spanning its width. Its target follows the opened file or folder (the file's
  parent directory is the session working directory). The first message creates the
  matching Workspace/session if needed; recent user/assistant text and running state
  are shown inline while the full session remains available in the session list.
- The built-in workspace file tree (the folder toggle in a preview header, or the
  built-in Files page) browses directories.
- Opening a common text or source file selects the **Editor** viewer, which shows
  an editable file with `Ctrl/Cmd+S` saving.
- `.md` / `.markdown` files open in a rendered preview; switch between **Preview**
  and **Edit** in the editor toolbar. Preview renders the current draft.
- `.pdf` files open in an embedded PDF viewer in the editor area, with reload and
  open-in-new-tab actions.
- PNG, JPEG, GIF, WebP, BMP, ICO, and SVG files open in an image viewer.
- Word, Excel, and PowerPoint files open in an embedded preview converted to PDF by
  the Host Office Kit.
- **Save** writes the file back through the Host, guarded by the version that was
  read. A conflict offers reloading from disk or overwriting, and read-only
  Sessions or files outside the writable workspace show a read-only banner.
- The file header's viewer menu keeps the built-in Code, Markdown, and Plain text
  previews available for switching back.

See [docs/DETAIL.md](docs/DETAIL.md) for usage, safety rules, and limitations.
