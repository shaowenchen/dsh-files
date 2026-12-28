# File editor

This plugin adds an editable file view to the right sidebar of the DSH Web UI.

- **Compatibility** — supports DSH `>=0.3.0-rc.1 <0.5.0`. Session-scoped
  workspace authorization reads `WorkspaceFileScope.roots` on newer DSH and
  falls back to the legacy `workspaceRoot` field where it is still provided;
  Workspace-scoped routes resolve the default environment's main directory on
  DSH 0.4 and fall back to the legacy `Workspace.path` field.

## What it does

- **Left sidebar page** — the sidebar gains a **File editor** entry. The page has a
  workspace directory tree beside the editor. The left column carries the workspace
  picker, **Add workspace**, and tree refresh; hidden entries are listed like
  ordinary entries. Adding one
  picks a directory through the host folder picker and registers the Workspace.
  Expand folders and click a file to open it. The page is independent of Sessions:
  switching workspaces only changes the opened folder, and the last opened
  Workspace, expanded folders, open tabs, active file, and chat target are
  remembered in browser storage, along with tree filter and scroll position,
  preview/editor scroll positions and view mode, collapsed sidebar, immersive
  layout, outline height, chat minimized state, and mapped chat Session.
  The directory sidebar width is draggable within 220–560px (capped at 42% of
  the panel), double-click resets it, and the width persists. When collapsed to
  the narrow rail, the rail width tracks the active top file tab, and the
  expand header aligns with the 34px tab row. The default width is capped at
  240px. The icon row above the tree has one new-entry icon that opens a dialog
  with a File/Folder type selector, and the sidebar collapse button is at the
  top-right of the tree header. User-facing actions are icon buttons with
  English hover labels and `aria-label` text. The mobile drawer
  has the same handle, is capped at 88vw, and stores its own width. Switching to
  another page and back restores them. Selecting another file or
  workspace asks before discarding unsaved edits.
