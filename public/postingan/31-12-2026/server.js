'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { chromium } = require('playwright');
const JSZip = require('jszip');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const BASE_URL = `http://${HOST}:${PORT}`;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

let browserInstance;
let exportQueue = Promise.resolve();

function queueExport(task) {
  const result = exportQueue.then(task, task);
  exportQueue = result.catch(() => {});
  return result;
}

async function getBrowser() {
  if (browserInstance && browserInstance.isConnected()) return browserInstance;
  browserInstance = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {})
  });
  return browserInstance;
}

function safeSlug(value) {
  return String(value || 'eduvive')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'eduvive';
}

function attachmentHeaders(res, contentType, filename) {
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
}

async function withExportPage(callback) {
  const browser = await getBrowser();
  const page = await browser.newPage({
    viewport: { width: 1080, height: 1350 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce'
  });

  try {
    page.setDefaultTimeout(60000);
    page.on('pageerror', error => console.error('[Playwright page error]', error.message));
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
    const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    const selfContainedHtml = html
      .replace('<link rel="stylesheet" href="styles.css" />', `<style>${css}</style>`)
      .replace('<script defer src="app.js"></script>', '')
      .replace('</body>', `<script>${appJs}</script></body>`);
    await page.setContent(selfContainedHtml, { waitUntil: 'commit', timeout: 20000 });
    await page.waitForFunction(() => typeof window.__EDUVIVE_EXPORT__ === 'function');
    const metadata = await page.evaluate(() => window.__EDUVIVE_EXPORT_META__);
    return await callback(page, metadata);
  } finally {
    await page.close().catch(() => {});
  }
}

async function captureSlide(page, postIndex, slideIndex, metadata) {
  const post = metadata[postIndex];
  if (!post) throw new Error(`Postingan ${postIndex + 1} tidak ditemukan.`);
  if (!post.slides[slideIndex]) throw new Error(`Slide ${slideIndex + 1} tidak ditemukan pada ${post.label}.`);

  await page.evaluate(async ({ postIndex, slideIndex }) => {
    await window.__EDUVIVE_EXPORT__(postIndex, slideIndex);
  }, { postIndex, slideIndex });

  await page.waitForFunction(() => document.body.dataset.exportReady === 'true');
  const locator = page.locator('#playwright-export-slide');
  const box = await locator.boundingBox();
  if (!box || Math.round(box.width) !== 1080 || Math.round(box.height) !== 1350) {
    throw new Error(`Ukuran slide ekspor tidak tepat: ${box ? `${box.width} × ${box.height}` : 'elemen tidak ditemukan'}.`);
  }

  return locator.screenshot({
    type: 'png',
    animations: 'disabled',
    caret: 'hide',
    timeout: 60000
  });
}

async function makePostZip(page, metadata, postIndex) {
  const post = metadata[postIndex];
  if (!post) throw new Error(`Postingan ${postIndex + 1} tidak ditemukan.`);
  const zip = new JSZip();
  const folder = zip.folder(`${safeSlug(post.label)}-${safeSlug(post.title)}`);

  for (let slideIndex = 0; slideIndex < post.slides.length; slideIndex++) {
    const png = await captureSlide(page, postIndex, slideIndex, metadata);
    folder.file(`${safeSlug(post.title)}-${String(slideIndex + 1).padStart(2, '0')}.png`, png);
    console.log(`[export] ${post.label} · ${slideIndex + 1}/${post.slides.length}`);
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

async function exportCurrent(res, url) {
  const postIndex = Number(url.searchParams.get('post'));
  const slideIndex = Number(url.searchParams.get('slide'));
  if (!Number.isInteger(postIndex) || !Number.isInteger(slideIndex) || postIndex < 0 || slideIndex < 0) {
    throw new Error('Parameter post dan slide harus berupa indeks angka mulai dari 0.');
  }

  const png = await queueExport(() => withExportPage(async (page, metadata) => {
    return captureSlide(page, postIndex, slideIndex, metadata);
  }));
  attachmentHeaders(res, 'image/png', `eduvive-post-${postIndex + 1}-slide-${String(slideIndex + 1).padStart(2, '0')}.png`);
  res.end(png);
}

async function exportPost(res, url) {
  const postIndex = Number(url.searchParams.get('post'));
  if (!Number.isInteger(postIndex) || postIndex < 0) throw new Error('Parameter post tidak valid.');
  const zipBuffer = await queueExport(() => withExportPage((page, metadata) => makePostZip(page, metadata, postIndex)));
  attachmentHeaders(res, 'application/zip', `eduvive-post-${postIndex + 1}.zip`);
  res.end(zipBuffer);
}

async function exportDay(res) {
  const zipBuffer = await queueExport(() => withExportPage(async (page, metadata) => {
    const zip = new JSZip();
    for (let postIndex = 0; postIndex < metadata.length; postIndex++) {
      const postZip = await makePostZip(page, metadata, postIndex);
      const post = metadata[postIndex];
      const postFolder = zip.folder(`${safeSlug(post.label)}-${safeSlug(post.title)}`);
      const postContents = await JSZip.loadAsync(postZip);
      const files = Object.keys(postContents.files).filter(name => !postContents.files[name].dir);
      for (const name of files) {
        const file = postContents.files[name];
        const relativeName = name.split('/').slice(1).join('/');
        postFolder.file(relativeName || path.basename(name), await file.async('nodebuffer'));
      }
    }
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }));
  attachmentHeaders(res, 'application/zip', 'eduvive-hari-1-semua-postingan.zip');
  res.end(zipBuffer);
}

function serveStatic(req, res, url) {
  let requestPath;
  try {
    requestPath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400); res.end('Bad request'); return;
  }
  if (requestPath === '/') requestPath = '/index.html';
  const filePath = path.resolve(ROOT, `.${requestPath}`);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, 'index.html')) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE_URL);
  try {
    if (req.method === 'GET' && url.pathname === '/api/export/current') return await exportCurrent(res, url);
    if (req.method === 'GET' && url.pathname === '/api/export/post') return await exportPost(res, url);
    if (req.method === 'GET' && url.pathname === '/api/export/day') return await exportDay(res);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end('Method not allowed'); return; }
    return serveStatic(req, res, url);
  } catch (error) {
    console.error('[export error]', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(error.message || 'Export failed');
    } else res.destroy(error);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Eduvive Creator Studio: ${BASE_URL}`);
  console.log('Ekspor PNG/ZIP menggunakan screenshot Chromium via Playwright.');
});

async function shutdown() {
  server.close();
  if (browserInstance) await browserInstance.close().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
