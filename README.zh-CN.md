# dsh-files
[English](./README.md) | 简体中文

DeepSeek Harness 的文件编辑器。编辑器在右侧边栏中打开，使用内置的 Workspace
文件树浏览目录、编辑文本文件，并预览 Markdown、PDF、图片和 Office 文档。

仓库地址：<https://github.com/shaowenchen/dsh-files>

## 效果

### 插件

右侧边栏里的文件编辑器。

它直接读取工作区文件树：浏览目录、编辑文本文件，预览 Markdown、PDF、图片和 Office 文档。

![Files 插件](docs/images/dsh-files-plugin.png)

### 会话

编辑器就开在对话旁边。

在会话里打开它，与对话并排查看和修改文件，改完当场能看到，不用切窗口。

![会话中的 Files 插件](docs/images/dsh-files-plugin-session.png)

![会话中的文件编辑](docs/images/dsh-files-session.png)

## 安装

直接从 GitHub 安装最新版（默认 `master` 分支）：

```sh
dsh plugin --profile web add github:shaowenchen/dsh-files
```

`dsh plugin` 会把包安装到 profile 的 `node_modules`，并自动把 `dsh-files` 加入
profile 的 `dsh.profile.bundles`（包内声明了 `dsh.bundle.patch`）。安装后请重启
`dsh web`。

也可以通过 **Plugins** > **Add plugin** 输入以下内容安装：

```text
github:shaowenchen/dsh-files
```

固定到某个 commit 时，追加 `#<commit>`：

```sh
dsh plugin --profile web add github:shaowenchen/dsh-files#<commit>
```

### 从本地检出切换

如果 profile 里已经记录了本地 `file:` 安装，先移除本地依赖，再添加 GitHub 源：

```sh
dsh plugin --profile web remove dsh-files
dsh plugin --profile web add github:shaowenchen/dsh-files
```

请在没有任何运行中的 Session 时执行这些命令，然后重启 `dsh web`。

### 升级

```sh
dsh plugin --profile web update dsh-files
# 或者重新执行安装命令：
dsh plugin --profile web add github:shaowenchen/dsh-files
```

### 卸载

```sh
dsh plugin --profile web remove dsh-files
```

## 环境要求

- DSH `^0.3.0-rc.4`
- Node.js `>= 22`

## 配置

插件不需要任何专属配置。安装 bundle 会自动添加 profile 条目，编辑器由所选
Workspace 和浏览器保存的界面状态驱动。

可选的 Host 侧能力：

- ripgrep（`rg`）：用于文件索引、快速打开、项目搜索和替换。不可用时，相关操作会返回明确错误。
- Host Office Kit：用于 Word、Excel 和 PowerPoint 预览。
- 系统文件管理器打开命令：Linux 使用 `xdg-open` 或 `gio open`，macOS 使用 `open`，Windows 使用 `explorer.exe`。
- Host 上的 `zip` 命令：用于下载文件夹（文件可直接下载）。
- Linux Trash（回收站）：可用时删除文件会先移入回收站。

选中的 Workspace、打开的标签页、当前文件、已展开目录、文件树筛选和滚动位置、预览/
编辑器滚动位置、预览/编辑模式、侧边栏折叠、大纲高度、目标 Session、沉浸布局以及
未保存草稿等浏览器状态保存在 `localStorage` 的
`dsh.files.*` 键中。切换到其他页面再返回时，会恢复这些编辑器状态。

## 用法

### 使用示例

1. 在左侧边栏打开 **File editor**。
2. 选择一个已有 Workspace，或点击 **Add workspace** 选择一个项目目录。
3. 展开目录并点击文件，例如 `src/example.ts` 或 `docs/guide.md`。文本文件会在
   **Editor** 中打开；Markdown 文件会打开渲染后的预览，并可在 **Preview** 和
   **Edit** 之间切换。
4. 修改文件并按 `Ctrl/Cmd+S` 保存。如果磁盘上的文件已经变化，可选择重新载入或覆盖。
5. 使用 `Ctrl/Cmd+P` 快速跳转到文件，或用 `Ctrl/Cmd+Shift+F` 在整个 Workspace
   中搜索。