- **Directory browsing** uses the existing workspace file tree. Open it with the folder toggle in a file preview header, or open the built-in Files page. Clicking a file in the tree opens it in the current pane.
- **Session file editor** — Session view tabs can include a **Files** tab (shown by default; the plugin bundle's **Show Files in sessions** volatile setting hides or shows it), and the right sidebar guide offers the same **File editor** page scoped to the current Session. Session-scoped editors omit the redundant internal title bar to maximize canvas height; fullscreen and mobile file-tree controls are floating buttons at the panel edge. The view reuses the tree, editor, previews, search, and file operations with the Session's working directory as the fixed root; the Workspace picker, Add workspace, and new-Session actions are hidden, so the directory cannot be switched. Tab, expanded-folder, and draft state is stored per Session; chat stays in the native Session view.
- **Mobile layout** — narrow viewports use an overlay file-tree drawer opened from the panel header, with a floating sidebar button in immersive fullscreen; selecting a file or tapping the backdrop closes it. On phones the editor uses a 16px font with the line-number gutter hidden and focuses when Edit is selected; a `visualViewport` listener pads the panel so the on-screen keyboard does not cover the editor. The toolbar becomes one row with icon-only Preview/Edit and More controls, and encoding, line ending, decode, and open-in-browser controls live in the More menu. Inline chat uses the fixed compact bottom native composer with its status row; it can be minimized, expanded into the full chat tab, or jumped to the session details. Fullscreen no longer auto-opens the tree when a file is open, the minimap is hidden, and touch targets, menu items and inputs are enlarged. Immersive fullscreen is a fixed `100dvh` viewport layer with safe-area insets and stays in the mobile layout when the phone rotates to landscape.
- **Editing** uses CodeMirror 6 with syntax highlighting, line numbers, bracket matching, multiple cursors, undo/redo, indentation, autocomplete, and find/replace (`Ctrl/Cmd+F`). Open files stay in tabs with dirty indicators and close buttons; each tab preserves its editor and undo state. `Ctrl/Cmd+S` saves the active file; content edits also auto-save once per second while dirty, and the toolbar has no Save button. The editor toolbar shows the current character count and updates as the text changes, broken down into Chinese and English character counts. Left-button drag selection works across characters and multiple lines in Edit, Markdown/plain preview, and chat output, using a consistent blue selection highlight; dragging from links or images starts a text selection instead of a native drag. Edit selection works forward, backward, and via Shift-click from the current caret; dragging in the line-number gutter also follows the pointer position for character-level selection rather than whole-line snapping. Desktop encoding, line ending, decode-with-encoding, and open-in-browser actions are icon buttons whose English labels appear on hover; the mobile More menu uses the same icon actions, with field labels for encoding and line ending.
- **Find and replace** — the editor toolbar has a find button and a winc-style floating search bar at the top-right of the edit area. `Ctrl/Cmd+F` opens find, `Ctrl/Cmd+R` opens replace, `F3`/`Ctrl/Cmd+G` and `Shift+F3`/`Shift+Ctrl/Cmd+G` navigate matches, and `Escape` closes it. The bar supports match count, case-sensitive, whole-word, regex, previous/next, expandable replace row, replace one/all, and select-all-matches; opening find from Markdown/plain preview switches to Edit mode so the same bar is reused.
- **Deleted files and directories** — deleting an open file or an ancestor directory from the file tree no longer closes its tabs. The tab and content stay mounted, carry a **Deleted** status, and external deletion is detected the same way. Auto-save is paused while deleted; a manual save can recreate the file and missing parent directories. When the current directory disappears, the directory context rolls back through each parent until an existing directory is found.
- **Recycle bin** — deleted files and folders move to `.recycle` at the root of the Workspace that owns the Session (or the selected Workspace), preserving their relative paths with numeric suffixes when a destination already exists. Session file views browse their own Session directory but share that owning Workspace recycle bin instead of creating a `.recycle` directory inside each Session directory; a Session without a Workspace falls back to its own root. Listing a root creates `.recycle` at the Workspace root when possible, it participates in the normal directory sort, and the plugin bundle's **Show recycle bin** volatile setting hides or shows it without disabling recycle-bin deletion. Deleting items inside `.recycle` removes them permanently, and `.recycle` itself cannot be deleted; Linux Trash remains a fallback only when the workspace recycle bin cannot be used.
- **Minimap** — text previews and the code editor render a compact minimap on the right side of the file pane. Clicking or dragging it, or using the mouse wheel, arrow keys, Page Up/Page Down, Home, or End, scrolls the active viewport quickly.
- **Tab actions** — right-click an open file tab for **Close tab**, **Close other tabs**, **Close tabs to the right**, and **Close all tabs**; closing dirty tabs uses the in-panel confirmation.
- **Quick open** — `Ctrl/Cmd+P` (or the search icon in the Workspace header) fetches and caches the Workspace file list from the Host, then fuzzy-matches it as a case-insensitive subsequence with word-boundary, filename, density, and path-length scoring; per-file folded character arrays are prepared once and query scoring is deferred so typing stays responsive. Enter opens the selected file.
- **Search in files** — `Ctrl/Cmd+Shift+F` (or the search icon) runs a content search across the Workspace with `rg`, lists matching lines, and opens a result at its line. Options include case sensitivity, whole-word matching, regular expressions, comma-separated include/exclude globs, and searching ignored files. **Replace all** rewrites the matched files while preserving UTF-8/UTF-8 BOM/UTF-16 BOM and detected legacy encodings plus the file's CRLF/LF/CR line endings; regex replacements support `$1`, `${name}`, `\1`, `\n`, and `\t`, while literal replacements are taken verbatim.
- **Markdown preview** is the default for `.md` and `.markdown` files. Switch between Preview and Edit in the editor toolbar; Preview renders the current draft. The left panel shows a scrollable heading outline docked to the bottom of the file tree and growing upward for the active Markdown file; clicking anywhere on its header collapses/expands it (state persisted), and its top edge is a drag handle (also keyboard-adjustable) whose height persists in browser storage. Clicking an outline entry scrolls Preview to that heading or moves the CodeMirror editor to the heading line.
- **Fullscreen editing** — when a file is open, the panel header's fullscreen button switches to an immersive layout that keeps the folder sidebar and bottom chat entry visible, with a sidebar collapse/expand control whose state is persisted, hides the panel header, and requests native browser fullscreen when supported. A floating exit button and `Esc` leave the mode.
- **PDF preview** — `.pdf` files open in an embedded viewer in the editor area with an open-in-new-tab action; the Host serves PDF bytes from the opened Workspace.
- **Image preview** — PNG, JPEG, GIF, WebP, BMP, ICO, and SVG files open in an image viewer with zoom out/in, Fit to window, Actual size, Ctrl/Cmd+wheel zoom, and open-in-new-tab actions.
- **Open in browser** — text, Markdown, and source files expose an Open in browser link in the editor toolbar (also in the mobile More menu); browser-viewable image, PDF, and text types also have this action in the file-tree and file-tab context menus. The link opens the raw file through the authenticated file route in a new browser tab.
- **Office preview** — Word, Excel, and PowerPoint files (`.doc`, `.docx`, `.xls`, `.xlsx`, `.ppt`, `.pptx`) are converted to PDF by the Host Office Kit and shown in an embedded viewer; conversion errors and an unavailable converter are reported in the preview.
- **File actions** — right-click a file or folder for the applicable actions: Open, New file/folder, Upload files/folder, Download (files directly, folders as ZIP), Rename, Delete, Copy, Cut, Paste (a folder), Refresh, Copy path, Copy relative path, and **Open in file manager**. Folders are created, renamed, and removed recursively inside the opened Workspace. Dragging a file or folder onto a folder (or the tree background for the Workspace root) moves it there; dropping into itself or a descendant is rejected. Moves use an atomic rename when supported and fall back to copy-then-delete on filesystems that reject rename/hardlinks. Dragging files or folders from the OS onto the tree uploads them, traversing dropped directories recursively. Uploads overwrite existing files; the Host route streams files directly and folders through the system `zip` command. The toolbar button and context menus run the Host's system file manager (`xdg-open`/`gio`, `open`, or `explorer.exe`) on the selected folder, or on the active file's containing folder.
- **winc-compatible file semantics** — the tree sorts directories first and names naturally (`file2` before `file10`); new file/folder names may contain `/` to create nested paths; copying into an occupied name auto-renames the copy to `name 2.ext`, `name 3.ext`; renamed/moved expanded folders keep their expansion and tab paths; case-only renames use a temporary name so they work on case-insensitive filesystems; a Host filesystem watcher refreshes loaded tree directories automatically. The tree filter shows matching names and their expanded ancestor folders.
- **Tree navigation** — the tree is always sorted directories first by natural name order, with no extra sort/details/compact buttons. Folder context menus recursively expand a subtree (bounded to 1,000 folders and 50,000 entries, skipping symlink folders) or collapse it together with its descendants. Opening a file from quick open, search, or the tree expands and loads its ancestor folders.
- **File type icons** — file rows, tabs, and quick-open results render the built-in file-type glyph for each path, so JavaScript/TypeScript, Python, Rust, JSON/YAML, Markdown, images, PDF, Word/Excel/PowerPoint, archives, and other categories are visually distinct.
- **Multi-selection** — plain click keeps the existing open/toggle behavior, `Ctrl/Cmd` click toggles a row in the selection, and `Shift` click selects the visible range from the anchor. The directory context menu offers selecting all visible rows. Copy, cut, paste, delete, copied paths, and drag-move operate on the selected roots (children of a selected folder are skipped); rename remains single-item.
- **External changes** — the Host watcher watches the Workspace root plus the currently expanded folders (non-recursively, capped per connection) and sends changed relative paths to the page. The watch stream also polls directory-entry snapshots every 1.5 seconds, so the tree still auto-refreshes on filesystems where `fs.watch` emits nothing. Only the affected loaded directories reload; clean open editors reload the new content, and dirty editors keep their draft and show the stale/conflict banner instead of overwriting local edits. The active tab also polls the file version every two seconds as a fallback when the watcher cannot observe an external edit.
- **Unsaved draft recovery** — a dirty editor writes its text, base version, and timestamp to bounded browser storage after a short debounce. On reopening the file, a newer draft is restored; if the disk version changed meanwhile, the editor starts in the stale/overwrite state. Saving or reloading from disk removes the draft.
- **Delete and trash** — deleting moves the file or folder to the workspace `.recycle` folder (falling back to the freedesktop Trash on Linux only when that move fails). Open tabs under the deleted path stay open with a **Deleted** status; saving one recreates the missing file.
- **New session from a folder** — right-click a folder (including the Workspace
  root) and choose **New session here**, use the hover quick action on the folder
  row, or use the session button in the Workspace header. At the Workspace root,
  the title is the current root directory name (workspace title, or directory
  basename when no title is set); the session button creates a new Session with
  that name while file chat reuses an existing matching regular Session. For a
  subfolder, if a Session already exists whose
  working directory is that folder and whose title matches its directory-derived
  title, the Host reuses and opens it instead of creating another one; otherwise
  it creates a session with that working directory, attaches it to the currently
  opened Workspace (without creating a new Workspace/session directory), renames
  it, and the Client opens it. Every target directory uses its own directory name
  (basename) as the Session title; the Workspace root uses the Workspace title or
  root basename. Reuse excludes subagent and archived Sessions. No numeric
  collision suffix is appended.
- **Open session** — the Session button above the tree targets the active file's
  parent directory, the clicked folder, or the Workspace root, resolves the
  matching directory Session through `/api/dsh-files/session` (reusing or creating
  it), and navigates to that Session. Root Sessions use the current root directory
  name as their title, and reuse candidates exclude subagent and archived
  Sessions. A file tab's context menu also offers **Open session** for that
  file's folder.
- **Inline chat entry** — the plugin entry's file preview area has a fixed compact
  bottom chat area with the native DSH composer. The composer is the same
  `conversation.content` component used by the home/Session view, embedded with
  its transcript views hidden, so there is no separate chat input implementation.
  The fixed row above it contains
  the status indicator, an auto-scrolling latest-output ticker, expand,
  jump-to-session-details, and minimize buttons; there is no separate transcript
  list in this compact panel. The panel auto-sizes to the status row and
  composer; minimizing collapses it into a floating chat button whose state is also
  remembered. Expanding opens a dedicated **Chat** tab with a chat icon in the
  file tab strip; the jump button opens the current Session details in the native
  Session page. If the remembered chat Session no longer exists, was removed, or
  has been archived, the stale mapping is cleared and a fresh Session is created through
  the session endpoint with `fresh: true`, so the inline composer recovers
  automatically.
  That tab embeds the native DSH `conversation.content` view and composer through
  the shared session provider, retaining the target directory Session with the
  conversation facet. It supports the native turn lifecycle (send, wait for the
  model, stop the running turn), attachments, and model/access controls, and
  reuses or creates the directory Session through `/api/dsh-files/session`. File
  editing remains in its own tabs. The compact chat entry remains available in
  immersive fullscreen editing, while the Session Files view keeps chat in the
  native Session surface. The chat stays in the plugin entry without
  navigating to the Session page, and when a turn finishes the Host reloads loaded
  tree directories and bumps open-tab external tokens so file additions, deletions,
  and edits are reflected.
- **Saving** posts the full text to the Host. The Host resolves the Session workspace, checks that the target stays inside the writable workspace or an allowed extra writable root, refuses writes in a read-only Session, and replaces the file only if its version still matches the version that was read. When the Host filesystem's staged atomic write is rejected (for example an `EPERM` hardlink failure on a FUSE/rclone mount), the Host falls back to a version-checked direct write so the file can still be saved. A conflict is shown with reload and overwrite choices. The read response reports whether the file can be saved, so a read-only or outside-workspace file shows a read-only banner and cannot be edited in place. Reads use byte-level decoding: UTF-8/UTF-8 BOM, UTF-16 LE/BE, or a detected legacy encoding via `chardet`/`iconv-lite`; the editor works on LF-normalized text, and saves re-encode bytes with the selected encoding and line ending. The toolbar encoding/line-ending selectors mark the document dirty and save with the chosen format; the decode button reinterprets the file with the selected encoding. Unrepresentable text is refused instead of being silently replaced.
- **Viewer choice** stays available: use the file header's viewer menu to switch to the built-in Code, Markdown, or Plain text preview at any time.

## Safety and limits

- The left File editor page works on the selected Workspace's directory and keeps writes inside that Workspace; it does not require a Session.
- The right-preview Editor keeps the Session-scoped rules: reads use the Session file authority, saving requires a live Session, and a file outside the writable workspace is shown read-only unless the Session's sandbox policy grants write access to it.
- Text files larger than 4 MiB are not opened by this editor; PDF preview allows up to 64 MiB.
- The left Workspace editor can create, rename, move, copy, and delete files and folders. The right-preview Editor edits existing regular files only.
- Markdown supports headings, paragraphs, emphasis, inline code, fenced code, links, images, blockquotes, ordered and unordered lists, tables, and horizontal rules. Raw HTML is shown as text.
- Syntax highlighting covers common JavaScript/TypeScript, HTML, CSS, JSON, Markdown, Python, Rust, Java, C/C++, SQL, XML, YAML, and Go files. LSP diagnostics/completions, Git UI, an integrated terminal, Vim mode, and split editor panes are not part of this version.
- Unsaved drafts live in their editor tabs. Closing a dirty tab, switching Workspaces, switching away, reloading a dirty file, or running Replace all asks for confirmation through an in-panel dialog rather than `window.confirm` (browsers or embedded webviews may suppress native dialogs); the browser warns before a page unload while a draft is unsaved.
