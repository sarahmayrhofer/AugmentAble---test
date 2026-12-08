// AugmentAble-Proxy (Cloudflare Worker)
//
// Die Erweiterung schickt ihre KI-Anfrage im OpenAI-Format (wie an router.huggingface.co) hierher,
// mit einem Zugangscode statt eines API-Keys. Der Proxy
//   1. prüft den Zugangscode (Tabelle codes, sperrbar),
//   2. setzt Tageslimit je Code und Monatslimit gesamt durch (Antwort 402 → Skript pausiert die KI),
//   3. liefert bekannte Bilder aus dem Cache (nur Hash + Text, keine Bilder gespeichert),
//   4. leitet sonst an das konfigurierte Modell weiter (BACKEND=hf oder azure) – der Key bleibt hier.
//
// Endpunkte
//   POST /v1/chat/completions      Bildbeschreibung (Authorization: Bearer <Zugangscode>)
//   GET  /health                   Lebenszeichen, Backend
//   POST /admin/codes              neuen Code anlegen   {label}            (Authorization: Bearer <ADMIN_TOKEN>)
//   POST /admin/codes/disable      Code sperren         {code}
//   GET  /admin/usage              Nutzung je Code und Tag, Monatssumme

import { privacyPage } from './privacy.js';

const HF_URL ='https://router.huggingface.co/v1/chat/completions';
const MAX_BODY = 3 * 1024 * 1024; // Bild ist auf 512 px verkleinert, Data-URL < 200 KB

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const err = (status, message) => json({ error: { message, code: status } }, status);
const today = () => new Date().toISOString().slice(0, 10);
const month = () => new Date().toISOString().slice(0, 7);

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function bearer(request) {
  const h = request.headers.get('Authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}
function safeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne 0/O/1/I
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const s = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
  return `AA-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

// Anfrage auf das Nötige reduzieren: ein Bild + ein Text, begrenzte Länge
function sanitize(body, env) {
  if (!body || !Array.isArray(body.messages) || body.messages.length !== 1) return null;
  const content = body.messages[0].content;
  if (!Array.isArray(content)) return null;
  const image = content.find((c) => c && c.type === 'image_url' && c.image_url && typeof c.image_url.url === 'string');
  const text = content.find((c) => c && c.type === 'text' && typeof c.text === 'string');
  if (!image || !text || text.text.length > 2000) return null;
  if (!/^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(image.image_url.url)) return null;
  const allowed = (env.MODELS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const model = allowed.includes(body.model) ? body.model : allowed[0];
  return {
    model,
    messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: image.image_url.url } }, { type: 'text', text: text.text }] }],
    max_tokens: Math.min(Number(body.max_tokens) || 120, 200),
  };
}

async function callUpstream(req, env, fetchImpl) {
  if ((env.BACKEND || 'hf') === 'azure') {
    // Azure OpenAI / Azure AI Foundry, OpenAI-kompatibler v1-Endpunkt; Modell = Deployment-Name
    const url = `${String(env.AZURE_ENDPOINT || '').replace(/\/+$/, '')}/openai/v1/chat/completions`;
    return fetchImpl(url, {
      method: 'POST',
      headers: { 'api-key': env.AZURE_API_KEY || '', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...req, model: env.AZURE_DEPLOYMENT }),
    });
  }
  return fetchImpl(HF_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.HF_API_KEY || ''}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
}

async function describe(request, env, fetchImpl) {
  const code = bearer(request);
  if (!code) return err(401, 'Zugangscode fehlt');
  const row = await env.DB.prepare('SELECT code, active FROM codes WHERE code = ?').bind(code).first();
  if (!row || !row.active) return err(401, 'Zugangscode ungültig oder gesperrt');

  const raw = await request.text();
  if (raw.length > MAX_BODY) return err(413, 'Anfrage zu groß');
  let body;
  try { body = JSON.parse(raw); } catch { return err(400, 'kein JSON'); }
  const req = sanitize(body, env);
  if (!req) return err(400, 'Anfrage muss genau ein Bild und einen Text enthalten');

  // Cache: gleiches Bild + gleicher Prompt → gleiche Beschreibung (Backend-unabhängig gespeichert je Backend)
  const backend = (env.BACKEND || 'hf') === 'azure' ? `azure:${env.AZURE_DEPLOYMENT}` : `hf:${req.model}`;
  const key = await sha256(backend + '\n' + JSON.stringify(req.messages));
  const cached = await env.DB.prepare('SELECT response FROM cache WHERE key = ?').bind(key).first();
  if (cached) {
    await env.DB.prepare('INSERT INTO usage (code, day, requests, upstream) VALUES (?, ?, 1, 0) ON CONFLICT(code, day) DO UPDATE SET requests = requests + 1')
      .bind(code, today()).run();
    return new Response(cached.response, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-AugmentAble-Cache': 'hit' } });
  }

  // Limits nur für echte Modellaufrufe
  const daily = Number(env.DAILY_LIMIT_PER_CODE || 200);
  const monthly = Number(env.MONTHLY_LIMIT || 20000);
  const u = await env.DB.prepare('SELECT upstream FROM usage WHERE code = ? AND day = ?').bind(code, today()).first();
  if (u && u.upstream >= daily) return err(402, `Tageslimit erreicht (${daily} Bilder) – KI pausiert bis morgen`);
  const m = await env.DB.prepare('SELECT COALESCE(SUM(upstream), 0) AS n FROM usage WHERE day LIKE ?').bind(month() + '%').first();
  if (m && m.n >= monthly) return err(402, 'Monatsbudget des Dienstes erreicht – KI pausiert');

  await env.DB.prepare('INSERT INTO usage (code, day, requests, upstream) VALUES (?, ?, 1, 1) ON CONFLICT(code, day) DO UPDATE SET requests = requests + 1, upstream = upstream + 1')
    .bind(code, today()).run();

  let res;
  try { res = await callUpstream(req, env, fetchImpl); } catch (e) { return err(502, 'Modell nicht erreichbar'); }
  const text = await res.text();
  if (res.status === 200) {
    let content = null;
    try { content = JSON.parse(text).choices[0].message.content; } catch {}
    if (typeof content !== 'string' || !content.trim()) return err(502, 'leere Antwort des Modells');
    const out = JSON.stringify({ choices: [{ message: { role: 'assistant', content } }], model: backend });
    await env.DB.prepare('INSERT OR REPLACE INTO cache (key, response, created) VALUES (?, ?, ?)').bind(key, out, new Date().toISOString()).run();
    return new Response(out, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-AugmentAble-Cache': 'miss' } });
  }
  // Konto-Probleme des Dienstes nicht als „Key ungültig“ an die Nutzer weitergeben
  if (res.status === 401 || res.status === 403) return err(503, 'KI-Dienst vorübergehend nicht verfügbar');
  if (res.status === 402) return err(402, 'Guthaben des Dienstes aufgebraucht – KI pausiert');
  return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

async function admin(request, env, path) {
  if (!safeEqual(bearer(request), env.ADMIN_TOKEN || '')) return err(401, 'kein Zugriff');
  if (path === '/admin/codes' && request.method === 'POST') {
    const { label = '' } = await request.json().catch(() => ({}));
    const code = newCode();
    await env.DB.prepare('INSERT INTO codes (code, label, active, created) VALUES (?, ?, 1, ?)').bind(code, String(label).slice(0, 100), new Date().toISOString()).run();
    return json({ code, label });
  }
  if (path === '/admin/codes/disable' && request.method === 'POST') {
    const { code } = await request.json().catch(() => ({}));
    const r = await env.DB.prepare('UPDATE codes SET active = 0 WHERE code = ?').bind(code || '').run();
    return json({ disabled: code, changed: (r.meta && r.meta.changes) || 0 });
  }
  if (path === '/admin/usage' && request.method === 'GET') {
    const rows = await env.DB.prepare('SELECT u.code, c.label, u.day, u.requests, u.upstream FROM usage u LEFT JOIN codes c ON c.code = u.code ORDER BY u.day DESC, u.code LIMIT 500').all();
    const m = await env.DB.prepare('SELECT COALESCE(SUM(upstream), 0) AS n FROM usage WHERE day LIKE ?').bind(month() + '%').first();
    const codes = await env.DB.prepare('SELECT code, label, active, created FROM codes ORDER BY created').all();
    return json({ month: month(), upstream_this_month: m.n, monthly_limit: Number(env.MONTHLY_LIMIT || 20000), codes: codes.results, usage: rows.results });
  }
  return err(404, 'unbekannt');
}

export async function handle(request, env, fetchImpl = fetch) {
  const path = new URL(request.url).pathname;
  if (path === '/health') return json({ ok: true, backend: env.BACKEND || 'hf' });
  if ((path === '/datenschutz' || path === '/privacy') && request.method === 'GET') {
    return new Response(privacyPage(env), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  }
  if (path === '/' && request.method === 'GET') return json({ service: 'AugmentAble-Proxy', ok: true, info: 'Bildbeschreibung für die AugmentAble-Erweiterung; Nutzung nur mit Zugangscode.' });
  if (path === '/v1/chat/completions' && request.method === 'POST') return describe(request, env, fetchImpl);
  if (path.startsWith('/admin/')) return admin(request, env, path);
  return err(404, 'unbekannt');
}

export default { fetch: (request, env) => handle(request, env) };