6. 右键单击文件夹可使用 **New session here**、**Open in file manager**、递归展开/折叠、
   复制/剪切/粘贴、重命名和删除。工具栏的文件管理器按钮会打开当前文件所在的文件夹。
7. 使用文件树上方的 Session 按钮或文件标签页的 **Open session** 操作，可以创建或复用
   目录 Session 并直接跳转到该会话；也可以使用预览区域底部的对话入口，在文件预览中
   直接发送消息。

### 功能

- **文件编辑器页面**：左侧边栏会显示 **File editor** 入口。它会打开独立页面，左侧是
  Workspace 目录树，右侧是编辑器或 Markdown 预览。Workspace 选择器、**Add workspace**
  （通过目录选择器注册所选目录）位于左侧文件树上方；隐藏项也会像普通条目一样列出。
  编辑器独立于 Session，会记住上次打开的 Workspace、已展开目录、打开的
  标签页和当前文件，并把写入限制在该 Workspace 范围内。目录侧边栏宽度可以在 220px
  到 560px 之间拖动调整（同时不超过面板宽度的 42%），宽度会被记住；双击分隔手柄
  可恢复默认宽度。移动端文件树抽屉也支持拖动宽度，最大不超过 88vw，并单独记忆宽度。
- **Session 文件编辑器**：Session 视图标签栏中提供 **Files** 标签页，右侧边栏的
  引导页也提供相同的 **File editor** 页面。会话内编辑器省略了冗余的内部标题栏，
  把画布高度释放出来；全屏和移动端文件树入口改为悬浮在面板边缘。它会浏览、预览和
  编辑该 Session 工作目录下的文件，并隐藏 Workspace 选择器、**Add workspace** 和
  新建 Session 操作，因此不能切换目录；对话仍在原生 Session 视图中进行。
- **移动端布局**：窄屏下文件树变为覆盖式侧边抽屉，可从面板标题栏（以及全屏时的
  悬浮按钮）打开；打开文件或点击遮罩后自动收起。编辑器使用 16px 字号并隐藏行号，
  进入编辑模式时自动聚焦；编辑区会随 `visualViewport` 为虚拟键盘让出高度。工具栏
  收为一行，只保留预览/编辑、更多和保存，编码、换行符、按编码解析和浏览器打开放在
  更多菜单中。内嵌对话使用固定在底部的精简最新一轮消息区，状态行上方展开按钮可
  打开完整对话标签页；已有打开文件时进入全屏不再自动弹出文件树。缩略图隐藏，左侧
  路径/操作区、触摸目标、弹层和输入框按手机适配；
  沉浸式全屏通过固定 `100dvh` 视口覆盖并在横屏时保持移动布局，同时适配安全区。
- **CodeMirror 6 编辑器**：语法高亮、行号、括号匹配、多光标、撤销/重做、缩进、
  自动补全，以及查找/替换（`Ctrl/Cmd+F`）。打开的文件保留在标签页中，带未保存标记
  和关闭按钮；`Ctrl/Cmd+S` 保存当前文件。文件内容修改后，在标签页处于未保存状态时
  每秒自动保存一次。编辑器工具栏会显示当前总字符数，并按中文、英文、数字和其他字符
  分类统计，随内容修改实时更新。编辑模式、Markdown/纯文本预览以及对话输出都支持按住
  左键拖动选中多个字符或多行文本，选区使用统一的蓝色高亮。
- **缩略图**：文本预览和代码编辑器会在文件区域右侧显示紧凑的缩略图。可以点击或拖动
  缩略图，也可以使用鼠标滚轮、方向键、Page Up/Page Down、Home 和 End 快速滚动。
- **标签页操作**：右键任意打开的文件标签，可以选择 **关闭标签页**、**关闭其他标签页**、
  **关闭右侧标签页**和**关闭全部标签页**；关闭有未保存修改的标签页前会要求确认。
- **快速打开**：`Ctrl/Cmd+P`（或搜索图标）会列出 Workspace 中的文件，并按文件名或
  路径进行模糊匹配；按 Enter 打开选中的文件。
