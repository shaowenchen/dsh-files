import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')

test('PDF host routes support range requests and rasterized fallback pages', () => {
  for (const snippet of [
    "path: `${ROUTE_PREFIX}/pdf-meta`",
    "path: `${ROUTE_PREFIX}/pdf-page`",
    'function parsePdfRange(header, total) {',
    "'accept-ranges': 'bytes'",
    'status: 206',
    "'content-range': `bytes ${range.start}-${range.end}/${data.byteLength}`",
    "execFileAsync('pdfinfo', [resolved.localPath]",
    "execFileAsync('pdftoppm', [",
    "'-scale-to', '1600'",
    "'content-type': 'image/jpeg'",
    'handlePdfMeta(ctx, request)',
    'handlePdfPage(ctx, request)',
  ]) {
    assert.ok(host.includes(snippet), `missing PDF host support: ${snippet}`)
  }
})

test('iPad PDF previews use a scrollable raster page viewer', () => {
  for (const snippet of [
    "const PDF_META_ENDPOINT = '/api/dsh-files/pdf-meta'",
    "const PDF_PAGE_ENDPOINT = '/api/dsh-files/pdf-page'",
    'function isIosTouchDevice() {',
    'const preferRaster = useMemo(() => isIosTouchDevice(), [])',
    "className: 'dsh-files-pdf-pages'",
    "className: 'dsh-files-pdf-page'",
    "'data-pdf-pages': rasterPages",
    "className: 'dsh-files-pdf-body'",
    "scrolling: 'yes'",
    '.dsh-files-pdf-body { position: relative; flex: 1;',
    '.dsh-files-pdf-frame { position: absolute; inset: 0;',
    '.dsh-files-pdf-pages { flex: 1; min-height: 0; overflow-y: auto;',
  ]) {
    assert.ok(source.includes(snippet), `missing PDF preview support: ${snippet}`)
  }
})
