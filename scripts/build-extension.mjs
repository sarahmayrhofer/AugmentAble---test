// Baut die Chrome-Erweiterung (Manifest V3) aus dem Userscript.
// Das Userscript bleibt die einzige Quelle: Es wird unverändert in content.js eingebettet,
// nur die drei Tampermonkey-Funktionen werden ersetzt:
//   GM_getValue / GM_setValue → chrome.storage.local (vor dem Start einmal geladen, daher synchron)
//   GM_xmlhttpRequest         → Nachricht an den Service Worker, der nur erlaubte Hosts aufruft
//
// Zugang zur KI (Einstellungsseite der Erweiterung):
//   Zugangscode  – Anfragen gehen an den AugmentAble-Proxy (proxy/, URL in proxy/config.json);
//                  der Code ersetzt den API-Key, die Kosten trägt der Dienst
//   Eigener Key  – wie im Userscript direkt an router.huggingface.co
//
//   npm run build:extension                    (v141, Standard)
//   SCRIPT=original npm run build:extension    (v140, zum Vergleich → extension-v140/)
//   PROXY_URL=https://… npm run build:extension (Proxy-Adresse überschreiben)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const which = process.env.SCRIPT || 'fixed';
const SRC = which === 'original'
  ? path.join(ROOT, 'userscript', 'original', 'augmentable-v140.user.js')
  : path.join(ROOT, 'userscript', 'augmentable.user.js');
const OUT = path.join(ROOT, process.env.EXT_OUT || (which === 'original' ? 'extension-v140' : 'extension'));
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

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

// Proxy-Adresse (leer = nur „eigener Key“)
const cfgFile = path.join(ROOT, 'proxy', 'config.json');
const cfg = existsSync(cfgFile) ? JSON.parse(readFileSync(cfgFile, 'utf8')) : {};
const PROXY = String(process.env.PROXY_URL ?? cfg.url ?? '').replace(/\/+$/, '');
if (PROXY && !/^https:\/\/[^/]+$/.test(PROXY)) throw new Error(`Proxy-URL muss https://host ohne Pfad sein: ${PROXY}`);
// EXTRA_HOSTS nur für Tests (z. B. echter Proxy im Ende-zu-Ende-Test e6)
const extra = String(process.env.EXTRA_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean);
const hosts = [...connect, ...(PROXY ? [new URL(PROXY).hostname] : []), ...extra];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// Icons (erzeugt von scripts/build-store.mjs aus store/icon.svg)
const ICON_SIZES = [16, 32, 48, 128];
const iconDir = path.join(ROOT, 'store', 'icons');
const icons = {};
if (ICON_SIZES.every((s) => existsSync(path.join(iconDir, `icon-${s}.png`)))) {
  mkdirSync(path.join(OUT, 'icons'));
  for (const s of ICON_SIZES) {
    copyFileSync(path.join(iconDir, `icon-${s}.png`), path.join(OUT, 'icons', `icon-${s}.png`));
    icons[s] = `icons/icon-${s}.png`;
  }
}
const hasIcons = Object.keys(icons).length > 0;

const manifest = {
  manifest_version: 3,
  name: 'AugmentAble',
  version: version.replace(/[^0-9.]/g, '').split('.').slice(0, 4).join('.') || '0',
  version_name: version,
  description: 'Macht Webseiten zugänglicher: Kontrast, fehlende Beschriftungen, Landmarks, Überschriften – optional KI-Bildbeschreibung.',
  ...(hasIcons ? { icons } : {}),
  permissions: ['storage'],
  host_permissions: hosts.map((h) => `https://${h}/*`),
  background: { service_worker: 'background.js' },
  // nur normale Webseiten (kein file://, ftp:// usw.)
  content_scripts: [{ matches: ['http://*/*', 'https://*/*'], js: ['content.js'], run_at: 'document_idle' }],
  options_page: 'options.html',
  action: { default_title: 'AugmentAble – Einstellungen', default_popup: 'options.html', ...(hasIcons ? { default_icon: icons } : {}) },
  ...(PROXY ? { homepage_url: `${PROXY}/datenschutz` } : {}),
};
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

