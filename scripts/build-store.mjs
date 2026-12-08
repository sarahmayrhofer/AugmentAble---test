// Erzeugt alles für den Chrome Web Store:
//   store/icons/icon-{16,32,48,128}.png   Erweiterungs-Icons (aus store/icon.svg)
//   store/out/store-icon-128.png          Store-Icon (96 px Motiv + 16 px Rand)
//   store/out/screenshot-*.png            Screenshots 1280×800
//   store/out/promo-440x280.png           kleine Werbekachel
//   store/out/augmentable-<version>.zip   Paket zum Hochladen
//
//   npm run build:store
//   STORE_BROWSER=chromium npm run build:store   (z. B. in CI; Standard: installiertes Chrome)
//
// Die Screenshots zeigen die echte Erweiterung (content.js / options.html) auf store/demo/.
// Die KI-Antworten sind feste, vorher echt vom Proxy erzeugte Beschreibungen (DEMO_ANSWERS).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { deflateRawSync, crc32 } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE = path.join(ROOT, 'store');
const OUT = path.join(STORE, 'out');
const EXT = path.join(ROOT, 'extension');
const ICON_SVG = readFileSync(path.join(STORE, 'icon.svg'), 'utf8');

// Echte Antworten des Proxys (Qwen3-VL, 2026-12-02) für store/demo/foto1.jpg und foto2.jpg
const DEMO_ANSWERS = [
  'Ein schwarzer Welpe blickt neugierig nach oben auf einer Holzoberfläche.',
  'Reife Erdbeeren in einem Korb, frisch und rot, ideal für den eigenen Garten.',
];

const channel = process.env.STORE_BROWSER || 'chrome';
const browser = await chromium.launch(channel === 'chromium' ? {} : { channel });

async function renderHtml(html, width, height, file, { transparent = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: file, omitBackground: transparent });
  await page.close();
}

// 1. Icons
mkdirSync(path.join(STORE, 'icons'), { recursive: true });
mkdirSync(OUT, { recursive: true });
const iconHtml = (size, pad = 0) => `<html><body style="margin:0;background:transparent">
  <div style="width:${size}px;height:${size}px;padding:${pad}px;box-sizing:border-box">${ICON_SVG.replace(/width="128" height="128"/, 'width="100%" height="100%"')}</div></body></html>`;
for (const s of [16, 32, 48, 128]) await renderHtml(iconHtml(s), s, s, path.join(STORE, 'icons', `icon-${s}.png`), { transparent: true });
await renderHtml(iconHtml(128, 16), 128, 128, path.join(OUT, 'store-icon-128.png'), { transparent: true });
console.log('✓ Icons');

// 2. Erweiterung neu bauen (mit Icons)
execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-extension.mjs')], { stdio: 'inherit' });
const manifest = JSON.parse(readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));

// 3. Screenshots mit der echten Erweiterung
const chromeStub = (store) => `
  (() => {
    const store = ${JSON.stringify(store)};
    const answers = ${JSON.stringify(DEMO_ANSWERS)};
    let n = 0;
    const stub = {
      storage: { local: { get: (k, cb) => cb({ ...store }), set: (o, cb) => { Object.assign(store, o); cb && cb(); } } },
      runtime: { lastError: undefined, sendMessage: (msg, cb) => setTimeout(() => cb({ status: 200,
        responseText: JSON.stringify({ choices: [{ message: { content: answers[n++ % answers.length] } }] }) }), 400) },
    };
    Object.defineProperty(window, 'chrome', { value: stub, configurable: true });
  })();`;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css' };
async function servePage(store, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await ctx.addInitScript(chromeStub(store));
  await ctx.route('https://demo.augmentable.test/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^\//, '') || 'index.html';
    r.fulfill({ body: readFileSync(path.join(STORE, 'demo', p)), contentType: mime[path.extname(p)] });
  });
  await ctx.route('https://ext.augmentable.test/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^\//, '');
    r.fulfill({ body: readFileSync(path.join(EXT, p)), contentType: mime[path.extname(p)] });
  });
  return ctx;
}

