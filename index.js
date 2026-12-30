/** Host half of the dsh-files bundle: bounded file reads and version-guarded writes for the editor view. */

import { cp, link as nodeLink, lstat, mkdir, mkdtemp, open as nodeOpen, readdir, readFile, realpath, rename as nodeRename, rm, stat as nodeStat, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { promisify } from 'node:util'
import { watch as fsWatch, createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import * as chardet from 'chardet'
import iconv from 'iconv-lite'
import Schema from '@deepseek-ai/schemastery'

const execFileAsync = promisify(execFile)

const ROUTE_PREFIX = '/api/dsh-files'
const MAX_EDIT_BYTES = 4 * 1024 * 1024
const MAX_PDF_BYTES = 64 * 1024 * 1024
const MAX_PDF_PAGE_BYTES = 16 * 1024 * 1024
const MAX_TRANSFER_BYTES = 64 * 1024 * 1024
const MAX_OFFICE_BYTES = 50 * 1024 * 1024
const MAX_PATH_LENGTH = 4096
const PYTHON_FOLDER_ZIP_SCRIPT = `
import os, sys, zipfile
target = sys.argv[1]
parent = os.path.dirname(os.path.abspath(target))
with zipfile.ZipFile(sys.stdout.buffer, 'w', zipfile.ZIP_DEFLATED, allowZip64=True) as archive:
    for current, dirs, files in os.walk(target):
        dirs.sort()
        files.sort()
        for name in dirs:
            full = os.path.join(current, name)
            archive.write(full, os.path.relpath(full, parent))
        for name in files:
            full = os.path.join(current, name)
            archive.write(full, os.path.relpath(full, parent))
`

function isAtomicTempName(name) {
  if (typeof name !== 'string') return false
  return /^\..+\.[0-9a-f]{16}\.tmp$/i.test(name)
    || /^\..+\.\d+\.[0-9a-f-]{36}\.tmpdir$/i.test(name)
}

export const inject = ['connection', 'fs', 'workspaceFiles', 'sandboxPolicy', 'workspaceRegistry', 'sessionController', 'officeKit']

export const Config = Schema.object({
  showRecycleBin: Schema.boolean().default(true).volatile()
    .description('Show the .recycle folder in the workspace file tree.'),
  showSessionFiles: Schema.boolean().default(true).volatile()
    .description('Show the Files tab in Session view tabs.'),
})

/**
 * Register the editor's read and write routes on the authenticated API channel.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/read`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleRead(ctx, request),
  }), 'dsh-files: read route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/stat`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleStat(ctx, request),
  }), 'dsh-files: stat route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/write`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleWrite(ctx, request),
  }), 'dsh-files: write route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/list`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleList(ctx, request),
  }), 'dsh-files: list route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/rename`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleRename(ctx, request),
  }), 'dsh-files: rename route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/delete`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleDelete(ctx, request),
  }), 'dsh-files: delete route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/create`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleCreate(ctx, request),
  }), 'dsh-files: create route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/pdf`,
    methods: ['GET', 'HEAD'],
    requestBody: 'buffered',
    fetch: request => handlePdf(ctx, request),
  }), 'dsh-files: pdf route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/pdf-meta`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handlePdfMeta(ctx, request),
  }), 'dsh-files: pdf meta route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/pdf-page`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handlePdfPage(ctx, request),
  }), 'dsh-files: pdf page route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/mkdir`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleMkdir(ctx, request),
  }), 'dsh-files: mkdir route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/copy`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleCopy(ctx, request),
  }), 'dsh-files: copy route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/files`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleFiles(ctx, request),
  }), 'dsh-files: files route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/search`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleSearch(ctx, request),
  }), 'dsh-files: search route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/replace`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleReplace(ctx, request),
  }), 'dsh-files: replace route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/session`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleCreateSession(ctx, request),
  }), 'dsh-files: session route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/reveal`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleReveal(ctx, request),
  }), 'dsh-files: reveal route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/office`,
    methods: ['GET', 'HEAD'],
    requestBody: 'buffered',
    fetch: request => handleOffice(ctx, request),
  }), 'dsh-files: office route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/watch`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handleWatch(ctx, request),
  }), 'dsh-files: watch route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/upload`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleUpload(ctx, request),
  }), 'dsh-files: upload route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${ROUTE_PREFIX}/download`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handleDownload(ctx, request),
  }), 'dsh-files: download route')
}

function json(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function failure(status, code, message, extra = {}) {
  return json(status, { error: code, message, ...extra })
}

async function readBody(request) {
  try {
    const value = await request.json()
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

function cleanString(value, maxLength) {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength && !value.includes('\0')
    ? value
    : ''
}

function fsFailure(error, currentVersion) {
  const code = typeof error?.code === 'string' ? error.code : ''
  const message = error instanceof Error ? error.message : String(error)
  switch (code) {
    case 'FS_NOT_FOUND':
      return failure(404, 'not-found', message)
    case 'FS_NOT_REGULAR_FILE':
      return failure(400, 'not-regular-file', message)
    case 'FS_NOT_TEXT':
      return failure(415, 'not-text', message)
    case 'FS_TOO_LARGE':
      return failure(413, 'too-large', message, { limit: MAX_EDIT_BYTES })
    case 'FS_SANDBOX_DENIED':
      return failure(403, 'sandbox-denied', message)
    case 'FS_PERMISSION_DENIED':
      return failure(403, 'permission-denied', message)
    case 'FS_STALE_VERSION':
      return failure(409, 'stale', message, currentVersion === undefined ? {} : { version: currentVersion })
    case 'FS_ALREADY_EXISTS':
      return failure(409, 'already-exists', message)
    case 'FS_SAME_TARGET':
      return failure(400, 'same-path', message)
    case 'FS_ABORTED':
      return failure(499, 'aborted', message)
    default:
      return failure(500, 'internal', message)
  }
}

function workspaceMainDirectory(ctx, workspace) {
  if (workspace === undefined) return undefined
  const environments = ctx.workspaceRegistry && ctx.workspaceRegistry.environments
  if (
    workspace.defaultEnvironmentId !== undefined
    && environments
    && typeof environments.mainDirectory === 'function'
  ) {
    return environments.mainDirectory(workspace.defaultEnvironmentId)
  }
  return workspace.path
}

function recycleWorkspaceRoot(ctx, sessionId, sessionRoot) {
  const registry = ctx.workspaceRegistry
  if (!registry || typeof registry.list !== 'function') return sessionRoot
  let workspaces
  try {
    workspaces = registry.list()
  } catch {
    return sessionRoot
  }
  if (!Array.isArray(workspaces)) return sessionRoot
  for (const workspace of workspaces) {
    if (!workspace || !Array.isArray(workspace.sessionIds) || !workspace.sessionIds.includes(sessionId)) {
      continue
    }
    let candidate
    try {
      candidate = workspaceMainDirectory(ctx, workspace)
    } catch {
      candidate = undefined
    }
    if (typeof candidate !== 'string' || candidate === '') continue
    const root = resolve(candidate)
    if (isNodeInside(root, resolve(sessionRoot))) return root
  }
  return sessionRoot
}

async function resolveAccessContext(ctx, body, signal, options = {}) {
  const workspaceId = cleanString(body.workspaceId, 512)
  if (workspaceId !== '') {
    const registry = ctx.workspaceRegistry
    if (!registry || typeof registry.get !== 'function') {
      return { error: failure(503, 'workspace-unavailable', 'The Workspace registry is unavailable.') }
    }
    const workspace = registry.get(workspaceId)
    if (workspace === undefined) {
      return { error: failure(404, 'workspace-not-found', 'The Workspace is not available.') }
    }
    let rootPath
    try {
      rootPath = workspaceMainDirectory(ctx, workspace)
      if (typeof rootPath !== 'string' || rootPath === '') {
        return { error: failure(500, 'workspace-unavailable', 'The Workspace has no main directory.') }
      }
    } catch (error) {
      return {
        error: failure(500, 'workspace-unavailable', error instanceof Error ? error.message : String(error)),
      }
    }
    const base = ctx.sandboxPolicy.resolve({})
    return {
      workspaceId,
      rootPath,
      workspaceRootPath: rootPath,
      policy: {
        ...base,
        mode: 'workspace-write',
        workspaceRoot: rootPath,
        additionalWritableRoots: undefined,
      },
      live: true,
    }
  }

  const sessionId = cleanString(body.sessionId, 512)
  if (sessionId === '') {
    return { error: failure(400, 'bad-request', 'sessionId or workspaceId is required.') }
  }
  const scope = await ctx.workspaceFiles.scopeOf(sessionId, signal)
  if (scope === undefined) {
    return { error: failure(404, 'session-not-found', 'The Session is not available.') }
  }
  const live = ctx.get('sessions')?.get(sessionId)
  let policy
  if (live !== undefined) {
    try {
      policy = ctx.sandboxPolicy.resolve({ session: live })
    } catch (error) {
      if (options.write) {
        return {
          error: failure(500, 'policy-unavailable', error instanceof Error ? error.message : String(error)),
        }
      }
      policy = undefined
    }
  }
  if (options.write) {
    if (live === undefined) {
      return { error: failure(409, 'session-not-live', 'The Session is not live. Reopen it before saving.') }
    }
    if (policy.mode === 'read-only') {
      return { error: failure(403, 'read-only', 'The Session is in read-only mode.') }
    }
  }
  const rootPath = Array.isArray(scope.roots) && scope.roots.length > 0 && typeof scope.roots[0].rootDir === 'string'
    ? scope.roots[0].rootDir
    : scope.workspaceRoot
  if (typeof rootPath !== 'string' || rootPath === '') {
    return { error: failure(500, 'scope-unavailable', 'The Session workspace scope is unavailable.') }
  }
  return {
    workspaceId: '',
    sessionId,
    rootPath,
    workspaceRootPath: recycleWorkspaceRoot(ctx, sessionId, rootPath),
    policy,
    live: live !== undefined,
  }
}

async function resolveRootAndTarget(fs, rootPath, filePath, signal) {
  try {
    const root = await fs.resolve(rootPath, { signal })
    const target = filePath === '' || filePath === '.'
      ? root
      : await fs.resolve(filePath, { cwd: rootPath, signal })
    return { root, target }
  } catch (error) {
    return { error }
  }
}

async function readWritableInfo(ctx, fs, target, access, signal) {
  if (access.workspaceId !== '') return { writable: true }
  if (!access.live) return { writable: false, reason: 'session-not-live' }
  if (access.policy === undefined) return { writable: false, reason: 'policy-unavailable' }
  if (access.policy.mode === 'read-only') return { writable: false, reason: 'read-only' }
  if (access.policy.mode === 'danger-full-access') return { writable: true }
  const inside = await writableTarget(ctx, fs, target, access.policy, signal)
  return inside.writable ? { writable: true } : { writable: false, reason: inside.reason }
}

async function handleStat(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const filePath = cleanString(body.path, MAX_PATH_LENGTH)
  if (filePath === '') return failure(400, 'bad-request', 'path is required.')
  const access = await resolveAccessContext(ctx, body, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  if (access.workspaceId !== '' && !fs.contains(resolved.root, resolved.target)) {
    return failure(403, 'outside-workspace', 'The file is outside the Workspace.')
  }
  const stat = await statTarget(fs, resolved.target, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  const info = stat.info
  if (info === undefined) return failure(404, 'not-found', 'The file does not exist.')
  if (info.type !== 'file') return failure(400, 'not-regular-file', 'Only regular files can be edited.')
  return json(200, {
    version: info.version,
    bytes: info.size ?? null,
  })
}

async function handleRead(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const filePath = cleanString(body.path, MAX_PATH_LENGTH)
  if (filePath === '') {
    return failure(400, 'bad-request', 'path is required.')
  }
  const access = await resolveAccessContext(ctx, body, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  if (access.workspaceId !== '' && !fs.contains(resolved.root, resolved.target)) {
    return failure(403, 'outside-workspace', 'The file is outside the Workspace.')
  }
  const target = resolved.target

  const stat = await statTarget(fs, target, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  const info = stat.info
  if (info === undefined) return failure(404, 'not-found', 'The file does not exist.')
  if (info.type !== 'file') return failure(400, 'not-regular-file', 'Only regular files can be edited.')
  if (info.size !== undefined && info.size > MAX_EDIT_BYTES) {
    return failure(413, 'too-large', `The file exceeds the ${MAX_EDIT_BYTES} byte editor limit.`, { limit: MAX_EDIT_BYTES })
  }
  const forcedEncoding = typeof body.encoding === 'string' ? body.encoding.trim() : ''
  if (forcedEncoding !== '' && !isKnownEncoding(forcedEncoding)) {
    return failure(400, 'bad-encoding', `Unsupported encoding "${forcedEncoding}".`)
  }

  let content
  let encoding
  let lineEnding
  try {
    const bytes = await fs.readBytes(target, request.signal, MAX_EDIT_BYTES)
    const decoded = decodeEditorBytes(bytes, forcedEncoding)
    if (decoded === null) {
      return failure(
        415,
        'not-text',
        forcedEncoding === ''
          ? 'The file appears to be binary or uses an unsupported encoding.'
          : `The file cannot be decoded as ${forcedEncoding}.`,
      )
    }
    content = decoded.text
    encoding = decoded.encoding
    lineEnding = decoded.lineEnding
  } catch (error) {
    return fsFailure(error)
  }

  const writableInfo = await readWritableInfo(ctx, fs, target, access, request.signal)
  return json(200, {
    content,
    version: info.version,
    absolutePath: fs.processPath(target),
    bytes: info.size ?? null,
    encoding,
    lineEnding,
    writable: writableInfo.writable,
    ...(writableInfo.writable ? {} : { reason: writableInfo.reason }),
  })
}

const atomicWriteLocks = new Map()

async function withAtomicWriteLock(path, operation) {
  const prior = atomicWriteLocks.get(path) ?? Promise.resolve()
  const run = prior.then(operation)
  const tail = run.then(() => undefined, () => undefined)
  atomicWriteLocks.set(path, tail)
  try {
    return await run
  } finally {
    if (atomicWriteLocks.get(path) === tail) atomicWriteLocks.delete(path)
  }
}

function localWritePath(fs, target) {
  if (!fs || typeof fs.processPath !== 'function') return null
  try {
    const path = fs.processPath(target)
    return typeof path === 'string' && path !== '' && isAbsolute(path) ? path : null
  } catch {
    return null
  }
}

function versionOfLocalStat(info) {
  return `${info.dev}:${info.ino}:${info.size}:${info.mtimeNs}:${info.ctimeNs}`
}

async function statOptional(path) {
  try {
    return await nodeStat(path, { bigint: true })
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return null
    throw error
  }
}

function trimTempBaseName(name) {
  const bytes = Buffer.from(name, 'utf8')
  const maxBytes = 255 - 22
  if (bytes.byteLength <= maxBytes) return name
  let end = maxBytes
  while (end > 0 && (bytes[end] & 0xC0) === 0x80) end -= 1
  return bytes.subarray(0, end).toString('utf8')
}

async function createAtomicTempFile(targetPath, mode) {
  const directory = dirname(targetPath)
  const name = trimTempBaseName(basename(targetPath) || 'file')
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = randomBytes(8).toString('hex')
    const tempPath = join(directory, `.${name}.${suffix}.tmp`)
    try {
      const handle = await nodeOpen(tempPath, 'wx', mode)
      return { tempPath, handle }
    } catch (error) {
      if (error?.code === 'EEXIST') continue
      throw error
    }
  }
  throw Object.assign(new Error('Unable to allocate a temporary file.'), { code: 'EEXIST' })
}

async function renameWithRetry(tempPath, targetPath) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await nodeRename(tempPath, targetPath)
      return
    } catch (error) {
      if (
        process.platform !== 'win32'
        || attempt >= 20
        || !['EPERM', 'EACCES', 'EBUSY'].includes(error?.code)
      ) throw error
      await new Promise(resolve => setTimeout(resolve, 5 * (attempt + 1)))
    }
  }
}

async function syncLocalDirectory(directory) {
  if (process.platform === 'win32') return
  let handle
  try {
    handle = await nodeOpen(directory, 'r')
    await handle.sync()
  } catch {
    // Directory sync is best effort; the file itself is already durable.
  } finally {
    if (handle) {
      try {
        await handle.close()
      } catch {
        // The directory handle is closed on the next OS pass if close fails.
      }
    }
  }
}

async function writeLocalAtomic(fs, target, bytes, options, signal) {
  const localPath = localWritePath(fs, target)
  if (localPath === null) return null
  const createIfAbsent = options?.createIfAbsent === true
  const expectedVersion = options?.expectedVersion ?? null
  return withAtomicWriteLock(localPath, async () => {
    signal?.throwIfAborted?.()
    const existing = await statOptional(localPath)
    if (existing !== null && !existing.isFile()) {
      return failure(400, 'not-regular-file', 'Only regular files can be edited.')
    }
    if (createIfAbsent) {
      if (existing !== null) {
        return failure(409, 'already-exists', 'A file or folder with that name already exists.')
      }
    } else {
      if (existing === null) return failure(409, 'stale', 'The file changed on disk.')
      const currentVersion = versionOfLocalStat(existing)
      if (currentVersion !== expectedVersion) {
        return failure(409, 'stale', 'The file changed on disk.', { version: currentVersion })
      }
    }
    const mode = existing === null ? 0o600 : Number(existing.mode & 0o777n)
    const { tempPath, handle } = await createAtomicTempFile(localPath, mode)
    let handleOpen = true
    try {
      await handle.writeFile(bytes, signal ? { signal } : undefined)
      await handle.sync()
      if (existing !== null) {
        try {
          await handle.chown(Number(existing.uid), Number(existing.gid))
        } catch {
          // Preserve ownership when permitted; the write still succeeds otherwise.
        }
        await handle.chmod(mode)
      }
      await handle.close()
      handleOpen = false
      signal?.throwIfAborted?.()
      if (createIfAbsent) {
        try {
          await nodeLink(tempPath, localPath)
          await rm(tempPath, { force: true })
        } catch (error) {
          if (error?.code === 'EEXIST') {
            return failure(409, 'already-exists', 'A file or folder with that name already exists.')
          }
          if (!['EPERM', 'EACCES', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EXDEV'].includes(error?.code)) throw error
          if (await statOptional(localPath) !== null) {
            return failure(409, 'already-exists', 'A file or folder with that name already exists.')
          }
          await renameWithRetry(tempPath, localPath)
        }
      } else {
        const latest = await statOptional(localPath)
        if (latest === null) return failure(409, 'stale', 'The file changed on disk.')
        const latestVersion = versionOfLocalStat(latest)
        if (latestVersion !== expectedVersion) {
          return failure(409, 'stale', 'The file changed on disk.', { version: latestVersion })
        }
        await renameWithRetry(tempPath, localPath)
      }
      await syncLocalDirectory(dirname(localPath))
      const after = await statTarget(fs, target, signal)
      if (after.error !== undefined) throw after.error
      if (after.info === undefined) {
        return failure(500, 'internal', 'The file was written but could not be verified.')
      }
      return {
        version: after.info.version,
        operation: existing === null ? 'create' : 'replace',
        absolutePath: localPath,
      }
    } finally {
      if (handleOpen) {
        try {
          await handle.close()
        } catch {
          // Closing the temporary handle is best effort after a failed write.
        }
      }
      try {
        await rm(tempPath, { force: true })
      } catch {
        // The temporary file is cleaned up on the next OS pass if removal fails.
      }
    }
  })
}

async function handleWrite(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const filePath = cleanString(body.path, MAX_PATH_LENGTH)
  const expectedVersion = cleanString(body.expectedVersion, 1024)
  if (filePath === '' || typeof body.content !== 'string' || expectedVersion === '') {
    return failure(400, 'bad-request', 'path, content, and expectedVersion are required.')
  }
  if (Buffer.byteLength(body.content, 'utf8') > MAX_EDIT_BYTES) {
    return failure(413, 'too-large', `The content exceeds the ${MAX_EDIT_BYTES} byte editor limit.`, { limit: MAX_EDIT_BYTES })
  }
  const encoding = typeof body.encoding === 'string' && body.encoding !== ''
    ? normalizeEncodingName(body.encoding)
    : 'utf8'
  const lineEnding = body.lineEnding === '\r\n' || body.lineEnding === '\r' ? body.lineEnding : '\n'
  let writtenBytes
  try {
    writtenBytes = encodeTextBytes(body.content.replace(/\r\n|\r|\n/g, lineEnding), encoding)
  } catch (error) {
    const code = error?.code === 'encoding-unrepresentable' ? 'encoding-unrepresentable' : 'bad-encoding'
    return failure(400, code, error instanceof Error ? error.message : String(error))
  }
  if (writtenBytes.length > MAX_TRANSFER_BYTES) {
    return failure(413, 'too-large', 'The encoded content is too large to save.', { limit: MAX_TRANSFER_BYTES })
  }

  const access = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (access.error !== undefined) return access.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  const target = resolved.target

  const inside = await writableTarget(ctx, fs, target, access.policy, request.signal)
  if (!inside.writable) {
    return failure(403, inside.reason === 'read-only' ? 'read-only' : 'outside-workspace',
      inside.reason === 'read-only'
        ? 'The Session is in read-only mode.'
        : 'The file is outside the writable workspace.')
  }

  const stat = await statTarget(fs, target, request.signal)
  let info = stat.info
  if (stat.error !== undefined) {
    if (stat.error?.code !== 'ENOENT' && stat.error?.code !== 'FS_NOT_FOUND') return fsFailure(stat.error)
    info = undefined
  }
  if (info === undefined) {
    try {
      const root = await realpath(access.rootPath)
      const targetPath = await nodeNewPath(root, filePath)
      if (!isNodeInside(root, targetPath)) throw workspacePathError()
      await mkdir(dirname(targetPath), { recursive: true })
    } catch (error) {
      return nodeFailure(error)
    }
    try {
      const local = await writeLocalAtomic(fs, target, writtenBytes, { createIfAbsent: true }, request.signal)
      if (local !== null) {
        if (local instanceof Response) return local
        return json(200, {
          version: local.version,
          operation: local.operation,
          absolutePath: local.absolutePath,
        })
      }
    } catch (error) {
      return nodeFailure(error)
    }
    try {
      const outcome = await fs.writeBytes(
        target,
        writtenBytes,
        { kind: 'createIfAbsent' },
        request.signal,
        access.policy,
      )
      return json(200, {
        version: outcome.version,
        operation: outcome.operation,
        absolutePath: fs.processPath(target),
      })
    } catch (error) {
      if (nodeWriteFallbackEligible(error)) {
        try {
          const fallback = await nodeWriteFallback(fs, access, target, filePath, writtenBytes, null, request.signal)
          if (fallback instanceof Response) return fallback
          return json(200, {
            version: fallback.version,
            operation: fallback.operation,
            absolutePath: fallback.absolutePath,
          })
        } catch (fallbackError) {
          return nodeFailure(fallbackError)
        }
      }
      return fsFailure(error)
    }
  }
  if (info.type !== 'file') return failure(400, 'not-regular-file', 'Only regular files can be edited.')
  if (info.version !== expectedVersion) {
    return failure(409, 'stale', 'The file changed on disk.', { version: info.version })
  }

  try {
    const local = await writeLocalAtomic(fs, target, writtenBytes, { expectedVersion: info.version }, request.signal)
    if (local !== null) {
      if (local instanceof Response) return local
      return json(200, {
        version: local.version,
        operation: local.operation,
        absolutePath: local.absolutePath,
      })
    }
  } catch (error) {
    return nodeFailure(error)
  }
  try {
    const outcome = await fs.writeBytes(
      target,
      writtenBytes,
      { kind: 'replaceIfVersion', version: info.version },
      request.signal,
      access.policy,
    )
    return json(200, {
      version: outcome.version,
      operation: outcome.operation,
      absolutePath: fs.processPath(target),
    })
  } catch (error) {
    if (error?.code === 'FS_STALE_VERSION') {
      try {
        const current = await fs.stat(target, request.signal)
        return fsFailure(error, current?.version)
      } catch {
        // Fall through to the generic failure mapping.
      }
    }
    if (nodeWriteFallbackEligible(error)) {
      try {
        const fallback = await nodeWriteFallback(fs, access, target, filePath, writtenBytes, info.version, request.signal)
        if (fallback instanceof Response) return fallback
        return json(200, {
          version: fallback.version,
          operation: fallback.operation,
          absolutePath: fallback.absolutePath,
        })
      } catch (fallbackError) {
        return nodeFailure(fallbackError)
      }
    }
    return fsFailure(error, info.version)
  }
}

async function handleList(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const dirPath = typeof body.path === 'string' && body.path.length <= MAX_PATH_LENGTH && !body.path.includes('\0')
    ? body.path
    : null
  if (dirPath === null) {
    return failure(400, 'bad-request', 'path is required.')
  }

  const access = await resolveAccessContext(ctx, body, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, dirPath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  if (!fs.contains(resolved.root, resolved.target)) {
    return failure(403, 'outside-workspace', 'The directory is outside the Workspace.')
  }
  const target = resolved.target

  const stat = await statTarget(fs, target, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  const info = stat.info
  if (info === undefined) return failure(404, 'not-found', 'The directory does not exist.')
  if (info.type !== 'directory') return failure(400, 'not-directory', 'The path is not a directory.')

  if (dirPath === '') {
    try {
      await mkdir(resolve(access.workspaceRootPath || access.rootPath, '.recycle'), { recursive: true })
    } catch {
      // A read-only workspace can still be listed without a recycle bin.
    }
  }

  let entries
  try {
    entries = await fs.listDir(target, request.signal)
  } catch (error) {
    return fsFailure(error)
  }
  entries = entries.filter(entry => !isAtomicTempName(entry.name))
  const detailedEntries = []
  for (let index = 0; index < entries.length; index += 64) {
    const batch = entries.slice(index, index + 64)
    detailedEntries.push(...await Promise.all(batch.map(async (entry) => {
      try {
        const info = await lstat(resolve(directoryPath, entry.name))
        return {
          name: entry.name,
          type: entry.type,
          size: entry.type === 'file' ? info.size : undefined,
          modified: info.mtimeMs,
          symlink: info.isSymbolicLink(),
        }
      } catch {
        return { name: entry.name, type: entry.type }
      }
    })))
  }
  return json(200, {
    path: dirPath,
    entries: detailedEntries,
  })
}

async function writableFailure(ctx, fs, target, policy, signal) {
  const inside = await writableTarget(ctx, fs, target, policy, signal)
  if (inside.writable) return undefined
  return failure(
    403,
    inside.reason === 'read-only' ? 'read-only' : 'outside-workspace',
    inside.reason === 'read-only'
      ? 'The Session is in read-only mode.'
      : 'The target is outside the writable workspace.',
  )
}

async function statTarget(fs, target, signal) {
  try {
    return { info: await fs.stat(target, signal) }
  } catch (error) {
    return { error }
  }
}

function workspacePathError() {
  return Object.assign(new Error('The path is outside the Workspace.'), { code: 'OUTSIDE_WORKSPACE' })
}

function isNodeInside(root, candidate) {
  const rel = relative(root, candidate)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

async function nodeExistingPath(root, relPath) {
  const candidate = resolve(root, relPath)
  if (!isNodeInside(root, candidate)) throw workspacePathError()
  const real = await realpath(candidate)
  if (!isNodeInside(root, real)) throw workspacePathError()
  return real
}

async function nodeNewPath(root, relPath) {
  const candidate = resolve(root, relPath)
  if (!isNodeInside(root, candidate) || candidate === root) throw workspacePathError()
  let probe = candidate
  while (true) {
    try {
      const real = await realpath(probe)
      if (!isNodeInside(root, real)) throw workspacePathError()
      return candidate
    } catch (error) {
      if (error?.code === 'OUTSIDE_WORKSPACE') throw error
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') throw error
      const parent = dirname(probe)
      if (parent === probe) throw workspacePathError()
      probe = parent
    }
  }
}

async function nodeExists(target) {
  try {
    await nodeStat(target)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

async function nodeOccupied(target) {
  try {
    await lstat(target)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

async function freeCopyPath(destination) {
  if (!(await nodeOccupied(destination))) return destination
  const dir = dirname(destination)
  const name = basename(destination)
  const dot = name.lastIndexOf('.')
  const hasExtension = dot > 0
  const stem = hasExtension ? name.slice(0, dot) : name
  const extension = hasExtension ? name.slice(dot) : ''
  for (let index = 2; index < 10000; index += 1) {
    const candidate = resolve(dir, `${stem} ${index}${extension}`)
    if (!(await nodeOccupied(candidate))) return candidate
  }
  throw Object.assign(new Error('No free copy name is available.'), { code: 'EEXIST' })
}

async function moveNodePath(sourceReal, destinationReal, type) {
  try {
    await nodeRename(sourceReal, destinationReal)
    return
  } catch (error) {
    if (!['EXDEV', 'EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EACCES'].includes(error?.code)) {
      throw error
    }
  }
  const recursive = type === 'directory'
  try {
    await cp(sourceReal, destinationReal, {
      recursive,
      force: false,
      errorOnExist: true,
      preserveTimestamps: false,
      dereference: false,
    })
  } catch (error) {
    try {
      await rm(destinationReal, { recursive, force: true })
    } catch {
      // Best-effort cleanup of a partial copy.
    }
    throw error
  }
  try {
    await rm(sourceReal, { recursive, force: false })
  } catch (error) {
    try {
      await rm(destinationReal, { recursive, force: true })
    } catch {
      // Best-effort cleanup; the source remains authoritative.
    }
    throw error
  }
}

function nodeWriteFallbackEligible(error) {
  const codes = new Set()
  let current = error
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (typeof current.code === 'string') codes.add(current.code)
    current = current.cause
  }
  return codes.has('FS_PERMISSION_DENIED')
    || ['EPERM', 'EACCES', 'EXDEV', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].some(code => codes.has(code))
}

async function nodeWriteFallback(fs, access, target, filePath, bytes, expectedVersion, signal) {
  const root = await realpath(access.rootPath)
  const targetPath = await nodeNewPath(root, filePath)
  if (!isNodeInside(root, targetPath)) throw workspacePathError()
  if (expectedVersion !== null) {
    const current = await statTarget(fs, target, signal)
    if (current.error !== undefined) throw current.error
    if (current.info === undefined) return failure(404, 'not-found', 'The file no longer exists.')
    if (current.info.type !== 'file') return failure(400, 'not-regular-file', 'Only regular files can be edited.')
    if (current.info.version !== expectedVersion) {
      return failure(409, 'stale', 'The file changed on disk.', { version: current.info.version })
    }
  }
  await writeFile(targetPath, bytes, expectedVersion === null ? { flag: 'wx' } : undefined)
  const after = await statTarget(fs, target, signal)
  if (after.error !== undefined) throw after.error
  if (after.info === undefined) {
    return failure(500, 'internal', 'The file was written but could not be verified.')
  }
  return {
    version: after.info.version,
    operation: expectedVersion === null ? 'create' : 'replace',
    absolutePath: fs.processPath(target),
  }
}

function openSystemFileManager(directory) {
  const commands = process.platform === 'darwin'
    ? [['open', [directory]]]
    : process.platform === 'win32'
      ? [['explorer.exe', [directory]]]
      : [['xdg-open', [directory]], ['gio', ['open', directory]]]
  return new Promise((resolve, reject) => {
    let index = 0
    const attempt = () => {
      if (index >= commands.length) {
        reject(Object.assign(new Error('No system file manager opener is available.'), { code: 'FILE_MANAGER_UNAVAILABLE' }))
        return
      }
      const [command, args] = commands[index++]
      let settled = false
      let child
      try {
        child = spawn(command, args, { detached: true, stdio: 'ignore' })
      } catch {
        attempt()
        return
      }
      child.once('error', (error) => {
        if (settled) return
        settled = true
        if (error?.code === 'ENOENT') {
          if (index < commands.length) {
            attempt()
            return
          }
          reject(Object.assign(new Error('No system file manager opener is available.'), { code: 'FILE_MANAGER_UNAVAILABLE' }))
          return
        }
        reject(error)
      })
      child.once('spawn', () => {
        if (settled) return
        settled = true
        child.unref()
        resolve()
      })
    }
    attempt()
  })
}

function normalizeNewPath(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().replace(/^\/+|\/+$/g, '')
  if (trimmed === '' || trimmed.includes('\\')) return null
  const parts = trimmed.split('/')
  if (parts.some(part => part === '' || part === '.' || part === '..')) return null
  return trimmed
}

function encodeTrashPath(path) {
  return path.split('/').map(encodeURIComponent).join('/')
}

async function moveToTrash(targetPath) {
  if (process.platform !== 'linux') return false
  const dataHome = process.env.XDG_DATA_HOME || resolve(homedir(), '.local/share')
  const filesDir = resolve(dataHome, 'Trash/files')
  const infoDir = resolve(dataHome, 'Trash/info')
  try {
    await mkdir(filesDir, { recursive: true })
    await mkdir(infoDir, { recursive: true })
  } catch {
    return false
  }
  const base = basename(targetPath)
  let name = base
  let suffix = 2
  while (
    await nodeOccupied(resolve(filesDir, name))
    || await nodeOccupied(resolve(infoDir, `${name}.trashinfo`))
  ) {
    name = `${base}.${suffix}`
    suffix += 1
  }
  const destination = resolve(filesDir, name)
  const infoPath = resolve(infoDir, `${name}.trashinfo`)
  const info = `[Trash Info]\nPath=${encodeTrashPath(targetPath)}\nDeletionDate=${new Date().toISOString().slice(0, 19)}\n`
  try {
    await writeFile(infoPath, info, { encoding: 'utf8', flag: 'wx' })
    try {
      await nodeRename(targetPath, destination)
    } catch (error) {
      if (error?.code !== 'EXDEV') throw error
      await cp(targetPath, destination, {
        recursive: true,
        force: false,
        errorOnExist: true,
        preserveTimestamps: true,
        dereference: false,
      })
      await rm(targetPath, { recursive: true, force: false })
    }
    return true
  } catch {
    try {
      await rm(destination, { recursive: true, force: true })
    } catch {
      // Best-effort cleanup.
    }
    try {
      await rm(infoPath, { force: true })
    } catch {
      // Best-effort cleanup.
    }
    return false
  }
}

async function moveToRecycle(root, targetPath, relativePath) {
  try {
    const recycleRoot = resolve(root, '.recycle')
    if (!isNodeInside(root, recycleRoot) || recycleRoot === root) return false
    let destination = resolve(recycleRoot, typeof relativePath === 'string' && relativePath !== '' ? relativePath : basename(targetPath))
    if (!isNodeInside(recycleRoot, destination) || destination === recycleRoot) {
      destination = resolve(recycleRoot, basename(targetPath))
    }
    const destinationDir = dirname(destination)
    const base = basename(destination)
    let candidate = destination
    let suffix = 2
    while (await nodeOccupied(candidate)) {
      candidate = resolve(destinationDir, `${base}.${suffix}`)
      suffix += 1
    }
    await mkdir(destinationDir, { recursive: true })
    try {
      await nodeRename(targetPath, candidate)
    } catch (error) {
      if (error?.code !== 'EXDEV') throw error
      await cp(targetPath, candidate, {
        recursive: true,
        force: false,
        errorOnExist: true,
        preserveTimestamps: true,
        dereference: false,
      })
      await rm(targetPath, { recursive: true, force: false })
    }
    return true
  } catch {
    return false
  }
}

function nodeFailure(error) {
  const code = typeof error?.code === 'string' ? error.code : ''
  const message = error instanceof Error ? error.message : String(error)
  switch (code) {
    case 'OUTSIDE_WORKSPACE':
      return failure(403, 'outside-workspace', message)
    case 'ENOENT':
      return failure(404, 'not-found', message)
    case 'EEXIST':
    case 'ENOTEMPTY':
      return failure(409, 'already-exists', message)
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return failure(403, 'permission-denied', message)
    case 'ENOTDIR':
      return failure(400, 'not-directory', message)
    case 'EISDIR':
      return failure(400, 'not-regular-file', message)
    default:
      return failure(500, 'internal', message)
  }
}

async function handleCreate(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const filePath = normalizeNewPath(body.path)
  if (filePath === null || filePath.length > MAX_PATH_LENGTH) {
    return failure(400, 'bad-request', 'path must be a valid relative file name.')
  }
  const auth = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (auth.error !== undefined) return auth.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, auth.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  const target = resolved.target
  const denied = await writableFailure(ctx, fs, target, auth.policy, request.signal)
  if (denied !== undefined) return denied

  const stat = await statTarget(fs, target, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  if (stat.info !== undefined) return failure(409, 'already-exists', 'A file or folder with that name already exists.')

  const content = typeof body.content === 'string' ? body.content : ''
  if (Buffer.byteLength(content, 'utf8') > MAX_EDIT_BYTES) {
    return failure(413, 'too-large', `The content exceeds the ${MAX_EDIT_BYTES} byte editor limit.`, { limit: MAX_EDIT_BYTES })
  }
  try {
    const root = await realpath(auth.rootPath)
    const targetPath = await nodeNewPath(root, filePath)
    if (!isNodeInside(root, targetPath)) throw workspacePathError()
    await mkdir(dirname(targetPath), { recursive: true })
  } catch (error) {
    return nodeFailure(error)
  }
  try {
    const local = await writeLocalAtomic(fs, target, new TextEncoder().encode(content), { createIfAbsent: true }, request.signal)
    if (local !== null) {
      if (local instanceof Response) return local
      return json(200, { path: filePath, version: local.version, operation: local.operation })
    }
  } catch (error) {
    return nodeFailure(error)
  }
  try {
    const outcome = await fs.writeText(
      target,
      content,
      { kind: 'createIfAbsent' },
      request.signal,
      auth.policy,
    )
    return json(200, { path: filePath, version: outcome.version, operation: outcome.operation })
  } catch (error) {
    if (nodeWriteFallbackEligible(error)) {
      try {
        const fallback = await nodeWriteFallback(fs, auth, target, filePath, new TextEncoder().encode(content), null, request.signal)
        if (fallback instanceof Response) return fallback
        return json(200, { path: filePath, version: fallback.version, operation: fallback.operation })
      } catch (fallbackError) {
        return nodeFailure(fallbackError)
      }
    }
    return fsFailure(error)
  }
}

async function handleDelete(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const filePath = cleanString(body.path, MAX_PATH_LENGTH)
  if (filePath === '') {
    return failure(400, 'bad-request', 'path is required.')
  }
  const auth = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (auth.error !== undefined) return auth.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, auth.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  const target = resolved.target
  const denied = await writableFailure(ctx, fs, target, auth.policy, request.signal)
  if (denied !== undefined) return denied

  const stat = await statTarget(fs, target, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  if (stat.info === undefined) return failure(404, 'not-found', 'The file no longer exists.')

  let root
  let recycleBase
  let targetReal
  try {
    root = await realpath(auth.rootPath)
    try {
      recycleBase = await realpath(auth.workspaceRootPath || auth.rootPath)
    } catch {
      recycleBase = root
    }
    targetReal = await nodeNewPath(root, filePath)
    if (targetReal === root) {
      return failure(400, 'bad-request', 'The Workspace root cannot be deleted.')
    }
    if (!isNodeInside(recycleBase, targetReal)) recycleBase = root
  } catch (error) {
    return nodeFailure(error)
  }
  const relativeTarget = isNodeInside(recycleBase, targetReal)
    ? relative(recycleBase, targetReal).split(sep).join('/')
    : ''
  const recycleRoot = resolve(recycleBase, '.recycle')
  if (targetReal === recycleRoot) {
    return failure(400, 'bad-request', 'The recycle bin cannot be deleted.')
  }
  const inRecycle = targetReal.startsWith(recycleRoot + sep)
  const type = stat.info.type === 'directory' ? 'directory' : 'file'
  if (!inRecycle && (type === 'directory' || type === 'file')) {
    if (await moveToRecycle(recycleBase, targetReal, relativeTarget)) {
      return json(200, { deleted: true, trashed: true, recycle: true, type })
    }
    if (await moveToTrash(targetReal)) {
      return json(200, { deleted: true, trashed: true, type })
    }
  }
  if (stat.info.type === 'directory') {
    try {
      await rm(targetReal, { recursive: true, force: false })
      return json(200, { deleted: true, type: 'directory' })
    } catch (error) {
      return nodeFailure(error)
    }
  }
  if (stat.info.type !== 'file') {
    return failure(400, 'unsupported', 'Only regular files can be deleted by the editor.')
  }

  try {
    await fs.deleteFile(target, { version: stat.info.version }, request.signal, auth.policy)
    return json(200, { deleted: true })
  } catch (error) {
    return fsFailure(error)
  }
}

async function handleRename(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const fromPath = cleanString(body.from, MAX_PATH_LENGTH)
  const toPath = cleanString(body.to, MAX_PATH_LENGTH)
  if (fromPath === '' || toPath === '') {
    return failure(400, 'bad-request', 'from and to are required.')
  }
  const auth = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (auth.error !== undefined) return auth.error

  const fs = ctx.fs
  let source
  let destination
  try {
    source = await fs.resolve(fromPath, { cwd: auth.rootPath, signal: request.signal })
    destination = await fs.resolve(toPath, { cwd: auth.rootPath, signal: request.signal })
  } catch (error) {
    return fsFailure(error)
  }
  const sameTarget = source.targetKey === destination.targetKey
  const caseOnly = sameTarget
    && fromPath !== toPath
    && dirname(fromPath) === dirname(toPath)
    && basename(fromPath).toLowerCase() === basename(toPath).toLowerCase()
  if (sameTarget && !caseOnly) {
    return failure(400, 'same-path', 'The source and destination are the same file.')
  }
  for (const target of [source, destination]) {
    const denied = await writableFailure(ctx, fs, target, auth.policy, request.signal)
    if (denied !== undefined) return denied
  }

  if (caseOnly) {
    try {
      const root = await realpath(auth.rootPath)
      const sourceReal = await nodeExistingPath(root, fromPath)
      const destinationReal = await nodeNewPath(root, toPath)
      const info = await nodeStat(sourceReal)
      const temporaryBase = `.${basename(sourceReal)}.${process.pid}.rename`
      let temporary = resolve(dirname(sourceReal), temporaryBase)
      let counter = 1
      while (await nodeOccupied(temporary)) {
        temporary = resolve(dirname(sourceReal), `${temporaryBase}.${counter}`)
        counter += 1
      }
      await nodeRename(sourceReal, temporary)
      try {
        await nodeRename(temporary, destinationReal)
      } catch (error) {
        try {
          await nodeRename(temporary, sourceReal)
        } catch {
          // Restore is best effort.
        }
        throw error
      }
      return json(200, {
        from: fromPath,
        to: toPath,
        operation: 'move',
        type: info.isDirectory() ? 'directory' : 'file',
      })
    } catch (error) {
      return nodeFailure(error)
    }
  }

  const stat = await statTarget(fs, source, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  if (stat.info === undefined) return failure(404, 'not-found', 'The file no longer exists.')
  const existing = await statTarget(fs, destination, request.signal)
  if (existing.error !== undefined) return fsFailure(existing.error)
  if (existing.info !== undefined) {
    return failure(409, 'already-exists', 'A file or folder with that name already exists.')
  }
  if (stat.info.type !== 'file' && stat.info.type !== 'directory') {
    return failure(400, 'unsupported', 'Only regular files and folders can be renamed by the editor.')
  }

  try {
    const root = await realpath(auth.rootPath)
    const sourceReal = await nodeNewPath(root, fromPath)
    const destinationReal = await nodeNewPath(root, toPath)
    if (!isNodeInside(root, sourceReal) || !isNodeInside(root, destinationReal)) {
      throw workspacePathError()
    }
    if (stat.info.type === 'directory' && isNodeInside(sourceReal, destinationReal)) {
      return failure(400, 'unsupported', 'A folder cannot be moved into itself.')
    }
    if (await nodeOccupied(destinationReal)) {
      return failure(409, 'already-exists', 'A file or folder with that name already exists.')
    }
    await moveNodePath(sourceReal, destinationReal, stat.info.type)
    return json(200, {
      from: fromPath,
      to: toPath,
      operation: 'move',
      type: stat.info.type,
    })
  } catch (error) {
    return nodeFailure(error)
  }
}

async function handleMkdir(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const dirPath = normalizeNewPath(body.path)
  if (dirPath === null || dirPath.length > MAX_PATH_LENGTH) {
    return failure(400, 'bad-request', 'path must be a valid relative folder name.')
  }
  const access = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (access.error !== undefined) return access.error

  try {
    const root = await realpath(access.rootPath)
    const target = await nodeNewPath(root, dirPath)
    if (await nodeExists(target)) {
      return failure(409, 'already-exists', 'A file or folder with that name already exists.')
    }
    await mkdir(target, { recursive: true })
    return json(200, { path: dirPath })
  } catch (error) {
    return nodeFailure(error)
  }
}

async function handleCopy(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const fromPath = cleanString(body.from, MAX_PATH_LENGTH)
  const toPath = cleanString(body.to, MAX_PATH_LENGTH)
  if (fromPath === '' || toPath === '') {
    return failure(400, 'bad-request', 'from and to are required.')
  }
  const access = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (access.error !== undefined) return access.error

  try {
    const root = await realpath(access.rootPath)
    const source = await nodeExistingPath(root, fromPath)
    const destination = await nodeNewPath(root, toPath)
    if (isNodeInside(source, destination) && destination !== source) {
      return failure(400, 'unsupported', 'A folder cannot be copied into itself.')
    }
    const finalDestination = await freeCopyPath(destination)
    if (!isNodeInside(root, finalDestination)) {
      throw workspacePathError()
    }
    const info = await nodeStat(source)
    const copyOptions = {
      recursive: true,
      force: false,
      errorOnExist: true,
      dereference: false,
    }
    try {
      await cp(source, finalDestination, { ...copyOptions, preserveTimestamps: true })
    } catch (error) {
      if (!['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(error?.code)) throw error
      try {
        await rm(finalDestination, { recursive: true, force: true })
      } catch {
        // Best-effort cleanup before retrying without timestamp preservation.
      }
      await cp(source, finalDestination, { ...copyOptions, preserveTimestamps: false })
    }
    return json(200, {
      from: fromPath,
      to: relative(root, finalDestination).split(sep).join('/'),
      type: info.isDirectory() ? 'directory' : 'file',
    })
  } catch (error) {
    return nodeFailure(error)
  }
}

async function handleFiles(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const access = await resolveAccessContext(ctx, body, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  let root
  try {
    root = await realpath(access.rootPath)
  } catch (error) {
    return nodeFailure(error)
  }
  try {
    const { stdout } = await execFileAsync(
      'rg',
      ['--files', '--hidden', '--glob', '!**/.git/**'],
      {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
        timeout: 8000,
        signal: request.signal,
      },
    )
    const lines = stdout.split('\n').filter(Boolean).filter(line => !isAtomicTempName(basename(line)))
    const files = lines.slice(0, 50000)
    return json(200, { files, truncated: lines.length > 50000 })
  } catch (error) {
    if (error?.code === 1 && error.stdout) {
      const lines = String(error.stdout).split('\n').filter(Boolean).filter(line => !isAtomicTempName(basename(line)))
      const files = lines.slice(0, 50000)
      return json(200, { files, truncated: lines.length > 50000 })
    }
    if (error?.code === 1) return json(200, { files: [], truncated: false })
    if (error?.code === 'ENOENT') {
      return failure(503, 'search-unavailable', 'ripgrep (rg) is not available on the Host.')
    }
    return nodeFailure(error)
  }
}

function splitGlobPatterns(text) {
  if (typeof text !== 'string') return []
  const patterns = []
  let current = ''
  let braces = 0
  let brackets = 0
  let escaped = false
  for (const character of text) {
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
    if (character === '{') braces += 1
    else if (character === '}' && braces > 0) braces -= 1
    else if (character === '[') brackets += 1
    else if (character === ']' && brackets > 0) brackets -= 1
    if (character === ',' && braces === 0 && brackets === 0) {
      patterns.push(current.trim())
      current = ''
      continue
    }
    current += character
  }
  patterns.push(current.trim())
  return patterns.filter(Boolean)
}

function searchGlobArgs(include, exclude) {
  const args = []
  const add = (text, negated) => {
    for (let pattern of splitGlobPatterns(text)) {
      pattern = pattern.replace(/\/+$/, '')
      const anchored = pattern.startsWith('./') || pattern.startsWith('/')
      const body = pattern.replace(/^\.\//, '').replace(/^\/+/, '')
      if (body === '') continue
      const base = anchored || body.includes('/') ? body : `**/${body}`
      const prefix = negated ? '!' : ''
      args.push('--glob', `${prefix}${base}`)
      args.push('--glob', `${prefix}${base}/**`)
    }
  }
  add(include, false)
  add(exclude, true)
  return args
}

function buildSearchArgs(query, options, filesOnly) {
  const args = filesOnly ? ['--files-with-matches'] : ['--vimgrep', '--no-heading']
  args.push('--color', 'never')
  args.push(options.caseSensitive ? '--case-sensitive' : '--ignore-case')
  if (options.wholeWord) args.push('--word-regexp')
  if (!options.regex) args.push('-F')
  args.push('--hidden')
  if (options.includeIgnored) args.push('--no-ignore')
  args.push('--glob', '!**/.git/**')
  args.push(...searchGlobArgs(options.include, options.exclude))
  if (!filesOnly) {
    args.push('--max-count', '50')
    args.push('--max-columns', '2000')
    args.push('--max-columns-preview')
  }
  args.push('--', query, '.')
  return args
}

function searchOptionsFromBody(body) {
  return {
    caseSensitive: body.caseSensitive === true,
    wholeWord: body.wholeWord === true,
    regex: body.regex === true,
    include: typeof body.include === 'string' ? body.include : '',
    exclude: typeof body.exclude === 'string' ? body.exclude : '',
    includeIgnored: body.includeIgnored === true,
  }
}

function runRipgrepSearch(cwd, args, options = {}) {
  const {
    signal,
    timeoutMs = 15000,
    maxLines = 501,
    maxLineChars = 10000,
    maxBytes = 8 * 1024 * 1024,
  } = options
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn('rg', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      reject(error)
      return
    }
    let settled = false
    let lines = []
    let buffer = ''
    let stderr = ''
    let accumulatedBytes = 0
    let clippedLines = false
    let timeout
    const abortError = () => Object.assign(new Error('The search was aborted.'), { name: 'AbortError' })
    const cleanup = () => {
      if (timeout) clearTimeout(timeout)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    const finish = (result, error, stopChild = false) => {
      if (settled) return
      settled = true
      cleanup()
      if (stopChild) {
        try {
          child.kill()
        } catch {
          // The search process may already have exited.
        }
      }
      if (error) reject(error)
      else resolve(result)
    }
    const appendLine = (rawLine) => {
      let line = rawLine
      if (line.length > maxLineChars) {
        line = line.slice(0, maxLineChars)
        clippedLines = true
      }
      lines.push(line)
      accumulatedBytes += line.length + 1
    }
    const onAbort = () => finish(null, abortError(), true)
    if (signal) {
      if (signal.aborted) {
        finish(null, abortError(), true)
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }
    timeout = setTimeout(() => {
      finish(null, Object.assign(new Error('The search timed out.'), { code: 'ETIMEDOUT' }), true)
    }, timeoutMs)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', chunk => {
      if (stderr.length < 65536) stderr += chunk.slice(0, 65536 - stderr.length)
    })
    child.stdout.on('data', chunk => {
      if (settled) return
      buffer += chunk
      let index
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index)
        buffer = buffer.slice(index + 1)
        if (line === '') continue
        appendLine(line)
        if (lines.length >= maxLines || accumulatedBytes >= maxBytes) {
          finish({ stdout: lines.join('\n'), stderr, code: 0, truncated: true }, null, true)
          return
        }
      }
      if (!settled && accumulatedBytes + buffer.length > maxBytes) {
        finish({ stdout: lines.join('\n'), stderr, code: 0, truncated: true }, null, true)
      }
    })
    child.on('error', error => finish(null, error))
    child.on('close', code => {
      if (settled) return
      if (buffer !== '') appendLine(buffer)
      finish({ stdout: lines.join('\n'), stderr, code, truncated: clippedLines })
    })
  })
}

function normalizeEncodingName(name) {
  if (typeof name !== 'string') return ''
  const lower = name.trim().toLowerCase()
  if (lower === 'utf-8' || lower === 'utf8') return 'utf8'
  if (lower === 'utf-8 bom' || lower === 'utf8bom' || lower === 'utf-8bom') return 'utf8bom'
  if (lower === 'utf-16le' || lower === 'utf16le') return 'utf16le'
  if (lower === 'utf-16be' || lower === 'utf16be') return 'utf16be'
  return lower
}

function decodeTextBytes(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)
  if (buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    try {
      return {
        encoding: 'utf8bom',
        text: new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(3)),
      }
    } catch {
      return null
    }
  }
  if (buffer.length >= 2 && buffer[0] === 0xFF && buffer[1] === 0xFE) {
    try {
      return {
        encoding: 'utf16le',
        text: new TextDecoder('utf-16le', { fatal: true }).decode(buffer.subarray(2)),
      }
    } catch {
      return null
    }
  }
  if (buffer.length >= 2 && buffer[0] === 0xFE && buffer[1] === 0xFF) {
    try {
      return {
        encoding: 'utf16be',
        text: new TextDecoder('utf-16be', { fatal: true }).decode(buffer.subarray(2)),
      }
    } catch {
      return null
    }
  }
  if (buffer.includes(0)) return null
  try {
    return {
      encoding: 'utf8',
      text: new TextDecoder('utf-8', { fatal: true }).decode(buffer),
    }
  } catch {
    // Try a legacy encoding below.
  }
  let detected = null
  try {
    detected = chardet.detect(buffer)
  } catch {
    detected = null
  }
  let encoding = normalizeEncodingName(detected)
  if (encoding === '' || encoding === 'utf8' || encoding === 'utf8bom' || encoding.startsWith('utf-16')) {
    encoding = 'windows-1252'
  }
  if (!iconv.encodingExists(encoding)) return null
  try {
    return { encoding, text: iconv.decode(buffer, encoding) }
  } catch {
    return null
  }
}

function encodeTextBytes(text, encoding) {
  const name = normalizeEncodingName(encoding || 'utf8')
  if (name === 'utf8' || name === '') return Buffer.from(text, 'utf8')
  if (name === 'utf8bom') {
    return Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(text, 'utf8')])
  }
  if (!iconv.encodingExists(name)) {
    throw Object.assign(new Error(`Unsupported encoding "${encoding}".`), { code: 'encoding-unsupported' })
  }
  let encoded
  if (name === 'utf16le') {
    encoded = Buffer.concat([Buffer.from([0xFF, 0xFE]), iconv.encode(text, 'utf16le')])
  } else if (name === 'utf16be') {
    encoded = Buffer.concat([Buffer.from([0xFE, 0xFF]), iconv.encode(text, 'utf16be')])
  } else {
    encoded = iconv.encode(text, name)
  }
  const decoded = name === 'utf16le' || name === 'utf16be'
    ? iconv.decode(encoded.subarray(2), name)
    : iconv.decode(encoded, name)
  if (decoded !== text) {
    throw Object.assign(new Error(`Text cannot be represented in ${encoding}.`), { code: 'encoding-unrepresentable' })
  }
  return encoded
}

function isKnownEncoding(name) {
  const normalized = normalizeEncodingName(name)
  return normalized === 'utf8'
    || normalized === 'utf8bom'
    || normalized === 'utf16le'
    || normalized === 'utf16be'
    || (normalized !== '' && iconv.encodingExists(normalized))
}

function decodeEditorBytes(bytes, forcedEncoding) {
  let decoded
  if (typeof forcedEncoding === 'string' && forcedEncoding.trim() !== '') {
    const name = normalizeEncodingName(forcedEncoding)
    if (!isKnownEncoding(name)) return null
    const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)
    let start = 0
    if (
      (name === 'utf8' || name === 'utf8bom')
      && buffer.length >= 3
      && buffer[0] === 0xEF
      && buffer[1] === 0xBB
      && buffer[2] === 0xBF
    ) {
      start = 3
    } else if (name === 'utf16le' && buffer.length >= 2 && buffer[0] === 0xFF && buffer[1] === 0xFE) {
      start = 2
    } else if (name === 'utf16be' && buffer.length >= 2 && buffer[0] === 0xFE && buffer[1] === 0xFF) {
      start = 2
    }
    try {
      let text
      if (name === 'utf16le' || name === 'utf16be') {
        text = new TextDecoder(name, { fatal: true }).decode(buffer.subarray(start))
      } else if (name === 'utf8' || name === 'utf8bom') {
        text = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(start))
      } else {
        text = iconv.decode(buffer.subarray(start), name)
      }
      decoded = { encoding: name, text }
    } catch {
      return null
    }
  } else {
    decoded = decodeTextBytes(bytes)
  }
  if (decoded === null) return null
  return {
    ...decoded,
    lineEnding: detectLineEnding(decoded.text),
    text: decoded.text.replace(/\r\n|\r/g, '\n'),
  }
}

function detectLineEnding(text) {
  let lf = 0
  let crlf = 0
  let cr = 0
  const pattern = /\r\n|\n|\r/g
  let match
  let count = 0
  while ((match = pattern.exec(text)) !== null && count < 1000) {
    if (match[0] === '\r\n') crlf += 1
    else if (match[0] === '\n') lf += 1
    else cr += 1
    count += 1
  }
  if (crlf > lf && crlf >= cr) return '\r\n'
  if (cr > lf && cr > crlf) return '\r'
  return '\n'
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildReplaceRegex(query, options) {
  const body = options.regex ? query : escapeRegExp(query)
  const wrapped = options.wholeWord
    ? `(?<![A-Za-z0-9_])(?:${body})(?![A-Za-z0-9_])`
    : body
  return new RegExp(wrapped, `g${options.caseSensitive ? '' : 'i'}`)
}

function argsToMatch(args) {
  const last = args[args.length - 1]
  const hasGroups = last !== null && typeof last === 'object'
  const match = args.slice(0, args.length - (hasGroups ? 3 : 2))
  return { match, groups: hasGroups ? last : undefined }
}

function expandRegexReplacement(template, match, groups, lineEnding) {
  let out = ''
  let index = 0
  while (index < template.length) {
    const character = template[index]
    if (character === '\\') {
      const next = template[index + 1]
      if (next === 'n') {
        out += lineEnding
        index += 2
        continue
      }
      if (next === 't') {
        out += '\t'
        index += 2
        continue
      }
      if (next === '\\') {
        out += '\\'
        index += 2
        continue
      }
      if (next !== undefined && next >= '0' && next <= '9') {
        const groupIndex = Number(next)
        if (groupIndex < match.length) out += match[groupIndex] ?? ''
        else out += `\\${next}`
        index += 2
        continue
      }
      out += character
      index += 1
      continue
    }
    if (character === '$') {
      const next = template[index + 1]
      if (next === '$') {
        out += '$'
        index += 2
        continue
      }
      if (next === '&') {
        out += match[0] ?? ''
        index += 2
        continue
      }
      if (next === '{') {
        const end = template.indexOf('}', index + 2)
        if (end !== -1) {
          const name = template.slice(index + 2, end)
          let value
          if (/^\d+$/.test(name)) value = match[Number(name)]
          else if (groups && Object.hasOwn(groups, name)) value = groups[name]
          if (value !== undefined) {
            out += value ?? ''
            index = end + 1
            continue
          }
        }
      }
      if (next !== undefined && next >= '0' && next <= '9') {
        let end = index + 1
        while (end < template.length && end < index + 3 && template[end] >= '0' && template[end] <= '9') {
          end += 1
        }
        const groupIndex = Number(template.slice(index + 1, end))
        if (groupIndex < match.length) {
          out += match[groupIndex] ?? ''
          index = end
          continue
        }
      }
      out += character
      index += 1
      continue
    }
    out += character
    index += 1
  }
  return out
}

function replaceTextLines(text, regex, replacement, options, lineEnding) {
  const parts = text.split(/(\r\n|\n|\r)/)
  let replacements = 0
  for (let index = 0; index < parts.length; index += 2) {
    const line = parts[index]
    const replaced = line.replace(regex, (...args) => {
      const { match, groups } = argsToMatch(args)
      if (match[0] === '') return ''
      replacements += 1
      if (options.regex) return expandRegexReplacement(replacement, match, groups, lineEnding)
      return replacement
    })
    if (replaced !== line) parts[index] = replaced
  }
  return { text: parts.join(''), replacements }
}

async function handleSearch(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const query = typeof body.query === 'string' ? body.query : ''
  if (query.trim() === '' || query.includes('\n') || query.includes('\0')) {
    return failure(400, 'bad-request', 'query must be a non-empty single-line string.')
  }
  const access = await resolveAccessContext(ctx, body, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  let root
  try {
    root = await realpath(access.rootPath)
  } catch (error) {
    return nodeFailure(error)
  }
  try {
    const options = searchOptionsFromBody(body)
    const { stdout, stderr, code, truncated: outputTruncated = false } = await runRipgrepSearch(
      root,
      buildSearchArgs(query, options, false),
      {
        signal: request.signal,
        timeoutMs: 15000,
        maxLines: 501,
      },
    )
    if (code === 1) return json(200, { matches: [], truncated: false })
    if (code === 2) {
      const message = stderr.trim().split('\n')[0]
      return failure(400, 'invalid-query', message || 'The search expression is invalid.')
    }
    if (code !== 0) {
      return failure(500, 'search-failed', stderr.trim().split('\n')[0] || 'The search failed.')
    }
    const matches = []
    let truncated = outputTruncated === true
    for (const line of stdout.split('\n')) {
      if (line === '') continue
      if (matches.length >= 500) {
        truncated = true
        break
      }
      const match = /^(.+?):(\d+):(\d+):(.*)$/.exec(line)
      if (match === null) continue
      matches.push({
        path: match[1].replace(/^\.\//, ''),
        line: Number(match[2]),
        column: Number(match[3]),
        text: match[4],
      })
    }
    return json(200, { matches, truncated })
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return failure(503, 'search-unavailable', 'ripgrep (rg) is not available on the Host.')
    }
    return nodeFailure(error)
  }
}

async function handleReplace(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const query = typeof body.query === 'string' ? body.query : ''
  const replacement = typeof body.replacement === 'string' ? body.replacement : ''
  if (query.trim() === '' || query.includes('\n') || query.includes('\0')) {
    return failure(400, 'bad-request', 'query must be a non-empty single-line string.')
  }
  if (replacement.includes('\0')) {
    return failure(400, 'bad-request', 'replacement cannot contain a NUL byte.')
  }
  const options = searchOptionsFromBody(body)
  const access = await resolveAccessContext(ctx, body, request.signal, { write: true })
  if (access.error !== undefined) return access.error

  let root
  try {
    root = await realpath(access.rootPath)
  } catch (error) {
    return nodeFailure(error)
  }
  let regex
  try {
    regex = buildReplaceRegex(query, options)
  } catch (error) {
    return failure(400, 'invalid-query', error instanceof Error ? error.message : 'The search expression is invalid.')
  }
  let stdout
  try {
    ({ stdout } = await execFileAsync(
      'rg',
      buildSearchArgs(query, options, true),
      {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        timeout: 15000,
        signal: request.signal,
      },
    ))
  } catch (error) {
    if (error?.code === 1) {
      return json(200, { files: [], replacements: 0, skipped: [] })
    }
    if (error?.code === 'ENOENT') {
      return failure(503, 'search-unavailable', 'ripgrep (rg) is not available on the Host.')
    }
    if (error?.code === 2) {
      const message = typeof error.stderr === 'string'
        ? error.stderr.trim().split('\n')[0]
        : ''
      return failure(400, 'invalid-query', message || 'The search expression is invalid.')
    }
    return nodeFailure(error)
  }

  const files = stdout
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .slice(0, 5000)
    .map(line => line.replace(/^\.\//, ''))
  const changedFiles = []
  const skipped = []
  let replacements = 0
  for (const relativePath of files) {
    let target
    try {
      target = await nodeNewPath(root, relativePath)
      if (!isNodeInside(root, target)) {
        skipped.push({ path: relativePath, reason: 'outside-workspace' })
        continue
      }
    } catch (error) {
      skipped.push({
        path: relativePath,
        reason: error instanceof Error ? error.message : String(error),
      })
      continue
    }
    let bytes
    try {
      bytes = await readFile(target)
    } catch (error) {
      skipped.push({
        path: relativePath,
        reason: error instanceof Error ? error.message : String(error),
      })
      continue
    }
    const decoded = decodeTextBytes(bytes)
    if (decoded === null) {
      skipped.push({ path: relativePath, reason: 'unsupported-encoding' })
      continue
    }
    const lineEnding = detectLineEnding(decoded.text)
    const result = replaceTextLines(decoded.text, regex, replacement, options, lineEnding)
    if (result.replacements === 0) continue
    try {
      await writeFile(target, encodeTextBytes(result.text, decoded.encoding))
    } catch (error) {
      skipped.push({
        path: relativePath,
        reason: error instanceof Error ? error.message : String(error),
      })
      continue
    }
    replacements += result.replacements
    changedFiles.push(relativePath)
  }
  return json(200, {
    files: changedFiles,
    replacements,
    skipped,
  })
}

function sessionTitleForDirectory(relativeDirectory, fallbackName) {
  const parts = typeof relativeDirectory === 'string'
    ? relativeDirectory.split(/[\\/]/).filter(Boolean)
    : []
  return parts.length === 0
    ? (fallbackName || 'session')
    : parts.length === 1
      ? parts[0]
      : parts.length === 2
        ? `${parts[0]}/${parts[1]}`
        : `${parts[0]}...${parts[parts.length - 1]}`
}

async function handleCreateSession(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const workspaceId = cleanString(body.workspaceId, 512)
  if (workspaceId === '') return failure(400, 'bad-request', 'workspaceId is required.')
  const dirPath = typeof body.path === 'string' && body.path.length <= MAX_PATH_LENGTH && !body.path.includes('\0')
    ? body.path
    : null
  if (dirPath === null) return failure(400, 'bad-request', 'path must be a string.')

  const workspace = ctx.workspaceRegistry.get(workspaceId)
  if (workspace === undefined) return failure(404, 'workspace-not-found', 'The Workspace is not available.')

  let root
  let directory
  try {
    root = await realpath(workspaceMainDirectory(ctx, workspace))
    directory = await nodeExistingPath(root, dirPath === '' || dirPath === '.' ? '.' : dirPath)
    const info = await nodeStat(directory)
    if (!info.isDirectory()) {
      return failure(400, 'not-directory', 'A session can only be created on a directory.')
    }
  } catch (error) {
    return nodeFailure(error)
  }
  const fresh = body.fresh === true
  const relativeDirectory = relative(root, directory).split(sep).join('/')
  const isRoot = relativeDirectory === ''
  const rootName = typeof workspace.title === 'string' && workspace.title.trim() !== ''
    ? workspace.title.trim()
    : basename(root)
  const title = isRoot ? rootName : basename(directory)
  let existingSession = null
  if (!fresh) {
    try {
      const listed = await ctx.sessionController.list({}, request.signal)
      const candidates = []
      const archivedIds = new Set()
      try {
        const archived = ctx.workspaceRegistry.archivedSessionIds
        if (Array.isArray(archived)) {
          for (const sessionId of archived) {
            if (typeof sessionId === 'string' && sessionId !== '') archivedIds.add(sessionId)
          }
        }
      } catch {
        // Archive membership is best effort; fresh sessions remain usable.
      }
      for (const item of listed.items || []) {
        if (!item || typeof item.sessionId !== 'string' || item.sessionId === '') continue
        if (item.origin === 'subagent' || (typeof item.parentSessionId === 'string' && item.parentSessionId !== '')) continue
        if (archivedIds.has(item.sessionId)) continue
        if (typeof item.cwd !== 'string' || item.cwd === '') continue
        let itemCwd
        try {
          itemCwd = resolve(item.cwd)
        } catch {
          continue
        }
        if (itemCwd !== directory) continue
        const candidateTitle = item.projections && item.projections.values
          ? item.projections.values.title
          : undefined
        const parsedUpdatedAt = typeof item.updatedAt === 'number'
          ? item.updatedAt
          : Date.parse(typeof item.updatedAt === 'string' ? item.updatedAt : '')
        candidates.push({
          sessionId: item.sessionId,
          title: typeof candidateTitle === 'string' ? candidateTitle.trim() : '',
          updatedAt: Number.isFinite(parsedUpdatedAt) ? parsedUpdatedAt : 0,
        })
      }
      existingSession = candidates
        .filter(candidate => candidate.title === title)
        .sort((left, right) => right.updatedAt - left.updatedAt)[0] || null
    } catch (error) {
      return failure(500, 'session-list-failed', error instanceof Error ? error.message : String(error))
    }
  }

  if (existingSession !== null) {
    try {
      const alreadyAttached = Array.isArray(workspace.sessionIds)
        && workspace.sessionIds.includes(existingSession.sessionId)
      if (!alreadyAttached) await workspace.attachSession(existingSession.sessionId)
    } catch (error) {
      return failure(500, 'session-attach-failed', error instanceof Error ? error.message : String(error))
    }
    return json(200, {
      sessionId: existingSession.sessionId,
      title: existingSession.title || title,
      workspaceId: workspace.id,
      cwd: directory,
      reused: true,
    })
  }

  let sessionId
  try {
    const created = await ctx.sessionController.create({ cwd: directory })
    sessionId = created.sessionId
  } catch (error) {
    return failure(500, 'session-create-failed', error instanceof Error ? error.message : String(error))
  }
  try {
    await workspace.attachSession(sessionId)
  } catch (error) {
    return failure(500, 'session-attach-failed', error instanceof Error ? error.message : String(error))
  }
  if (title !== '') {
    try {
      await ctx.sessionController.rename({ sessionId, title })
    } catch (error) {
      return failure(500, 'session-rename-failed', error instanceof Error ? error.message : String(error))
    }
  }
  return json(200, {
    sessionId,
    title,
    workspaceId: workspace.id,
    cwd: directory,
    reused: false,
  })
}

async function handleReveal(ctx, request) {
  const body = await readBody(request)
  if (body === null) return failure(400, 'bad-request', 'The request body must be a JSON object.')
  const requestedPath = typeof body.path === 'string' && body.path.length <= MAX_PATH_LENGTH && !body.path.includes('\0')
    ? body.path
    : null
  if (requestedPath === null) return failure(400, 'bad-request', 'path must be a string.')
  const auth = await resolveAccessContext(ctx, body, request.signal, {})
  if (auth.error !== undefined) return auth.error
  try {
    const root = await realpath(auth.rootPath)
    const target = await nodeExistingPath(root, requestedPath === '' || requestedPath === '.' ? '.' : requestedPath)
    const info = await nodeStat(target)
    const directory = info.isDirectory() ? target : dirname(target)
    const directoryInfo = await nodeStat(directory)
    if (!directoryInfo.isDirectory()) {
      return failure(400, 'not-directory', 'The containing path is not a directory.')
    }
    await openSystemFileManager(directory)
    return json(200, { directory })
  } catch (error) {
    if (error?.code === 'FILE_MANAGER_UNAVAILABLE') {
      return failure(503, 'file-manager-unavailable', error instanceof Error ? error.message : String(error))
    }
    return nodeFailure(error)
  }
}

async function handleOffice(ctx, request) {
  const url = new URL(request.url)
  const workspaceId = cleanString(url.searchParams.get('workspaceId') ?? '', 512)
  const sessionId = cleanString(url.searchParams.get('sessionId') ?? '', 512)
  const filePath = cleanString(url.searchParams.get('path') ?? '', MAX_PATH_LENGTH)
  if ((workspaceId === '' && sessionId === '') || filePath === '') {
    return failure(400, 'bad-request', 'workspaceId or sessionId, and path, are required.')
  }
  const extension = filePath.slice(filePath.lastIndexOf('.') + 1).toLowerCase()
  if (!['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(extension)) {
    return failure(415, 'not-office', 'Only Word, Excel, and PowerPoint files can be previewed here.')
  }
  const access = await resolveAccessContext(ctx, { workspaceId, sessionId }, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  let root
  let target
  let info
  try {
    root = await realpath(access.rootPath)
    target = await nodeExistingPath(root, filePath)
    info = await nodeStat(target)
    if (!info.isFile()) return failure(400, 'not-regular-file', 'Only regular files can be previewed.')
  } catch (error) {
    return nodeFailure(error)
  }
  if (info.size > MAX_OFFICE_BYTES) {
    return failure(413, 'office-too-large', `The Office file exceeds the ${MAX_OFFICE_BYTES} byte preview limit.`)
  }
  const version = `${info.mtimeMs}:${info.size}`
  const source = {
    key: `dsh-files:${access.workspaceId || access.sessionId}:${target}`,
    version,
    bytes: info.size,
    async read(signal, maxBytes) {
      const bytes = await readFile(target, { signal })
      if (bytes.byteLength > maxBytes + 1) {
        const error = new Error('The Office file exceeds the converter input limit.')
        error.code = 'input-too-large'
        throw error
      }
      return { bytes: new Uint8Array(bytes), version }
    },
  }
  try {
    const result = await ctx.officeKit.convert({
      extension,
      priority: 'foreground',
      source,
    }, request.signal)
    const headers = {
      'content-type': 'application/pdf',
      'content-disposition': 'inline',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-length': String(result.pdf.byteLength),
    }
    if (request.method === 'HEAD') return new Response(null, { status: 200, headers })
    return new Response(result.pdf, { status: 200, headers })
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : ''
    const message = error instanceof Error ? error.message : String(error)
    if (code === 'unavailable') return failure(503, 'office-unavailable', message)
    if (code === 'input-too-large' || code === 'output-too-large') return failure(413, 'office-too-large', message)
    if (code === 'invalid-document' || code === 'unsupported-format' || code === 'invalid-request') {
      return failure(415, 'office-invalid', message)
    }
    if (code === 'timeout') return failure(504, 'office-timeout', message)
    if (code === 'busy') return failure(429, 'office-busy', message)
    return failure(500, 'office-failed', message)
  }
}

async function handleWatch(ctx, request) {
  const url = new URL(request.url)
  const workspaceId = cleanString(url.searchParams.get('workspaceId') ?? '', 512)
  const sessionId = cleanString(url.searchParams.get('sessionId') ?? '', 512)
  if (workspaceId === '' && sessionId === '') return failure(400, 'bad-request', 'workspaceId or sessionId is required.')
  const access = await resolveAccessContext(ctx, { workspaceId, sessionId }, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  let root
  try {
    root = await realpath(access.rootPath)
    const info = await nodeStat(root)
    if (!info.isDirectory()) return failure(400, 'not-directory', 'The Workspace root is not a directory.')
  } catch (error) {
    return nodeFailure(error)
  }
  const watchTargets = []
  const seenTargets = new Set()
  const requestedDirs = ['', ...url.searchParams.getAll('dir')].slice(0, 129)
  const resolvedTargets = await Promise.all(requestedDirs.map(async (relativeDir) => {
    if (typeof relativeDir !== 'string' || relativeDir.length > MAX_PATH_LENGTH) return null
    try {
      const target = relativeDir === '' ? root : await nodeNewPath(root, relativeDir)
      const info = await nodeStat(target)
      if (!info.isDirectory()) return null
      return { target, relativeDir }
    } catch {
      return null
    }
  }))
  for (const resolved of resolvedTargets) {
    if (resolved === null || seenTargets.has(resolved.target)) continue
    seenTargets.add(resolved.target)
    watchTargets.push(resolved)
  }

  const encoder = new TextEncoder()
  const watchers = new Map()
  const pollSnapshots = new Map()
  let heartbeat
  let poller
  let streamController
  let onAbort = null
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    if (heartbeat) clearInterval(heartbeat)
    if (poller) clearInterval(poller)
    if (onAbort !== null) request.signal.removeEventListener('abort', onAbort)
    for (const watcher of watchers.values()) {
      try {
        watcher.close()
      } catch {
        // The watcher may already be closed.
      }
    }
    try {
      streamController?.close()
    } catch {
      // The stream may already be closed.
    }
  }

  onAbort = () => close()
  request.signal.addEventListener('abort', onAbort, { once: true })
  const stream = new ReadableStream({
    start(controller) {
      streamController = controller
      const send = (text) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(text))
        } catch {
          close()
        }
      }
      for (const { target, relativeDir } of watchTargets) {
        try {
          const watcher = fsWatch(target, { recursive: false }, (eventType, filename) => {
            if (closed) return
            let changed = relativeDir
            if (filename !== null && filename !== undefined) {
              const candidate = resolve(target, filename.toString())
              if (isNodeInside(root, candidate)) {
                changed = relative(root, candidate).split(sep).join('/')
              }
            }
            send(`data: ${JSON.stringify({ event: eventType, path: changed })}\n\n`)
          })
          watcher.on('error', () => {
            try {
              watcher.close()
            } catch {
              // The watcher may already be closed.
            }
          })
          watchers.set(target, watcher)
        } catch {
          // An unwatchable directory does not prevent watching the others.
        }
      }
      send(': connected\n\n')
      heartbeat = setInterval(() => send(': ping\n\n'), 20000)
      if (typeof heartbeat.unref === 'function') heartbeat.unref()
      let polling = false
      const poll = async () => {
        if (closed || polling) return
        polling = true
        try {
          for (const { target, relativeDir } of watchTargets) {
            if (closed) return
            let snapshot
            try {
              const entries = await readdir(target, { withFileTypes: true })
              snapshot = entries
                .map(entry => `${entry.name}:${entry.isDirectory() ? 'd' : entry.isFile() ? 'f' : entry.isSymbolicLink() ? 'l' : 'o'}`)
                .sort()
                .join('\n')
            } catch {
              snapshot = null
            }
            const previous = pollSnapshots.get(target)
            pollSnapshots.set(target, snapshot)
            if (previous === undefined || previous === snapshot) continue
            send(`data: ${JSON.stringify({ event: 'change', path: relativeDir })}\n\n`)
          }
        } finally {
          polling = false
        }
      }
      void poll()
      poller = setInterval(() => {
        void poll()
      }, 1500)
      if (typeof poller.unref === 'function') poller.unref()
    },
    cancel() {
      close()
    },
  })

  if (request.signal.aborted) close()
  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function attachmentDisposition(name) {
  const fallback = String(name || 'download')
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_')
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`
}

async function handleUpload(ctx, request) {
  const url = new URL(request.url)
  const workspaceId = cleanString(url.searchParams.get('workspaceId') ?? '', 512)
  const sessionId = cleanString(url.searchParams.get('sessionId') ?? '', 512)
  const filePath = normalizeNewPath(url.searchParams.get('path') ?? '')
  if (filePath === null) {
    return failure(400, 'bad-request', 'path must be a valid relative file name.')
  }
  const declaredLength = Number(request.headers.get('content-length') || '')
  if (Number.isFinite(declaredLength) && declaredLength > MAX_TRANSFER_BYTES) {
    return failure(413, 'upload-too-large', `The upload exceeds the ${MAX_TRANSFER_BYTES} byte limit.`, { limit: MAX_TRANSFER_BYTES })
  }
  const access = await resolveAccessContext(ctx, { workspaceId, sessionId }, request.signal, { write: true })
  if (access.error !== undefined) return access.error

  let bytes
  try {
    bytes = Buffer.from(await request.arrayBuffer())
  } catch {
    return failure(400, 'bad-request', 'Unable to read the uploaded body.')
  }
  if (bytes.length > MAX_TRANSFER_BYTES) {
    return failure(413, 'upload-too-large', `The upload exceeds the ${MAX_TRANSFER_BYTES} byte limit.`, { limit: MAX_TRANSFER_BYTES })
  }

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  const target = resolved.target
  const denied = await writableFailure(ctx, fs, target, access.policy, request.signal)
  if (denied !== undefined) return denied

  try {
    const root = await realpath(access.rootPath)
    const targetPath = await nodeNewPath(root, filePath)
    if (!isNodeInside(root, targetPath)) throw workspacePathError()
    try {
      const existing = await nodeStat(targetPath)
      if (existing.isDirectory()) {
        return failure(400, 'not-regular-file', 'Cannot upload over a directory.')
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
    await mkdir(dirname(targetPath), { recursive: true })
    await writeFile(targetPath, bytes)
    const after = await statTarget(fs, target, request.signal)
    return json(200, {
      path: filePath,
      bytes: bytes.length,
      version: after.info ? after.info.version : null,
    })
  } catch (error) {
    return nodeFailure(error)
  }
}

async function handleDownload(ctx, request) {
  const url = new URL(request.url)
  const workspaceId = cleanString(url.searchParams.get('workspaceId') ?? '', 512)
  const sessionId = cleanString(url.searchParams.get('sessionId') ?? '', 512)
  const rawPath = url.searchParams.get('path')
  if (rawPath === null || rawPath.length > MAX_PATH_LENGTH || rawPath.includes('\0')) {
    return failure(400, 'bad-request', 'path is required.')
  }
  const filePath = rawPath === '' || rawPath === '.' ? '.' : normalizeNewPath(rawPath)
  if (filePath === null) {
    return failure(400, 'bad-request', 'path must be a valid relative path.')
  }
  const access = await resolveAccessContext(ctx, { workspaceId, sessionId }, request.signal, { write: false })
  if (access.error !== undefined) return access.error

  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return fsFailure(resolved.error)
  if (!fs.contains(resolved.root, resolved.target)) {
    return failure(403, 'outside-workspace', 'The target is outside the Workspace.')
  }
  const target = resolved.target
  const stat = await statTarget(fs, target, request.signal)
  if (stat.error !== undefined) return fsFailure(stat.error)
  const info = stat.info
  if (info === undefined) return failure(404, 'not-found', 'The file no longer exists.')

  let targetReal
  try {
    const rootReal = await realpath(access.rootPath)
    targetReal = await realpath(fs.processPath(target))
    if (!isNodeInside(rootReal, targetReal)) throw workspacePathError()
  } catch (error) {
    return nodeFailure(error)
  }

  if (info.type === 'file') {
    const name = basename(fs.processPath(target)) || basename(targetReal)
    try {
      const stream = createReadStream(targetReal)
      return new Response(Readable.toWeb(stream), {
        status: 200,
        headers: {
          'content-type': 'application/octet-stream',
          ...(info.size === undefined ? {} : { 'content-length': String(info.size) }),
          'content-disposition': attachmentDisposition(name),
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
        },
      })
    } catch (error) {
      return nodeFailure(error)
    }
  }
  if (info.type !== 'directory') {
    return failure(400, 'not-regular-file', 'Only files and folders can be downloaded.')
  }

  const name = basename(targetReal)
  const parent = dirname(targetReal)
  let child
  try {
    let spawned = false
    for (const command of ['python3', 'python']) {
      try {
        await execFileAsync(command, ['-c', 'import zipfile'], { timeout: 5000 })
      } catch {
        continue
      }
      child = spawn(command, ['-c', PYTHON_FOLDER_ZIP_SCRIPT, targetReal], {
        cwd: parent,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      spawned = true
      break
    }
    if (!spawned) {
      try {
        await execFileAsync('zip', ['-v'], { timeout: 5000 })
      } catch {
        return failure(501, 'zip-unavailable', 'ZIP downloads are unavailable on the Host.')
      }
      child = spawn('zip', ['-r', '-q', '-y', '-', name], {
        cwd: parent,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    }
  } catch (error) {
    return nodeFailure(error)
  }
  const abort = () => {
    try {
      child.kill()
    } catch {
      // The process may already have exited.
    }
  }
  request.signal.addEventListener('abort', abort, { once: true })
  child.on('error', () => {})
  child.stderr.on('data', () => {})
  return new Response(Readable.toWeb(child.stdout), {
    status: 200,
    headers: {
      'content-type': 'application/zip',
      'content-disposition': attachmentDisposition(`${name}.zip`),
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function parsePdfRange(header, total) {
  if (typeof header !== 'string' || header.trim() === '') return null
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim())
  if (match === null) return { invalid: true }
  const startText = match[1]
  const endText = match[2]
  if (startText === '' && endText === '') return { invalid: true }
  let start
  let end
  if (startText === '') {
    const suffix = Number(endText)
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { invalid: true }
    start = Math.max(0, total - suffix)
    end = total - 1
  } else {
    start = Number(startText)
    if (!Number.isSafeInteger(start)) return { invalid: true }
    if (endText === '') {
      end = total - 1
    } else {
      end = Number(endText)
      if (!Number.isSafeInteger(end) || end < start) return { invalid: true }
    }
    if (start >= total) return { unsatisfiable: true }
    end = Math.min(end, total - 1)
  }
  if (start < 0 || end < start || total <= 0) return { unsatisfiable: true }
  return { start, end }
}

async function resolvePdfTarget(ctx, request) {
  const url = new URL(request.url)
  const sessionId = cleanString(url.searchParams.get('sessionId') ?? '', 512)
  const workspaceId = cleanString(url.searchParams.get('workspaceId') ?? '', 512)
  const filePath = cleanString(url.searchParams.get('path') ?? '', MAX_PATH_LENGTH)
  if ((sessionId === '' && workspaceId === '') || filePath === '') {
    return { error: failure(400, 'bad-request', 'sessionId or workspaceId, and path, are required.') }
  }
  if (!filePath.toLowerCase().endsWith('.pdf')) {
    return { error: failure(415, 'not-pdf', 'Only PDF files can be read from this route.') }
  }
  const access = await resolveAccessContext(ctx, { sessionId, workspaceId }, request.signal, { write: false })
  if (access.error !== undefined) return { error: access.error }
  const fs = ctx.fs
  const resolved = await resolveRootAndTarget(fs, access.rootPath, filePath, request.signal)
  if (resolved.error !== undefined) return { error: fsFailure(resolved.error) }
  if (!fs.contains(resolved.root, resolved.target)) {
    return { error: failure(403, 'outside-workspace', 'The PDF is outside the Workspace.') }
  }
  const target = resolved.target
  const stat = await statTarget(fs, target, request.signal)
  if (stat.error !== undefined) return { error: fsFailure(stat.error) }
  if (stat.info === undefined) return { error: failure(404, 'not-found', 'The file does not exist.') }
  if (stat.info.type !== 'file') {
    return { error: failure(400, 'not-regular-file', 'Only regular files can be previewed.') }
  }
  if (stat.info.size !== undefined && stat.info.size > MAX_PDF_BYTES) {
    return {
      error: failure(413, 'too-large', `The PDF exceeds the ${MAX_PDF_BYTES} byte preview limit.`, { limit: MAX_PDF_BYTES }),
    }
  }
  const localPath = typeof fs.processPath === 'function' ? fs.processPath(target) : target.displayPath
  if (typeof localPath !== 'string' || localPath === '') {
    return { error: failure(500, 'pdf-preview-unavailable', 'The PDF cannot be read by the host PDF tools.') }
  }
  return { target, localPath }
}

function pdfToolFailure(error) {
  if (error?.code === 'ENOENT' && error?.syscall === 'spawn') {
    return failure(503, 'pdf-preview-unavailable', 'PDF preview tools are unavailable on the Host.')
  }
  if (error?.killed === true) {
    return failure(504, 'pdf-preview-timeout', 'PDF rendering timed out.')
  }
  if (error?.name === 'AbortError' || error?.code === 'ABORT_ERR') {
    return failure(400, 'aborted', 'The request was aborted.')
  }
  const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : ''
  if (/Wrong page range/i.test(stderr)) {
    return failure(400, 'invalid-page', 'The requested PDF page does not exist.')
  }
  return failure(400, 'not-pdf', stderr.split('\n')[0] || 'The file is not a readable PDF document.')
}

async function handlePdf(ctx, request) {
  const resolved = await resolvePdfTarget(ctx, request)
  if (resolved.error !== undefined) return resolved.error
  const target = resolved.target

  let data
  try {
    data = await ctx.fs.readBytes(target, request.signal, MAX_PDF_BYTES)
  } catch (error) {
    return fsFailure(error)
  }
  const header = [0x25, 0x50, 0x44, 0x46, 0x2d]
  if (data.byteLength < header.length || header.some((byte, index) => data[index] !== byte)) {
    return failure(415, 'not-pdf', 'The file is not a PDF document.')
  }
  const headers = {
    'content-type': 'application/pdf',
    'content-disposition': 'inline',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
    'content-length': String(data.byteLength),
  }
  const range = parsePdfRange(request.headers.get('range'), data.byteLength)
  if (range !== null && (range.invalid === true || range.unsatisfiable === true)) {
    return new Response(null, {
      status: 416,
      headers: {
        ...headers,
        'content-range': `bytes */${data.byteLength}`,
        'content-length': '0',
      },
    })
  }
  if (range !== null) {
    const body = data.subarray(range.start, range.end + 1)
    const rangeHeaders = {
      ...headers,
      'content-range': `bytes ${range.start}-${range.end}/${data.byteLength}`,
      'content-length': String(body.byteLength),
    }
    if (request.method === 'HEAD') return new Response(null, { status: 206, headers: rangeHeaders })
    return new Response(body, { status: 206, headers: rangeHeaders })
  }
  if (request.method === 'HEAD') return new Response(null, { status: 200, headers })
  return new Response(data, { status: 200, headers })
}

async function handlePdfMeta(ctx, request) {
  const resolved = await resolvePdfTarget(ctx, request)
  if (resolved.error !== undefined) return resolved.error
  let stdout
  try {
    ({ stdout } = await execFileAsync('pdfinfo', [resolved.localPath], {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      timeout: 10000,
      signal: request.signal,
      env: { ...process.env, LC_ALL: 'C', LANG: 'C' },
    }))
  } catch (error) {
    return pdfToolFailure(error)
  }
  const pagesMatch = /^Pages:\s+(\d+)/m.exec(stdout)
  if (pagesMatch === null) return failure(400, 'not-pdf', 'The file is not a readable PDF document.')
  const pages = Number(pagesMatch[1])
  if (!Number.isSafeInteger(pages) || pages < 1) {
    return failure(400, 'not-pdf', 'The PDF has no readable pages.')
  }
  const encrypted = /^Encrypted:\s+yes/im.test(stdout)
  return json(200, { pages, encrypted })
}

async function handlePdfPage(ctx, request) {
  const url = new URL(request.url)
  const pageText = url.searchParams.get('page') ?? ''
  if (!/^\d+$/.test(pageText)) return failure(400, 'bad-request', 'page must be a positive integer.')
  const page = Number(pageText)
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
    return failure(400, 'bad-request', 'page must be a positive integer.')
  }
  const resolved = await resolvePdfTarget(ctx, request)
  if (resolved.error !== undefined) return resolved.error
  let directory
  try {
    directory = await mkdtemp(join(tmpdir(), 'dsh-files-pdf-'))
    const output = join(directory, 'page')
    await execFileAsync('pdftoppm', [
      '-f', String(page),
      '-l', String(page),
      '-scale-to', '1600',
      '-jpeg',
      '-singlefile',
      resolved.localPath,
      output,
    ], {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      timeout: 20000,
      signal: request.signal,
      env: { ...process.env, LC_ALL: 'C', LANG: 'C' },
    })
    const image = await readFile(join(directory, 'page.jpg'))
    if (image.byteLength === 0) {
      return failure(500, 'pdf-render-failed', 'The PDF page could not be rendered.')
    }
    if (image.byteLength > MAX_PDF_PAGE_BYTES) {
      return failure(413, 'too-large', 'The rendered PDF page is too large.')
    }
    return new Response(image, {
      status: 200,
      headers: {
        'content-type': 'image/jpeg',
        'content-length': String(image.byteLength),
        'cache-control': 'private, max-age=300',
        'x-content-type-options': 'nosniff',
      },
    })
  } catch (error) {
    if (error?.code === 'ENOENT' && error?.syscall !== 'spawn') {
      return failure(500, 'pdf-render-failed', 'The PDF page could not be rendered.')
    }
    return pdfToolFailure(error)
  } finally {
    if (directory !== undefined) {
      try {
        await rm(directory, { recursive: true, force: true })
      } catch {
        // The temporary directory is cleaned up on the next OS pass if removal fails.
      }
    }
  }
}

/**
 * Check whether the editor may write the target under the Session's resolved policy.
 * @param ctx - Host context carrying the sandbox policy.
 * @param fs - filesystem service.
 * @param target - resolved target to check.
 * @param policy - resolved sandbox execution policy.
 * @param signal - cancellation signal.
 * @returns whether the target is writable and, when not, the reason.
 */
async function writableTarget(ctx, fs, target, policy, signal) {
  if (policy.mode === 'danger-full-access') return { writable: true }
  if (policy.mode === 'read-only') return { writable: false, reason: 'read-only' }
  const roots = [policy.workspaceRoot, ...(policy.additionalWritableRoots ?? [])]
  for (const rootPath of roots) {
    try {
      const root = await fs.resolve(rootPath, { signal })
      if (fs.contains(root, target)) return { writable: true }
    } catch {
      // A root that cannot be resolved grants nothing.
    }
  }
  return { writable: false, reason: 'outside-workspace' }
}