writeFileSync(path.join(OUT, 'content.js'), `// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
// Quelle: ${rel(SRC)} (v${version}, sha256 ${sha})
chrome.storage.local.get(null, (store) => {
  store = store || {};
  const PROXY = ${JSON.stringify(PROXY)};
  const HF = 'https://router.huggingface.co';
  // Zugangscode-Modus: Code statt HF-Key, Anfragen an den Proxy (gleiches API-Format)
  const useCode = () => !!PROXY && (store.mode || 'code') === 'code';
  const has = (k) => Object.prototype.hasOwnProperty.call(store, k);
  const GM_getValue = (k, d) => {
    if (k === 'hf_api_key') return (useCode() ? store.access_code : store.hf_api_key) || d;
    return has(k) ? store[k] : d;
  };
  const GM_setValue = (k, v) => {
    if (k === 'hf_api_key' && useCode()) k = 'access_code';
    store[k] = v; chrome.storage.local.set({ [k]: v });
  };
  const GM_xmlhttpRequest = (details) => {
    let url = details.url;
    if (useCode() && url.startsWith(HF + '/')) url = PROXY + url.slice(HF.length);
    chrome.runtime.sendMessage(
      { type: 'augmentable-xhr', method: details.method || 'GET', url, headers: details.headers || {}, data: details.data },
      (res) => {
        if (chrome.runtime.lastError || !res || res.status === 0) { details.onerror && details.onerror(res || {}); return; }
        details.onload && details.onload({ status: res.status, responseText: res.responseText });
      }
    );
  };
  // Abfrage beim Einschalten im Panel: im Zugangscode-Modus nach dem Code fragen
  const prompt = (msg, d) => window.prompt(useCode()
    ? '♿ AugmentAble: Zugangscode eingeben (erhalten Sie vom AugmentAble-Team).\\nHinweis: Bilder und Symbole dieser Seite werden zur Beschreibung an den AugmentAble-Dienst übertragen.'
    : msg, d);
  // ─── Userscript (unverändert) ───────────────────────────────────────────────
${raw}
  // ─── Ende Userscript ────────────────────────────────────────────────────────
});
`);

