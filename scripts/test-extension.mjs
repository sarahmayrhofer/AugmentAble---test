// Test der Chrome-Erweiterung: lädt extension/ (aus dem Userscript gebaut) als echte Erweiterung in
// Chromium und lässt alle Testfälle aus tests/cases.mjs dagegen laufen. Zusätzlich:
//   E1  Einstellungsseite speichert Key und KI-Schalter
//   E2  Service Worker ruft nur router.huggingface.co auf (andere Hosts werden abgelehnt)
//   E3  KI-Pfad Ende-zu-Ende mit Mock-Antwort (Content-Script → Service Worker → HuggingFace-URL)
//   E4  Echter HuggingFace-Aufruf, nur wenn HF_API_KEY gesetzt ist:
//       200 → Alt-Text kommt an; 401/402/403 → Panel meldet „KI pausiert“, keine weiteren Anfragen
//   E6  Ende-zu-Ende über den echten Proxy, nur wenn AA_E2E_CODE gesetzt ist (eigener Test-Zugangscode):
//       Content-Script → Service Worker → Proxy (Cloudflare) → Modell → Alt-Text, mit einem je Lauf neuen Bild
//       (Cache miss); dasselbe Bild erneut → Cache hit; falscher Code → 401
//
//   npm run test:extension                    (SCRIPT=original für v140)
//   HF_API_KEY=hf_… npm run test:extension    (mit echtem KI-Aufruf)
//   AA_E2E_CODE=AA-… npm run test:extension   (mit echtem Proxy)
import { appendFileSync, mkdirSync, writeFileSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { CASES } from '../tests/cases.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const AXE_SRC = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'best-practice']; // wie harness/core.mjs
const which = process.env.SCRIPT || 'fixed';
const EXT = path.join(ROOT, 'results', 'extension-test', which);
const TEST_PROXY = 'https://proxy.augmentable.test'; // Test-Adresse; Anfragen dorthin beantwortet der Mock
// Für E6 leitet der Service Worker Anfragen an TEST_PROXY an den echten Proxy weiter
const REAL_PROXY = process.env.PROXY_URL_E2E || JSON.parse(readFileSync(path.join(ROOT, 'proxy', 'config.json'), 'utf8')).url;
execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-extension.mjs')], { env: { ...process.env, SCRIPT: which, EXT_OUT: path.relative(ROOT, EXT), PROXY_URL: TEST_PROXY, EXTRA_HOSTS: process.env.AA_E2E_CODE ? new URL(REAL_PROXY).hostname : '' }, stdio: 'inherit' });

function png(w, h, seed = 120, mark = '') {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (x * 255 / w) | 0; raw[o + 1] = (y * 255 / h) | 0; raw[o + 2] = seed; }
  // Kennung als Blockmuster in die oberen 20 Zeilen (überlebt das Verkleinern im Skript)
  [...String(mark)].forEach((ch, i) => { const v = (+ch || 0) * 25; for (let y = 0; y < 20; y++) for (let x = i * 20; x < i * 20 + 20 && x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = raw[o + 1] = raw[o + 2] = v; } });
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const FOTO = png(300, 200);

const HELPERS = () => {
  window.__name = (el) => { const ax = window.axe; ax.setup(document); try { return el.closest('[aria-hidden="true"]') ? '' : ax.commons.text.accessibleTextVirtual(ax.utils.getNodeFromTree(el)).trim(); } finally { ax.teardown(); } };
  window.__ratio = (el) => {
    const ax = window.axe; ax.setup(document);
    try { const bg = ax.commons.color.getBackgroundColor(el, []); const fg = ax.commons.color.getForegroundColor(el, false, bg); return bg && fg ? ax.commons.color.getContrast(bg, fg) : NaN; }
    finally { ax.teardown(); }
  };
};

// ─── Browser mit geladener Erweiterung ──────────────────────────────────────
const profile = mkdtempSync(path.join(os.tmpdir(), 'augmentable-ext-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium', // neuer Headless-Modus, der Erweiterungen lädt
  headless: process.env.HEADED ? false : true,
  viewport: { width: 1280, height: 900 }, locale: 'en-US',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 15000 });
const extId = sw.url().split('/')[2];
// Der Service Worker einer MV3-Erweiterung kann beim ersten Zugriff noch nicht fertig sein
// (chrome.storage fehlt) oder zwischendurch neu starten. swEval wartet darauf und holt bei Bedarf
// den aktuellen Worker (bisher gelegentlich: "Cannot read properties of undefined (reading 'local')").
async function swEval(fn, arg) {
  let last;
  for (let i = 0; i < 40; i++) {
    try {
      if (await sw.evaluate(() => !!(globalThis.chrome && chrome.storage && chrome.storage.local))) return await sw.evaluate(fn, arg);
    } catch (e) { last = e; }
    const cur = context.serviceWorkers().find((w) => w.url().startsWith(`chrome-extension://${extId}/`));
    if (cur) sw = cur;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Service Worker der Erweiterung nicht bereit: ' + (last ? last.message : 'chrome.storage fehlt'));
}
console.log(`Erweiterung geladen: ${extId}`);
const setStore = (obj) => swEval(async (o) => { await chrome.storage.local.clear(); await chrome.storage.local.set(o); }, obj);

// Anfragen an HuggingFace mitschneiden; im Mock-Modus beantworten. Playwright fängt Anfragen
// aus dem Service Worker einer Erweiterung nicht ab, daher wird fetch im Service Worker umgehängt
// (der Listener in background.js ruft das globale fetch bei jeder Anfrage neu auf).
let hfMode = 'mock';
let hfLog = [];
const armSw = (mode) => swEval(([mode, realProxy, testProxy]) => {
  if (!self.__hf) {
    const orig = self.fetch.bind(self);
    self.__hf = { mode, log: [] };
    self.fetch = async (url, opts = {}) => {
      const u = String(url);
      if (!u.startsWith('https://router.huggingface.co/') && !u.startsWith('https://proxy.augmentable.test/')) return orig(url, opts);
      let prompt = null, model = null;
      try { const b = JSON.parse(opts.body); model = b.model; prompt = b.messages[0].content.filter((c) => c.type === 'text').map((c) => c.text).join(' '); } catch {}
      const entry = { url: String(url), auth: (opts.headers || {}).Authorization || '', model, prompt };
      self.__hf.log.push(entry);
      if (self.__hf.mode === 'mock') {
        entry.status = 200;
        const P = prompt || '';
        // Symbol-Anfragen (v141.8) wie im Harness: "Search", /mockunknown → UNKNOWN, /mocklong → Erklärung
        const content = P.includes('short accessible name') ? (P.includes('mockunknown') ? 'UNKNOWN' : P.includes('mocklong') ? 'This icon shows a magnifying glass, which usually means that the button opens the search.' : 'Search') : P.includes('MOCK_OPTIONS') ? 'Here are a few alt text options for the image, keeping in mind the context:\n\n**Option 1 (Concise):** Red trail running shoe, side view.\n\n**Option 2 (Detailed):** A bright red trail running shoe with a grippy black sole, shown from the side.' : 'MOCK description of the image';
        return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      // Modus 'proxy': Test-Adresse → echter Proxy (E6)
      const target = self.__hf.mode === 'proxy' && u.startsWith(testProxy) ? realProxy + u.slice(testProxy.length) : url;
      entry.target = String(target);
      let r;
      try { r = await orig(target, opts); } catch (e) { entry.error = String(e && e.message || e); throw e; }
      entry.status = r.status;
      entry.cache = r.headers.get('X-AugmentAble-Cache');
      entry.body = (await r.clone().text()).slice(0, 300);
      return r;
    };
  }
  self.__hf.mode = mode;
  self.__hf.log = [];
}, [mode, REAL_PROXY, TEST_PROXY]);
const readSwLog = async () => (hfLog = await swEval(() => (self.__hf ? self.__hf.log : [])));
// Testseiten unter https://testfall.test/ ausliefern
let currentHtml = '';
await context.route('https://testfall.test/**', (route) => {
  const url = route.request().url();
  // E6: je Lauf ein eigenes Bild (Seed aus der Lauf-Kennung), damit der Proxy-Cache es nicht kennt
  const e6 = url.match(/\/e6-proxy-(\d+)-/);
  if (/testicons\.ttf$/.test(url)) return route.fulfill({ path: path.join(ROOT, 'node_modules/playwright-core/lib/vite/recorder/assets/codicon-DCmgc-ay.ttf'), contentType: 'font/ttf' });
  if (/\.(png)$/.test(url)) return route.fulfill({ body: e6 ? png(300, 200, +e6[1] % 251, e6[1].slice(-13)) : FOTO, contentType: 'image/png' });
  if (route.request().isNavigationRequest()) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: currentHtml });
  return route.abort();
});

async function openCase(id, html, { ai = false, key = 'TEST_KEY', store = null } = {}) {
  // store: gespeicherte Werte des Testfalls (z. B. Key vorhanden, KI aus), im Modus „eigener Key“
  await setStore(store ? { mode: 'own', ...store } : ai ? { ai_enabled: true, mode: 'own', hf_api_key: key } : {});
  currentHtml = html;
  await armSw(hfMode);
  const page = await context.newPage();
  const errors = [];
  let prompts = 0;
  page.on('dialog', (d) => { prompts++; d.dismiss(); });
  page.on('console', (m) => { if (m.type() === 'error' && /content\.js/.test(m.location().url || '')) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`https://testfall.test/${id}/`, { waitUntil: 'load' });
  const panel = await page.waitForSelector('#a11y-panel', { state: 'attached', timeout: 10000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(2500); // Observer-Debounce wie in der Harness
  if (ai) {
    // Das Skript greift alle 6 s ein Bild auf (in der Erweiterung unverändert)
    const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      const st = await page.evaluate(() => ({ trying: document.querySelectorAll('img[data-ai-done="trying"]').length, open: [...document.querySelectorAll('main img')].filter((i) => !i.getAttribute('data-ai-done') && !i.hasAttribute('alt')).length }));
      if (Date.now() - t0 > 7500 && !st.trying && !st.open) break;
      await page.waitForTimeout(500);
    }
  }
  await readSwLog();
  await page.evaluate(AXE_SRC);
  await page.evaluate(HELPERS);
  await page.evaluate(({ prompts, log, err }) => {
    window.__augLog = { prompts, gmXhr: log.map((l) => ({ url: l.url, prompt: l.prompt, status: l.status })) };
    window.__injectError = err;
  }, { prompts, log: hfLog, err: errors[0] || null });
  return { page, panel, errors, prompts };
}

const results = [];
const record = (id, titel, res) => { results.push({ id, titel, ...res }); console.log(`${res.pass ? '✓' : '✗'} ${id.padEnd(36)} ${res.detail}`); };

// ─── Testfälle aus tests/cases.mjs ─────────────────────────────────────────
for (const c of CASES.filter((c) => !process.env.CASE || c.id.startsWith(process.env.CASE))) {
  const { page, panel } = await openCase(c.id, c.html, { ai: !!c.ai, store: c.store });
  if (c.prepare) await page.evaluate(c.prepare);
  if (c.axePanel) {
    await page.evaluate(async (tags) => {
      const r = await window.axe.run({ include: [['#a11y-panel']] }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
      window.__panelViolations = r.violations.map((v) => `${v.id} (${v.nodes.length})`);
    }, AXE_TAGS);
  }
  let res;
  try { res = await page.evaluate(c.check); } catch (e) { res = { pass: false, detail: 'Prüfung fehlgeschlagen: ' + String(e.message).split('\n')[0] }; }
  if (!panel) res = { pass: false, detail: 'Content-Script nicht gelaufen (kein Panel) · ' + res.detail };
  record(c.id, c.titel, res);
  await page.close();
}

// ─── E1 Einstellungsseite ──────────────────────────────────────────────────
{
  await setStore({});
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extId}/options.html`);
  await p.check('#ai');
  await p.check('#mode-own');
  await p.fill('#key', 'hf_TESTKEY');
  await p.click('#save');
  await p.waitForFunction(() => document.getElementById('status').textContent.includes('Gespeichert'));
  const s = await swEval(() => chrome.storage.local.get(null));
  record('e1-einstellungen', 'Einstellungsseite speichert Key und KI-Schalter', { pass: s.hf_api_key === 'hf_TESTKEY' && s.ai_enabled === true && s.mode === 'own', detail: `gespeichert: ai_enabled=${s.ai_enabled}, Key ${s.hf_api_key ? 'vorhanden' : 'fehlt'}` });
  // ─── E2 nur erlaubte Hosts ───────────────────────────────────────────────
  const r = await p.evaluate(() => new Promise((ok) => chrome.runtime.sendMessage({ type: 'augmentable-xhr', method: 'GET', url: 'https://example.com/' }, ok)));
  record('e2-nur-huggingface', 'Service Worker lehnt fremde Hosts ab', { pass: r && r.status === 0 && /not allowed/.test(r.error), detail: `example.com → ${JSON.stringify(r)}` });
  await p.close();
}

// ─── E3 KI Ende-zu-Ende (Mock) ─────────────────────────────────────────────
const KI_HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>KI</title></head><body><main><h1>KI</h1><figure><img id="t" src="foto.png" width="300" height="200"><figcaption>Gradient test image</figcaption></figure></main></body></html>';
{
  const { page } = await openCase('e3-ki-mock', KI_HTML, { ai: true, key: 'hf_MOCKKEY' });
  const alt = await page.evaluate(() => document.getElementById('t').getAttribute('alt'));
  const call = hfLog[0] || {};
  record('e3-ki-mock', 'KI-Pfad über Service Worker (Mock)', {
    pass: alt === 'MOCK description of the image' && call.auth === 'Bearer hf_MOCKKEY' && /\/v1\/chat\/completions$/.test(call.url || ''),
    detail: `Anfragen: ${hfLog.length}, Modell ${call.model}, Authorization ${call.auth ? 'gesetzt' : 'fehlt'}, alt=${JSON.stringify(alt)}`,
  });
  await page.close();
}

// ─── E5 Zugangscode-Modus: Einstellungen + Anfrage geht an den Proxy ───────
{
  await setStore({});
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extId}/options.html`);
  const defaultCode = await p.isChecked('#mode-code');
  await p.check('#ai');
  await p.fill('#code', 'aa-test-code-0001');
  await p.click('#save');
  await p.waitForFunction(() => document.getElementById('status').textContent.includes('Gespeichert'));
  const s = await swEval(() => chrome.storage.local.get(null));
  await p.close();
  record('e5a-zugangscode-einstellungen', 'Einstellungsseite: Zugangscode ist Standard und wird gespeichert', { pass: defaultCode && s.mode === 'code' && s.access_code === 'AA-TEST-CODE-0001' && s.ai_enabled === true, detail: `Standard Zugangscode: ${defaultCode}, gespeichert mode=${s.mode}, Code ${s.access_code}` });

  await armSw('mock');
  currentHtml = KI_HTML;
  const page = await context.newPage();
  await page.goto('https://testfall.test/e5-proxy/', { waitUntil: 'load' });
  const t0 = Date.now();
  while (Date.now() - t0 < 20000 && !(await page.evaluate(() => document.getElementById('t').getAttribute('data-ai-done') === 'done'))) await page.waitForTimeout(500);
  await readSwLog();
  const alt = await page.evaluate(() => document.getElementById('t').getAttribute('alt'));
  const call = hfLog[0] || {};
  record('e5b-zugangscode-anfrage', 'Zugangscode-Modus: Anfrage geht an den Proxy, nicht an HuggingFace', {
    pass: call.url === TEST_PROXY + '/v1/chat/completions' && call.auth === 'Bearer AA-TEST-CODE-0001' && alt === 'MOCK description of the image' && hfLog.every((l) => !l.url.includes('huggingface')),
    detail: `→ ${call.url}, Authorization ${call.auth}, alt=${JSON.stringify(alt)}`,
  });
  await page.close();
}

// ─── E4 echter HuggingFace-Aufruf ──────────────────────────────────────────
let real = null;
if (process.env.HF_API_KEY) {
  hfMode = 'real';
  const { page } = await openCase('e4-ki-echt', KI_HTML, { ai: true, key: process.env.HF_API_KEY });
  const st = await page.evaluate(() => ({ alt: document.getElementById('t').getAttribute('alt'), model: document.getElementById('t').getAttribute('data-ai-model'), panel: (document.getElementById('a11y-panel') || {}).textContent || '' }));
  const statuses = hfLog.map((l) => `${l.model}: ${l.status}`);
  const last = hfLog[hfLog.length - 1] || {};
  const account = [401, 402, 403].includes(last.status);
  real = { calls: hfLog.map((l) => ({ model: l.model, status: l.status, body: l.status === 200 ? undefined : l.body })), alt: st.alt, model: st.model };
  let res;
  if (st.alt && st.model) res = { pass: true, detail: `✅ KI antwortet (${st.model}): "${st.alt}"` };
  else if (account) res = { pass: /KI pausiert/.test(st.panel) && hfLog.length === 1, detail: `Verkabelung ok, aber HuggingFace meldet HTTP ${last.status}${last.status === 402 ? ' (kein Guthaben)' : ''}; Panel zeigt „KI pausiert“: ${/KI pausiert/.test(st.panel)}; Anfragen: ${hfLog.length}` };
  else res = { pass: false, detail: `keine Beschreibung; Antworten: ${statuses.join(', ') || 'keine'} ${last.body ? '· ' + last.body.slice(0, 160) : ''}` };
  record('e4-ki-echt', 'Echter HuggingFace-Aufruf aus der Erweiterung', res);
  await page.close();
} else {
  console.log('– e4-ki-echt übersprungen (HF_API_KEY nicht gesetzt)');
}

// ─── E6 Ende-zu-Ende über den echten Proxy ─────────────────────────────────
let e2e = null;
if (process.env.AA_E2E_CODE) {
  const RUN = Date.now();
  const runE6 = async (code, step) => {
    await setStore({ ai_enabled: true, mode: 'code', access_code: code });
    await armSw('proxy');
    currentHtml = KI_HTML;
    const page = await context.newPage();
    await page.goto(`https://testfall.test/e6-proxy-${RUN}-${step}/`, { waitUntil: 'load' });
    const t0 = Date.now();
    // warten, bis die erste Proxy-Antwort da ist (Status oder Fehler) und das Bild fertig ist bzw. die KI pausiert
    while (Date.now() - t0 < 60000) {
      await readSwLog();
      const answered = hfLog.length && hfLog.every((l) => l.status || l.error);
      const done = await page.evaluate(() => !!document.getElementById('t').getAttribute('data-ai-done') || /pausiert/i.test((document.getElementById('a11y-panel') || {}).textContent || ''));
      if (answered && (done || hfLog.some((l) => l.status && l.status !== 200))) break;
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(500);
    await readSwLog();
    const st = await page.evaluate(() => ({ alt: document.getElementById('t').getAttribute('alt'), model: document.getElementById('t').getAttribute('data-ai-model'), panel: (document.getElementById('a11y-panel') || {}).textContent || '' }));
    await page.close();
    return { ...st, calls: hfLog.map((l) => ({ target: l.target, status: l.status, cache: l.cache, error: l.error, body: l.status === 200 ? undefined : l.body })) };
  };
  const code = process.env.AA_E2E_CODE.trim().toUpperCase();
  const fail = (r) => `kein Alt-Text; Antworten: ${r.calls.map((c) => (c.status || c.error) + (c.body ? ' ' + c.body.slice(0, 120) : '')).join(', ') || 'keine'}`;
  // 1. neues Bild → Proxy muss das Modell wirklich fragen (Cache miss)
  const ok = await runE6(code, 'a');
  const first = ok.calls[0] || {};
  const hosts = ok.calls.every((c) => (c.target || '').startsWith(REAL_PROXY));
  record('e6a-proxy-echt', 'Ende-zu-Ende: Erweiterung → echter Proxy → Modell → Alt-Text (neues Bild, nicht aus dem Cache)', {
    pass: !!ok.alt && first.status === 200 && first.cache === 'miss' && hosts,
    detail: ok.alt ? `${ok.model || '?'}: "${ok.alt}" (HTTP ${first.status}, Cache ${first.cache}, ${ok.calls.length} Anfrage(n))` : fail(ok),
  });
  // 2. dasselbe Bild noch einmal → Cache-Treffer, gleicher Text
  const again = await runE6(code, 'a');
  const a0 = again.calls[0] || {};
  record('e6c-proxy-cache', 'Gleiches Bild erneut: Antwort aus dem Proxy-Cache, gleicher Alt-Text', {
    pass: a0.status === 200 && a0.cache === 'hit' && !!again.alt && again.alt === ok.alt,
    detail: again.alt ? `Cache ${a0.cache}, gleicher Text: ${again.alt === ok.alt}` : fail(again),
  });
  const bad = await runE6('AA-FALSCH-0000-0000', 'b');
  record('e6b-proxy-falscher-code', 'Echter Proxy lehnt falschen Zugangscode ab (401), Bild bleibt ohne erfundenen Alt-Text', {
    pass: bad.calls.length >= 1 && bad.calls[0].status === 401 && !bad.alt,
    detail: `HTTP ${(bad.calls[0] || {}).status}, Anfragen ${bad.calls.length}, alt=${JSON.stringify(bad.alt)}`,
  });
  e2e = { proxy: REAL_PROXY, ok: { alt: ok.alt, model: ok.model, calls: ok.calls }, again: { alt: again.alt, calls: again.calls }, bad: { calls: bad.calls } };
} else {
  console.log('– e6-proxy übersprungen (AA_E2E_CODE nicht gesetzt)');
}

await context.close();
rmSync(profile, { recursive: true, force: true });

// ─── Bericht ───────────────────────────────────────────────────────────────
const n = results.filter((r) => r.pass).length;
const md = [
  `# Chrome-Erweiterung (${which === 'original' ? 'v140' : 'v141'})`,
  '',
  `Die aus dem Userscript gebaute Erweiterung wurde als echte Erweiterung in Chromium geladen. Bestanden: **${n}/${results.length}**.`,
  real ? '' : '\n_Echter KI-Aufruf übersprungen (HF_API_KEY nicht gesetzt)._',
  e2e ? '' : '\n_Ende-zu-Ende über den echten Proxy übersprungen (AA_E2E_CODE nicht gesetzt)._',
  '',
  '| Test | Beschreibung | Ergebnis | Detail |',
  '| --- | --- | :---: | --- |',
  ...results.map((r) => `| ${r.id} | ${r.titel} | ${r.pass ? '✅' : '❌'} | ${String(r.detail).replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`),
  '',
].join('\n');
const out = path.join(ROOT, 'results');
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, `extension-${which}.md`), md);
writeFileSync(path.join(out, `extension-${which}.json`), JSON.stringify({ results, real, e2e }, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
console.log(`\nErweiterung: ${n}/${results.length} bestanden → results/extension-${which}.md`);
if (n < results.length) process.exitCode = 1;
