// Test des Proxys ohne Cloudflare: D1 wird mit node:sqlite nachgebildet (gleiches SQL-Schema),
// das Modell (HuggingFace bzw. Azure) mit einem Mock-fetch.
//   npm run test:proxy
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from './src/index.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(path.join(DIR, 'schema.sql'), 'utf8'));
  return {
    raw: db,
    prepare(sql) {
      let args = [];
      const st = db.prepare(sql);
      const api = {
        bind: (...a) => { args = a; return api; },
        first: async () => st.get(...args) ?? null,
        all: async () => ({ results: st.all(...args) }),
        run: async () => { const r = st.run(...args); return { meta: { changes: Number(r.changes) } }; },
      };
      return api;
    },
  };
}

const ADMIN = 'admin-secret-token';
function setup(vars = {}) {
  const calls = [];
  let reply = { status: 200, body: { choices: [{ message: { content: 'A blue W3C logo.' } }] } };
  const env = { DB: d1(), ADMIN_TOKEN: ADMIN, HF_API_KEY: 'hf_SERVER', BACKEND: 'hf', MODELS: 'Qwen/Qwen3-VL-30B-A3B-Instruct,google/gemma-3-27b-it', DAILY_LIMIT_PER_CODE: '3', MONTHLY_LIMIT: '100', ...vars };
  const fetchImpl = async (url, opts) => { calls.push({ url, headers: opts.headers, body: JSON.parse(opts.body) }); return new Response(JSON.stringify(reply.body), { status: reply.status }); };
  const req = (p, { method = 'POST', auth, body } = {}) =>
    handle(new Request('https://proxy.test' + p, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, fetchImpl);
  return { env, calls, req, setReply: (r) => { reply = r; } };
}
const ask = (img = 'data:image/jpeg;base64,AAAA', model = 'Qwen/Qwen3-VL-30B-A3B-Instruct', extra = {}) => ({
  model, max_tokens: 120,
  messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: img } }, { type: 'text', text: 'Write alt text … in German.' }] }],
  ...extra,
});

const results = [];
async function t(id, fn) {
  let r;
  try { r = await fn(); } catch (e) { r = { pass: false, detail: 'Fehler: ' + e.message }; }
  results.push({ id, ...r });
  console.log(`${r.pass ? '✓' : '✗'} ${id.padEnd(34)} ${r.detail}`);
}