- **在文件中搜索**：`Ctrl/Cmd+Shift+F` 搜索整个 Workspace 的文件内容，并打开匹配
  所在行。搜索支持区分大小写、全词匹配、正则表达式、包含/排除 glob、包含被忽略文件，
  以及支持正则捕获组引用的全部替换。
- **文件管理**：创建文件和文件夹，重命名或删除文件和文件夹，复制/剪切/粘贴条目，
  并从右键菜单复制绝对路径或相对路径。可将文件或文件夹拖到文件树中的另一个文件夹
  以移动；移动优先使用重命名，在不支持重命名/硬链接的文件系统上回退为复制后删除。
  使用工具栏按钮或右键菜单的 **Open in file manager**，可以在系统文件
  管理器中打开当前文件所在的文件夹或选中的文件夹。新名称可以包含 `/` 以创建嵌套路径；
  复制到已存在的名称时会生成 `name 2.ext`、`name 3.ext` 等。文件树使用自然顺序排序，
  磁盘文件变化时自动刷新；可通过标题栏按钮、目录右键菜单上传文件或整个文件夹，也可以
  从系统拖入文件或文件夹（拖入文件夹会递归遍历）；文件可直接下载，文件夹可通过右键菜单
  下载为 ZIP。打开的文件在外部变化时，未修改的标签页会重新加载，有未保存
  修改的标签页会被标记。当前标签页还会每 2 秒检查一次文件版本，因此在文件系统监听
  无法捕获外部变化时也能自动刷新。watch 流还会每 1.5 秒轮询已监听目录的条目快照，
  作为 `fs.watch` 不产生事件时的兜底，左侧文件树无需手动刷新。
- **文件树筛选**：文件树上方的筛选框会保留名称包含查询内容的文件，以及显示这些文件
  所需的已展开父目录。
- **文件类型图标**：文件树、标签页和快速打开结果会为代码、配置、Markdown、图片、
  PDF、Office、压缩包等不同类型显示不同图标，而不是统一使用一个通用文件图标。
- **文件树导航**：文件和文件夹始终按目录优先、名称自然顺序排序；打开文件会自动展开
  其父目录，文件夹右键菜单可以递归展开或折叠子树。按住 `Ctrl/Cmd` 点击可切换条目，
  按 `Shift` 点击可选择范围，也可以通过文件夹右键菜单选择全部可见条目；复制/剪切/删除
  和拖动都会作用于选中的根条目。
- **编码和换行符**：文件按 UTF-8、UTF-8 BOM、UTF-16 LE/BE 读取，也会检测旧编码
  （例如 GBK/GB18030、Big5、Shift JIS、EUC、Windows 代码页）；保存时会按检测到的
  编码和主要换行符 CRLF/LF/CR 重新编码。编辑器工具栏可以选择保存编码和换行符，也可以
  按选定编码重新解析文件。
- **恢复与删除**：未保存的编辑器草稿会保存在浏览器存储中，刷新后恢复；删除时如果系统
  可用会移动到 Linux Trash（回收站），关闭干净的标签页，并保留有未保存修改的标签页，
  以便继续保存。破坏性操作、丢弃修改和全部替换的确认都使用插件内弹窗，而不是
  `window.confirm`，因为浏览器或内嵌网页视图可能会拦截原生对话框。
- **从文件夹创建 Session**：右键单击文件夹（或 Workspace 根目录）并选择
  **New session here**，使用文件夹行上的快捷操作，或使用 Workspace 标题栏的 Session
  按钮。在 Workspace 根目录下，Session 标题使用当前根目录名（Workspace 名称；没有
  名称时使用目录本名）；Session 按钮会用该名称创建新会话，而文件对话入口会复用已有
  的同名普通会话。对于子目录，如果已经有标题与该目录命名规则一致、且工作目录为该
  文件夹的 Session，会直接复用并打开它，不会重复创建；否则会创建一个以该文件夹为工作
  目录的 Session，并挂到当前打开的 Workspace 下，不会新建 Workspace 或 Session 目录。
  每个目标目录都使用自己的目录名（basename）作为 Session 标题；Workspace 根目录使用
  Workspace 名称或根目录本名。复用会排除 subagent 会话和已归档会话；不再追加数字重名
  后缀。
