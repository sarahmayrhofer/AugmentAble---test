// Baut die Chrome-Erweiterung (Manifest V3) aus dem Userscript.
// Das Userscript bleibt die einzige Quelle: Es wird unverändert in content.js eingebettet,
// nur die drei Tampermonkey-Funktionen werden ersetzt:
//   GM_getValue / GM_setValue → chrome.storage.local (vor dem Start einmal geladen, daher synchron)
//   GM_xmlhttpRequest         → Nachricht an den Service Worker, der nur router.huggingface.co aufruft
//
//   npm run build:extension               (v141, Standard)
//   SCRIPT=original npm run build:extension   (v140, zum Vergleich → extension-v140/)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const which = process.env.SCRIPT || 'fixed';
const SRC = which === 'original'
  ? path.join(ROOT, 'userscript', 'original', 'augmentable-v140.user.js')
  : path.join(ROOT, 'userscript', 'augmentable.user.js');
const OUT = path.join(ROOT, process.env.EXT_OUT || (which === 'original' ? 'extension-v140' : 'extension'));

const raw = readFileSync(SRC, 'utf8');
const meta = (k) => (raw.match(new RegExp(`@${k}\\s+(.+)`)) || [])[1]?.trim();
const version = meta('version') || '0';
const grants = [...raw.matchAll(/@grant\s+(\S+)/g)].map((m) => m[1]);
const supported = ['GM_xmlhttpRequest', 'GM_setValue', 'GM_getValue', 'none'];
const unsupported = grants.filter((g) => !supported.includes(g));
if (unsupported.length) throw new Error(`Userscript nutzt ${unsupported.join(', ')} – im Erweiterungs-Shim ergänzen`);
const connect = [...raw.matchAll(/@connect\s+(\S+)/g)].map((m) => m[1]);
if (!connect.length) connect.push('router.huggingface.co');
const sha = createHash('sha256').update(raw).digest('hex');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const manifest = {
  manifest_version: 3,
  name: 'AugmentAble',
  version: version.replace(/[^0-9.]/g, '').split('.').slice(0, 4).join('.') || '0',
  version_name: `${version} (aus ${path.relative(ROOT, SRC).replace(/\\/g, '/')})`,
  description: (meta('description') || 'Barrierefreiheit verbessern').slice(0, 132),
  permissions: ['storage'],
  host_permissions: connect.map((h) => `https://${h}/*`),
  background: { service_worker: 'background.js' },
  content_scripts: [{ matches: ['<all_urls>'], js: ['content.js'], run_at: 'document_idle' }],
  options_page: 'options.html',
  action: { default_title: 'AugmentAble – Einstellungen', default_popup: 'options.html' },
};
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

writeFileSync(path.join(OUT, 'content.js'), `// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
// Quelle: ${path.relative(ROOT, SRC).replace(/\\/g, '/')} (v${version}, sha256 ${sha})
chrome.storage.local.get(null, (store) => {
  store = store || {};
  const GM_getValue = (k, d) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : d);
  const GM_setValue = (k, v) => { store[k] = v; chrome.storage.local.set({ [k]: v }); };
  const GM_xmlhttpRequest = (details) => {
    chrome.runtime.sendMessage(
      { type: 'augmentable-xhr', method: details.method || 'GET', url: details.url, headers: details.headers || {}, data: details.data },
      (res) => {
        if (chrome.runtime.lastError || !res || res.status === 0) { details.onerror && details.onerror(res || {}); return; }
        details.onload && details.onload({ status: res.status, responseText: res.responseText });
      }
    );
  };
  // ─── Userscript (unverändert) ───────────────────────────────────────────────
${raw}
  // ─── Ende Userscript ────────────────────────────────────────────────────────
});
`);

writeFileSync(path.join(OUT, 'background.js'), `// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
// Führt die Anfragen des Content-Scripts aus (wie GM_xmlhttpRequest mit @connect).
// Erlaubt sind nur die Hosts aus @connect, nur über https.
const ALLOWED = ${JSON.stringify(connect)};
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'augmentable-xhr') return;
  let url;
  try { url = new URL(msg.url); } catch { sendResponse({ status: 0, error: 'bad url' }); return; }
  if (url.protocol !== 'https:' || !ALLOWED.includes(url.hostname)) { sendResponse({ status: 0, error: 'host not allowed' }); return; }
  fetch(url.href, { method: msg.method, headers: msg.headers, body: msg.method === 'GET' ? undefined : msg.data })
    .then(async (r) => sendResponse({ status: r.status, responseText: await r.text() }))
    .catch((e) => sendResponse({ status: 0, error: String(e) }));
  return true; // Antwort kommt asynchron
});
`);

writeFileSync(path.join(OUT, 'options.html'), `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>AugmentAble – Einstellungen</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 0; padding: 16px; min-width: 340px; color: #111; background: #fff; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  p.v { margin: 0 0 16px; color: #444; font-size: 13px; }
  label { display: block; font-weight: 600; margin: 12px 0 4px; }
  input[type=password] { width: 100%; box-sizing: border-box; padding: 6px 8px; font: inherit; border: 1px solid #555; border-radius: 4px; }
  .row { display: flex; gap: 8px; align-items: center; margin-top: 12px; }
  .row label { margin: 0; font-weight: 400; }
  button { font: inherit; padding: 6px 14px; margin-top: 16px; border: 0; border-radius: 4px; background: #0b57d0; color: #fff; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 3px solid #0b57d0; outline-offset: 2px; }
  #status { margin-top: 10px; min-height: 1.5em; color: #0a5c2b; }
  small { color: #444; }
</style>
</head>
<body>
<main>
  <h1>♿ AugmentAble</h1>
  <p class="v">Version ${version}</p>
  <div class="row"><input type="checkbox" id="ai"><label for="ai">KI-Bildbeschreibung einschalten</label></div>
  <label for="key">HuggingFace API Key</label>
  <input type="password" id="key" autocomplete="off" spellcheck="false" placeholder="hf_…" aria-describedby="hint">
  <small id="hint">Wird nur lokal in Chrome gespeichert. Bei eingeschalteter KI werden Bilder der besuchten Seite zur Beschreibung an HuggingFace übertragen.</small>
  <div><button id="save" type="button">Speichern</button></div>
  <p id="status" role="status"></p>
  <small>Änderungen gelten ab dem nächsten Neuladen der Seite.</small>
</main>
<script src="options.js"></script>
</body>
</html>
`);

writeFileSync(path.join(OUT, 'options.js'), `// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
const $ = (id) => document.getElementById(id);
chrome.storage.local.get(['hf_api_key', 'ai_enabled'], (s) => {
  $('key').value = s.hf_api_key || '';
  $('ai').checked = !!s.ai_enabled;
});
$('save').addEventListener('click', () => {
  const key = $('key').value.trim();
  const ai = $('ai').checked;
  if (ai && !key) { $('status').textContent = 'Für die KI wird ein API Key benötigt.'; $('key').focus(); return; }
  chrome.storage.local.set({ hf_api_key: key, ai_enabled: ai }, () => {
    $('status').textContent = 'Gespeichert. Bitte die Seite neu laden.';
  });
});
`);

console.log(`✓ Erweiterung v${version} → ${path.relative(ROOT, OUT).replace(/\\/g, '/')}/ (Quelle ${path.relative(ROOT, SRC).replace(/\\/g, '/')}, ${grants.join(', ')}; Hosts ${connect.join(', ')})`);