writeFileSync(path.join(OUT, 'background.js'), `// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
// Führt die Anfragen des Content-Scripts aus (wie GM_xmlhttpRequest mit @connect).
// Erlaubt sind nur die Hosts aus @connect und der AugmentAble-Proxy, nur über https.
const ALLOWED = ${JSON.stringify(hosts)};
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
  body { font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 16px; min-width: 340px; max-width: 460px; color: #14201b; background: #fbfaf6; }
  h1 { font-size: 18px; margin: 0 0 4px; display: flex; align-items: center; gap: 8px; } h1 svg { flex: none; }
  p.v { margin: 0 0 16px; color: #44524b; font-size: 13px; }
  fieldset { border: 1px solid #6b7770; border-radius: 10px; margin: 14px 0 0; padding: 8px 12px 12px; }
  legend { font-weight: 600; padding: 0 4px; }
  label.f { display: block; font-weight: 600; margin: 10px 0 4px; }
  input[type=password], input[type=text] { width: 100%; box-sizing: border-box; padding: 6px 8px; font: inherit; border: 1px solid #6b7770; border-radius: 8px; background: #fff; }
  .row { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
  button { font: inherit; font-weight: 600; padding: 8px 18px; margin-top: 16px; border: 0; border-radius: 999px; background: #0b3d2e; color: #fff; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 3px solid #1a56db; outline-offset: 2px; }
  #status { margin-top: 10px; min-height: 1.5em; color: #0b3d2e; font-weight: 600; }
  small { color: #44524b; display: block; }
  a { color: #0b3d2e; }
  [hidden] { display: none !important; }
  input[type=checkbox], input[type=radio] { accent-color: #0b3d2e; width: 16px; height: 16px; }
</style>
</head>
<body>
<main>
  <h1><svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false" style="flex:none"><rect width="32" height="32" rx="8" fill="#0b3d2e"/><circle cx="16" cy="8.5" r="3" fill="#c6f36b"/><path d="M7 13.5h18M16 13.5v6m0 0-5 7m5-7 5 7" stroke="#c6f36b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>AugmentAble</h1>
  <p class="v">Version ${version}</p>
  <div class="row"><input type="checkbox" id="ai"><label for="ai">KI-Bildbeschreibung einschalten</label></div>
  <fieldset id="modes"${PROXY ? '' : ' hidden'}>
    <legend>Zugang zur KI</legend>
    <div class="row"><input type="radio" name="mode" id="mode-code" value="code"><label for="mode-code">Zugangscode (vom AugmentAble-Team)</label></div>
    <div class="row"><input type="radio" name="mode" id="mode-own" value="own"><label for="mode-own">Eigener HuggingFace-Key</label></div>
  </fieldset>
  <div id="box-code">
    <label class="f" for="code">Zugangscode</label>
    <input type="text" id="code" autocomplete="off" spellcheck="false" placeholder="AA-XXXX-XXXX-XXXX" aria-describedby="hint-code">
    <small id="hint-code">Bei eingeschalteter KI werden Bilder und Symbole der besuchten Seite zur Beschreibung an den AugmentAble-Dienst übertragen. Gespeichert werden dort nur die erzeugten Beschreibungen, keine Bilder.</small>
  </div>
  <div id="box-own">
    <label class="f" for="key">HuggingFace API Key</label>
    <input type="password" id="key" autocomplete="off" spellcheck="false" placeholder="hf_…" aria-describedby="hint-own">
    <small id="hint-own">Wird nur lokal in Chrome gespeichert. Bei eingeschalteter KI werden Bilder und Symbole der besuchten Seite zur Beschreibung an HuggingFace übertragen.</small>
  </div>
  <div><button id="save" type="button">Speichern</button></div>
  <p id="status" role="status"></p>
  <small>Änderungen gelten ab dem nächsten Neuladen der Seite.</small>
</main>
<script src="options.js"></script>
</body>
</html>
`);

writeFileSync(path.join(OUT, 'options.js'), `// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
const PROXY = ${JSON.stringify(PROXY)};
const $ = (id) => document.getElementById(id);
const mode = () => (PROXY && $('mode-code').checked ? 'code' : 'own');
const show = () => { $('box-code').hidden = mode() !== 'code'; $('box-own').hidden = mode() !== 'own'; };
chrome.storage.local.get(['hf_api_key', 'access_code', 'ai_enabled', 'mode'], (s) => {
  $('key').value = s.hf_api_key || '';
  $('code').value = s.access_code || '';
  $('ai').checked = !!s.ai_enabled;
  const m = PROXY ? (s.mode || 'code') : 'own';
  $('mode-' + m).checked = true;
  show();
});
$('mode-code').addEventListener('change', show);
$('mode-own').addEventListener('change', show);
$('save').addEventListener('click', () => {
  const m = mode();
  const key = $('key').value.trim();
  const code = $('code').value.trim().toUpperCase();
  const ai = $('ai').checked;
  if (ai && m === 'code' && !code) { $('status').textContent = 'Für die KI wird ein Zugangscode benötigt.'; $('code').focus(); return; }
  if (ai && m === 'own' && !key) { $('status').textContent = 'Für die KI wird ein API Key benötigt.'; $('key').focus(); return; }
  chrome.storage.local.set({ mode: m, hf_api_key: key, access_code: code, ai_enabled: ai }, () => {
    $('status').textContent = 'Gespeichert. Bitte die Seite neu laden.';
  });
});
`);

console.log(`✓ Erweiterung v${version} → ${rel(OUT)}/ (Quelle ${rel(SRC)}, ${grants.join(', ')}; Hosts ${hosts.join(', ')}${PROXY ? '' : '; ohne Proxy – nur eigener Key'})`);