- **打开会话**：文件树上方的 Session 按钮会以当前文件所在目录、选中的目录或
  Workspace 根目录为目标，创建或复用对应目录的 Session，并直接跳转到该会话。文件标签
  页的右键菜单也提供 **Open session**，用于打开该文件所在目录的会话。
- **对话入口**：插件文件预览区域底部提供精简对话面板，固定在底部并只显示最新一轮
  对话，不显示输入框；消息区会自动滚动到
  最新输出。其上方固定一行状态栏，左侧为状态，中间滚动显示最新输出，右侧为展开按钮。
  点击展开会在文件标签栏中打开带对话图标的 **对话** 标签页，展示完整的原生
  Conversation 视图和输入框，目标为当前文件所在目录或选中的目录，支持发送、模型处理中
  停止、附件以及模型/权限控制；文件编辑仍保留在各自标签页中。对话始终留在插件入口内，
  不会跳转到 Session 页面；模型处理完一轮后会自动刷新文件树和打开的文件标签。
- 内置 Workspace 文件树（预览标题栏中的文件夹切换按钮，或内置 Files 页面）用于浏览
  目录。
- 打开常见文本或源文件会选中 **Editor** 查看器，显示可编辑文件，并按 `Ctrl/Cmd+S`
  保存。
- `.md` / `.markdown` 文件会打开渲染后的预览；可在编辑器工具栏中在 **Preview** 和
  **Edit** 之间切换。预览会渲染当前草稿。当前文件为 Markdown 时，标题大纲默认紧贴
  文件树底部并向上展开；拖动大纲顶部（或使用方向键）可调整高度，高度会保存在浏览器中。
  标题栏的折叠按钮可收起/展开大纲（状态也会记住）。点击标题可让 Preview 或 Edit
  快速定位到对应行。
- **全屏编辑**：打开文件后，点击标题栏中的全屏按钮可进入沉浸式视图。全屏时保留文件夹
  侧边栏，并支持折叠/展开（状态会记住）；底部对话入口保持可见，隐藏面板标题栏，并在
  浏览器支持时请求原生全屏；可通过悬浮的退出按钮或 `Esc` 退出。
- `.pdf` 文件会在编辑器区域的嵌入式 PDF 查看器中打开，支持在新标签页中打开。
- PNG、JPEG、GIF、WebP、BMP、ICO 和 SVG 文件会在图片查看器中打开，支持缩小、放大、
  适应窗口、原始比例和 `Ctrl/Cmd` + 滚轮缩放，并可在新标签页打开。
- Word、Excel 和 PowerPoint 文件会由 Host Office Kit 转换为 PDF，并在嵌入式查看器
  中预览。
- 文本、Markdown 和源码文件的编辑器工具栏（以及移动端“更多”菜单）提供**浏览器打开**
  操作；文件树和文件标签右键菜单中，适合浏览器打开的文件类型也提供相同操作。PDF、
  Office 和图片预览仍保留新标签页打开操作。
- **保存**会通过 Host 写回文件，并以读取时的版本进行校验。发生冲突时可选择从磁盘
  重新载入或覆盖；只读 Session 或可写 Workspace 之外的文件会显示只读横幅。
- 文件标题栏的查看器菜单会保留内置的 Code、Markdown 和 Plain text 预览，可随时切换
  回去。

更多用法、安全规则和限制请参见 [docs/DETAIL.md](docs/DETAIL.md)。

## 开发与测试

浏览器客户端使用 esbuild 打包，因此可以携带 CodeMirror 及其语言包，而无需在运行时
依赖 npm 包：

```sh
npm install
npm run build
```

仓库根目录的 `client.js` 是构建产物；`src/client.js` 是源码。

仓库目前没有自动化测试脚本。构建后可以执行基础语法检查：

```sh
node --check index.js
node --check client.js
node --check src/client.js
```

## 许可证

MIT。请参见 [LICENSE](./LICENSE)。
