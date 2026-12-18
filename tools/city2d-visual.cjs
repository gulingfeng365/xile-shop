/*
 * Browser visual smoke for the 2D Ginkgo Road reference and the expandable
 * city lab. This intentionally fails with a clear setup error when Chromium
 * is unavailable. Node contracts do not replace this check.
 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const root = path.join(__dirname, '..', 'site');
const proofDir = process.env.CITY2D_PROOF_DIR || '/tmp/xile-city2d-visual';
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
const browserPath = process.env.CHROMIUM_BIN || '/usr/lib/chromium/chromium';

if (!fs.existsSync(browserPath)) {
  console.error(JSON.stringify({ skipped: true, reason: `Chromium executable not found at ${browserPath}` }));
  process.exit(2);
}

function startServer() {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const pathname = url.pathname === '/' ? '/city2d.html' : url.pathname;
    const relative = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    const file = path.resolve(root, `.${relative}`);
    if (!file.startsWith(`${root}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    response.end(fs.readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

(async () => {
  fs.mkdirSync(proofDir, { recursive: true });
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
  try {
    const pageErrors = [];
    const page = await browser.newPage({ viewport: { width: 940, height: 710 }, deviceScaleFactor: 1 });
    page.on('pageerror', error => pageErrors.push(String(error)));

    await page.goto(`${base}/city2d.html`, { waitUntil: 'networkidle' });
    await page.locator('#game').waitFor({ state: 'visible' });
    const reference = await page.locator('#game').evaluate(canvas => ({ width: canvas.width, height: canvas.height, pixels: canvas.toDataURL('image/png').length }));
    assert.ok(reference.width > 0 && reference.height > 0);
    assert.ok(reference.pixels > 1000);
    await page.screenshot({ path: path.join(proofDir, 'city2d-reference.png'), fullPage: true });

    await page.goto(`${base}/city-lab.html`, { waitUntil: 'networkidle' });
    await page.locator('#city').waitFor({ state: 'visible' });
    await page.waitForTimeout(250);
    const expanded = await page.locator('#city').evaluate(canvas => ({ width: canvas.width, height: canvas.height, pixels: canvas.toDataURL('image/png').length, renderer: document.querySelector('#renderer-status')?.textContent || '' }));
    assert.ok(expanded.width > 0 && expanded.height > 0);
    assert.ok(expanded.pixels > 1000);
    assert.match(await page.locator('body').textContent(), /银杏路/);
    assert.deepEqual(pageErrors, []);
    const expandedPath = path.join(proofDir, 'city-lab-expanded.png');
    await page.screenshot({ path: expandedPath, fullPage: true });
    const centerRange = page.locator('#range-filter');
    if (await centerRange.count()) {
      await centerRange.selectOption('center');
      await page.waitForTimeout(250);
    }
    await page.locator('#city').focus();
    await page.keyboard.press('e');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#inspector').isVisible(), true);
    assert.equal(await page.locator('#interact-building').isVisible(), true);
    assert.deepEqual(pageErrors, []);
    const center = await page.locator('#city').evaluate(canvas => ({ width: canvas.width, height: canvas.height, pixels: canvas.toDataURL('image/png').length }));
    assert.ok(center.width > 0 && center.height > 0);
    assert.ok(center.pixels > 1000);
    const centerPath = path.join(proofDir, 'city-lab-center.png');
    await page.screenshot({ path: centerPath, fullPage: true });
    console.log(JSON.stringify({ reference, expanded, center, screenshots: [path.join(proofDir, 'city2d-reference.png'), expandedPath, centerPath] }));
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