{ // Screenshot 1: Demo-Seite mit Panel, Hervorhebungen und KI-Beschreibungen
  const ctx = await servePage({ ai_enabled: true, mode: 'code', access_code: 'AA-DEMO-DEMO-DEMO' }, { width: 1280, height: 800 });
  const page = await ctx.newPage();
  await page.goto('https://demo.augmentable.test/', { waitUntil: 'load' });
  await page.addScriptTag({ content: readFileSync(path.join(EXT, 'content.js'), 'utf8') });
  await page.waitForFunction(() => document.querySelectorAll('img[data-ai-done="done"]').length >= 2, null, { timeout: 30000 });
  await page.click('#a11y-toggle-btn');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'screenshot-1-seite.png') });
  await ctx.close();
}
{ // Screenshot 2: Einstellungen (Popup) mit Erklärung
  const ctx = await servePage({ ai_enabled: true, mode: 'code', access_code: 'AA-DEMO-DEMO-DEMO' }, { width: 1280, height: 800 });
  const page = await ctx.newPage();
  await page.route('https://demo.augmentable.test/frame', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="de"><body style="margin:0;height:800px;display:flex;align-items:center;justify-content:center;gap:64px;background:#0b3d2e;font-family:system-ui,sans-serif;color:#f8fafc">
    <div style="max-width:460px">
      <div style="font-size:44px;font-weight:700;line-height:1.15;margin-bottom:20px">KI-Bildbeschreibung<br>mit einem Zugangscode</div>
      <div style="font-size:22px;line-height:1.5;color:#e7f9c4">Kein eigenes KI-Konto nötig. Die KI ist ausgeschaltet, bis Sie sie aktivieren – alle anderen Verbesserungen laufen nur lokal im Browser.</div>
    </div>
    <iframe src="https://ext.augmentable.test/options.html" title="Einstellungen" style="width:420px;height:480px;border:0;border-radius:12px;background:#fff;box-shadow:0 0 0 3px #c6f36b,0 20px 50px rgba(0,0,0,.5)"></iframe>
  </body></html>` }));
  await page.goto('https://demo.augmentable.test/frame', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'screenshot-2-einstellungen.png') });
  await ctx.close();
}
console.log('✓ Screenshots');

// 4. Werbekachel 440×280
await renderHtml(`<html lang="de"><body style="margin:0;width:440px;height:280px;background:#0b3d2e;display:flex;align-items:center;gap:22px;padding:0 30px;box-sizing:border-box;font-family:system-ui,sans-serif;color:#f8fafc">
  <div style="width:110px;height:110px;flex:none">${ICON_SVG.replace(/width="128" height="128"/, 'width="110" height="110"').replace('#0b3d2e', '#14201b')}</div>
  <div><div style="font-size:34px;font-weight:700;color:#c6f36b">AugmentAble</div>
  <div style="font-size:17px;line-height:1.4;margin-top:8px">Webseiten zugänglicher machen – mit KI-Bildbeschreibung</div></div>
</body></html>`, 440, 280, path.join(OUT, 'promo-440x280.png'));
console.log('✓ Werbekachel');
await browser.close();

// 5. ZIP (ohne externe Werkzeuge)
function zip(dir, file) {
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d).sort()) { const p = path.join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
  walk(dir);
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(path.relative(dir, f).replace(/\\/g, '/'));
    const data = readFileSync(f), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(0x00210000, 10); // fester Zeitstempel (1980-01-01) → reproduzierbar
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
    parts.push(local, name, comp);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(0x00210000, 12); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  writeFileSync(file, Buffer.concat([...parts, cd, end]));
  return files.length;
}
for (const f of readdirSync(OUT)) if (f.endsWith('.zip')) rmSync(path.join(OUT, f));
const zipFile = path.join(OUT, `augmentable-${manifest.version}.zip`);
const count = zip(EXT, zipFile);
console.log(`✓ ${path.relative(ROOT, zipFile)} (${count} Dateien, ${(statSync(zipFile).size / 1024).toFixed(0)} KB)`);