await t('p1-ohne-code', async () => {
  const s = setup(); const r = await s.req('/v1/chat/completions', { body: ask() });
  return { pass: r.status === 401 && s.calls.length === 0, detail: `HTTP ${r.status}, Modellaufrufe ${s.calls.length}` };
});
await t('p2-falscher-code', async () => {
  const s = setup(); const r = await s.req('/v1/chat/completions', { auth: 'AA-FALSCH', body: ask() });
  return { pass: r.status === 401 && s.calls.length === 0, detail: `HTTP ${r.status}` };
});
await t('p3-admin-geschuetzt', async () => {
  const s = setup(); const a = await s.req('/admin/codes', { auth: 'falsch', body: {} }); const b = await s.req('/admin/usage', { method: 'GET' });
  return { pass: a.status === 401 && b.status === 401, detail: `falscher Token ${a.status}, ohne Token ${b.status}` };
});
await t('p4-beschreibung-mit-code', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: { label: 'Testperson 1' } })).json();
  const r = await s.req('/v1/chat/completions', { auth: code, body: ask() });
  const j = await r.json(); const c = s.calls[0] || {};
  const ok = r.status === 200 && j.choices[0].message.content === 'A blue W3C logo.'
    && c.url === 'https://router.huggingface.co/v1/chat/completions' && c.headers.Authorization === 'Bearer hf_SERVER' && !JSON.stringify(c).includes(code);
  return { pass: ok, detail: `HTTP ${r.status}, Code ${code}, an HF mit Server-Key: ${c.headers && c.headers.Authorization === 'Bearer hf_SERVER'}, Code nicht weitergegeben: ${!JSON.stringify(c).includes(code)}` };
});
await t('p5-cache', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  await s.req('/v1/chat/completions', { auth: code, body: ask() });
  const r2 = await s.req('/v1/chat/completions', { auth: code, body: ask() });
  const img = s.env.DB.raw.prepare('SELECT response FROM cache').all().map((x) => x.response).join('');
  return { pass: r2.status === 200 && r2.headers.get('X-AugmentAble-Cache') === 'hit' && s.calls.length === 1 && !img.includes('base64'),
    detail: `2. Anfrage: ${r2.headers.get('X-AugmentAble-Cache')}, Modellaufrufe ${s.calls.length}, Bild im Cache gespeichert: ${img.includes('base64')}` };
});
await t('p6-tageslimit', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  const st = [];
  for (let i = 0; i < 4; i++) st.push((await s.req('/v1/chat/completions', { auth: code, body: ask('data:image/jpeg;base64,B' + i) })).status);
  const cached = (await s.req('/v1/chat/completions', { auth: code, body: ask('data:image/jpeg;base64,B0') })).status;
  return { pass: st.join() === '200,200,200,402' && s.calls.length === 3 && cached === 200, detail: `Status ${st.join(', ')} (Limit 3); Cache-Treffer danach weiter ${cached}` };
});
await t('p7-monatsbudget', async () => {
  const s = setup({ MONTHLY_LIMIT: '2', DAILY_LIMIT_PER_CODE: '100' });
  const a = (await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json()).code;
  const b = (await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json()).code;
  const st = [await s.req('/v1/chat/completions', { auth: a, body: ask('data:image/jpeg;base64,M1') }), await s.req('/v1/chat/completions', { auth: b, body: ask('data:image/jpeg;base64,M2') }), await s.req('/v1/chat/completions', { auth: b, body: ask('data:image/jpeg;base64,M3') })].map((r) => r.status);
  return { pass: st.join() === '200,200,402', detail: `Status ${st.join(', ')} (Monatslimit 2, zwei Codes)` };
});
await t('p8-code-sperren', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  await s.req('/admin/codes/disable', { auth: ADMIN, body: { code } });
  const r = await s.req('/v1/chat/completions', { auth: code, body: ask() });
  return { pass: r.status === 401, detail: `nach Sperre HTTP ${r.status}` };
});
await t('p9-nur-erlaubte-modelle', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  await s.req('/v1/chat/completions', { auth: code, body: ask(undefined, 'openai/teures-modell', { max_tokens: 99999 }) });
  const c = s.calls[0].body;
  return { pass: c.model === 'Qwen/Qwen3-VL-30B-A3B-Instruct' && c.max_tokens === 200, detail: `angefragt openai/teures-modell → ${c.model}, max_tokens ${c.max_tokens}` };
});
await t('p10-ungueltige-anfrage', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  const a = await s.req('/v1/chat/completions', { auth: code, body: { model: 'x', messages: [{ role: 'user', content: 'Schreib mir einen Roman' }] } });
  const b = await s.req('/v1/chat/completions', { auth: code, body: ask('file:///etc/passwd') });
  return { pass: a.status === 400 && b.status === 400 && s.calls.length === 0, detail: `Text ohne Bild ${a.status}, file-URL ${b.status}, Modellaufrufe ${s.calls.length}` };
});
await t('p11-dienstkonto-fehler', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  s.setReply({ status: 401, body: { error: 'Invalid credentials' } });
  const a = await s.req('/v1/chat/completions', { auth: code, body: ask('data:image/jpeg;base64,F1') });
  s.setReply({ status: 402, body: { error: 'no credits' } });
  const b = await s.req('/v1/chat/completions', { auth: code, body: ask('data:image/jpeg;base64,F2') });
  s.setReply({ status: 400, body: { error: 'model_not_supported' } });
  const c = await s.req('/v1/chat/completions', { auth: code, body: ask('data:image/jpeg;base64,F3') });
  return { pass: a.status === 503 && b.status === 402 && c.status === 400, detail: `Server-Key ungültig → ${a.status} (nicht 401), kein Guthaben → ${b.status}, Modellfehler → ${c.status} (Skript nimmt nächstes Modell)` };
});
await t('p12-azure-backend', async () => {
  const s = setup({ BACKEND: 'azure', AZURE_ENDPOINT: 'https://meine-ressource.openai.azure.com/', AZURE_DEPLOYMENT: 'gpt-4o-mini', AZURE_API_KEY: 'az_SERVER' });
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: {} })).json();
  const r = await s.req('/v1/chat/completions', { auth: code, body: ask() });
  const c = s.calls[0] || {};
  return { pass: r.status === 200 && c.url === 'https://meine-ressource.openai.azure.com/openai/v1/chat/completions' && c.headers['api-key'] === 'az_SERVER' && c.body.model === 'gpt-4o-mini',
    detail: `→ ${c.url}, Deployment ${c.body && c.body.model}` };
});
await t('p13-nutzung', async () => {
  const s = setup();
  const { code } = await (await s.req('/admin/codes', { auth: ADMIN, body: { label: 'Studie P01' } })).json();
  await s.req('/v1/chat/completions', { auth: code, body: ask() });
  await s.req('/v1/chat/completions', { auth: code, body: ask() });
  const u = await (await s.req('/admin/usage', { method: 'GET', auth: ADMIN })).json();
  const row = u.usage[0] || {};
  return { pass: row.label === 'Studie P01' && row.requests === 2 && row.upstream === 1 && u.upstream_this_month === 1, detail: `Anfragen ${row.requests}, davon Modellaufrufe ${row.upstream}, Monat ${u.upstream_this_month}/${u.monthly_limit}` };
});
await t('p14-datenschutz', async () => {
  const s = setup({ PUBLISHER: 'AugmentAble', CONTACT_EMAIL: 'kontakt@example.org' });
  const r = await s.req('/datenschutz', { method: 'GET' });
  const html = await r.text();
  const en = await s.req('/privacy', { method: 'GET' });
  return { pass: r.status === 200 && /text\/html/.test(r.headers.get('Content-Type')) && html.includes('mailto:kontakt@example.org') && html.includes('keine Bilder') && html.includes('id="en"') && en.status === 200,
    detail: `${r.status}, ${html.length} Zeichen, Kontakt ${html.includes('mailto:') ? 'drin' : 'fehlt'}` };
});

const n = results.filter((r) => r.pass).length;
console.log(`\nProxy: ${n}/${results.length} bestanden`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`# Proxy-Test`, '', `Bestanden: **${n}/${results.length}**`, '', '| Test | Ergebnis | Detail |', '| --- | :---: | --- |',
    ...results.map((r) => `| ${r.id} | ${r.pass ? '✅' : '❌'} | ${r.detail.replace(/\|/g, '\\|')} |`), ''].join('\n'));
}
if (n < results.length) process.exitCode = 1;
