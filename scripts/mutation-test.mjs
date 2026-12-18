// Mutationstests: Finden die Testfälle (tests/cases.mjs) Fehler überhaupt?
//
// Jede Mutation baut einen typischen Fehler in v141 ein (oft genau den Fehler, den v140 hatte).
// Eine Mutation gilt als „erkannt“, wenn mindestens ein Testfall mit ihr fehlschlägt.
// Nicht erkannte Mutationen sind Lücken in den Testfällen und werden im Bericht genannt.
//
//   npm run test:mutation            (alle; etwa 1 Minute je Mutation)
//   MUTANT=kontrast npm run test:mutation
process.env.AI_MOCK = '1';
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { launch, openPage, injectAugmentAble, loadScript, pool, ROOT, CONFIG } from '../harness/core.mjs';
import { CASES } from '../tests/cases.mjs';

const MUTANTS = [
  { id: 'kontrast-schwelle', fehler: 'Schwelle für normalen Text 3:1 statt 4,5:1', find: 'const threshold = isLarge ? 3.0 : 4.5;', repl: 'const threshold = isLarge ? 3.0 : 3.0;' },
  { id: 'kontrast-nur-elternkette', fehler: 'Hintergrund nur aus der Elternkette (Stand v141.4, Cookie-Dialog-Fehler)', find: 'const stack = stackBelow(el);', repl: 'const stack = null;' },
  { id: 'kontrast-ohne-hintergrund', fehler: 'Hintergrund nur am Element selbst, darunterliegende Ebenen ignoriert', find: 'return i >= 0 ? stack.slice(i) : null;', repl: 'return i >= 0 ? [el] : null;' },
  { id: 'kontrast-farbe-nicht-gesetzt', fehler: 'Element wird als korrigiert markiert, die neue Farbe aber nicht gesetzt (v140-Verhalten)', find: "el.style.setProperty('color', `rgb(${c[0]},${c[1]},${c[2]})`, 'important');", repl: '' },
  { id: 'kontrast-text-auf-bild', fehler: 'Bild unter dem Text wird ignoriert (Stand v141.8, oebb.at-Slider)', find: 'if (overMedia(el, media)) return;', repl: '' },
  { id: 'kontrast-unsichtbarer-text', fehler: 'Auch nicht dargestellter Text wird umgefärbt (ausgeblendete Slides, Stand v141.8)', find: 'if (!el.getClientRects().length) return;', repl: '' },
  // Äquivalent: adjustColor erreicht mit Schwarz oder Weiß immer den Zielkontrast (mind. 4,58:1), die Farbe ist also nie gleich.
  // Kein Testfall kann diesen Unterschied zeigen; er zählt nicht zur Quote.
  { id: 'kontrast-marker-ohne-aenderung', fehler: 'Prüfung „Farbe unverändert“ entfernt', find: "if (c.join() === fg.join()) return;", repl: '', aequivalent: 'adjustColor erreicht mit Schwarz oder Weiß immer ≥ 4,58:1, die Farbe ändert sich also immer' },
  { id: 'platzhalter-name', fehler: 'Buttons ohne Quelle bekommen den Platzhalter „Button“ (v140-Verhalten)', find: 'return uniq.length === 1 ? uniq[0] : null;', repl: "return uniq.length === 1 ? uniq[0] : 'Button';" },
  { id: 'svg-mit-link-verstecken', fehler: 'SVGs mit Links darin werden versteckt (v140-Verhalten)', find: "if (svg.querySelector('a, [tabindex], text, foreignObject')) return;", repl: '' },
  { id: 'lang-raten', fehler: 'lang="en" auch bei zu wenig Text (v140-Verhalten)', find: 'if (words.length < 40) return null;', repl: "if (words.length < 40) return 'en';" },
  { id: 'ki-ohne-zustimmung', fehler: 'KI ist ohne Zustimmung eingeschaltet', find: "let AI_ENABLED = !!GM_getValue('ai_enabled', false);", repl: 'let AI_ENABLED = true;' },
  { id: 'ki-ohne-bereinigung', fehler: 'Vorschlagslisten der KI werden nicht auf einen Alt-Text gekürzt', find: 'if (opt) t = opt[1];', repl: '' },
  { id: 'ki-dekorative-bilder', fehler: 'Bilder in benannten Links werden trotzdem beschrieben', find: "const ctl = img.closest('a[href], button');", repl: 'const ctl = null;' },
  { id: 'ki-falsche-sprache', fehler: 'Prompt verlangt auf deutschen Seiten Englisch', find: "de:'German'", repl: "de:'English'" },
  { id: 'name-title-ignorieren', fehler: 'Ein vorhandener title-Name wird nicht erkannt und überschrieben', find: "if (norm(el.getAttribute('title'))) return true;", repl: '' },
  { id: 'submit-ueberschreiben', fehler: 'Submit-Buttons gelten als unbenannt', find: "if (t === 'submit' || t === 'reset') return true;", repl: '' },
  { id: 'zoom-sperre-bleibt', fehler: 'user-scalable=no wird nicht entfernt', find: "if (k === 'user-scalable') return !(v === 'no' || v === '0');", repl: "if (k === 'user-scalable') return true;" },
  { id: 'iframe-ueberschreibt-namen', fehler: 'iframes mit vorhandenem title werden umbenannt', find: 'if (isInPanel(f) || hasAccessibleName(f) ||', repl: 'if (isInPanel(f) ||' },
  { id: 'iframe-raet-ohne-herkunft', fehler: 'iframes ohne Adresse bekommen einen geratenen Namen', find: 'if (!norm(src)) return null;', repl: '' },
  { id: 'symbol-raet-bei-unknown', fehler: 'Antwort „UNKNOWN“ wird als Name gesetzt', find: 'if (!t || /^(unknown|unbekannt)\\b/i.test(t)) return null;', repl: 'if (!t) return null;' },
  { id: 'symbol-erklaerung-als-name', fehler: 'Lange Erklärungen der KI werden als Name gesetzt', find: "if (t.split(' ').length > 4 || t.length > 40) return null;", repl: '' },
  { id: 'symbol-ohne-kennzeichnung', fehler: 'KI-Name ist nicht als KI-Vorschlag gekennzeichnet', find: "el.setAttribute('aria-description', /^de$/.test(langCode) ? 'Name von KI vorgeschlagen' : 'Name suggested by AI');", repl: ';' },
  { id: 'uebersicht-ohne-fokus', fehler: 'Seitenübersicht scrollt nur, setzt aber den Fokus nicht', find: 't.focus({ preventScroll: true });', repl: '' },
  { id: 'uebersicht-tabindex-bleibt', fehler: 'Vorübergehendes tabindex="-1" bleibt an der Seite hängen', find: "t.removeAttribute('tabindex'); t.removeAttribute('data-a11y-tmp-focus');", repl: '' },
  { id: 'panel-ohne-css-schutz', fehler: 'Seiten-CSS schlägt ins Panel durch', find: "{ all: revert; }", repl: '{ }' },
];

function png(w, h) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (x * 255 / w) | 0; raw[o + 1] = (y * 255 / h) | 0; raw[o + 2] = 120; }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const FOTO = png(300, 200);
const ICONFONT = path.join(ROOT, 'node_modules/playwright-core/lib/vite/recorder/assets/codicon-DCmgc-ay.ttf');
const HELPERS = () => {
  window.__name = (el) => { const ax = window.axe; ax.setup(document); try { return el.closest('[aria-hidden="true"]') ? '' : ax.commons.text.accessibleTextVirtual(ax.utils.getNodeFromTree(el)).trim(); } finally { ax.teardown(); } };
  window.__ratio = (el) => {
    const ax = window.axe; ax.setup(document);
    try { const bg = ax.commons.color.getBackgroundColor(el, []); const fg = ax.commons.color.getForegroundColor(el, false, bg); return bg && fg ? ax.commons.color.getContrast(bg, fg) : NaN; }
    finally { ax.teardown(); }
  };
};

async function runCase(browser, c, raw, tag) {
  const { page, context } = await openPage(browser, { pageId: `mut-${tag}-${c.id}`, baseUrl: `https://testfall.test/${c.id}/`, html: c.html, ai: !!c.ai, store: c.store, extraRoutes: { 'foto.png': FOTO, 'icon.png': FOTO, 'testicons.ttf': ICONFONT } });
  try {
    const { injectError } = await injectAugmentAble(page, { raw, ai: !!c.ai });
    await page.evaluate(HELPERS);
    await page.evaluate((e) => { window.__injectError = e; }, injectError);
    if (c.prepare) await page.evaluate(c.prepare);
    if (c.axePanel) {
      await page.evaluate(async (tags) => {
        const r = await window.axe.run({ include: [['#a11y-panel']] }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
        window.__panelViolations = r.violations.map((v) => `${v.id} (${v.nodes.length})`);
      }, CONFIG.AXE_TAGS);
    }
    return await page.evaluate(c.check);
  } catch (e) { return { pass: false, detail: 'Absturz: ' + String(e.message).split('\n')[0] }; }
  finally { await context.close(); }
}

const base = loadScript('fixed').raw;
const only = process.env.MUTANT;
const todo = MUTANTS.filter((m) => !only || m.id.startsWith(only));
const browser = await launch();
const results = [];

// Kontrolle: unverändertes Skript muss alle Fälle bestehen, sonst ist die Messung wertlos
const control = await pool(CASES, CONFIG.CONCURRENCY, (c) => runCase(browser, c, base, 'kontrolle'));
const controlFails = CASES.filter((c, i) => !control[i].pass).map((c) => c.id);
console.log(`Kontrolle (unverändert): ${CASES.length - controlFails.length}/${CASES.length}${controlFails.length ? ' – fehlgeschlagen: ' + controlFails.join(', ') : ''}`);

for (const m of todo) {
  const hits = base.split(m.find).length - 1;
  if (hits !== 1) { results.push({ ...m, status: 'nicht anwendbar', detail: `Fundstelle ${hits}× im Skript` }); console.log(`? ${m.id}: Fundstelle ${hits}×`); continue; }
  const raw = base.replace(m.find, m.repl);
  const res = await pool(CASES, CONFIG.CONCURRENCY, (c) => runCase(browser, c, raw, m.id));
  const killers = CASES.filter((c, i) => !res[i].pass && !controlFails.includes(c.id)).map((c) => c.id);
  results.push({ ...m, status: killers.length ? 'erkannt' : m.aequivalent ? 'äquivalent' : 'nicht erkannt', killers });
  console.log(`${killers.length ? '✓' : '✗'} ${m.id.padEnd(30)} ${killers.length ? 'erkannt durch ' + killers.join(', ') : 'NICHT erkannt'}`);
}
await browser.close();

const applicable = results.filter((r) => r.status !== 'nicht anwendbar' && r.status !== 'äquivalent');
const killed = applicable.filter((r) => r.status === 'erkannt');
const md = [
  '# Mutationstests',
  '',
  `Jede Mutation baut einen typischen Fehler in v141 ein. **${killed.length}/${applicable.length} erkannt** (Mutationswert ${applicable.length ? Math.round(100 * killed.length / applicable.length) : 0} %). ` +
  `Äquivalente Mutationen (ändern das Verhalten nachweislich nicht) zählen nicht mit. Kontrolle: unverändertes Skript besteht ${CASES.length - controlFails.length}/${CASES.length} Testfälle.`,
  '',
  '| Mutation | eingebauter Fehler | Ergebnis | erkannt durch |',
  '| --- | --- | :---: | --- |',
  ...results.map((r) => `| ${r.id} | ${r.fehler} | ${r.status === 'erkannt' ? '✅' : r.status === 'nicht erkannt' ? '❌ Lücke' : r.status === 'äquivalent' ? 'äquivalent' : '–'} | ${(r.killers || []).join(', ') || r.aequivalent || r.detail || ''} |`),
  '',
].join('\n');
mkdirSync(path.join(ROOT, 'results'), { recursive: true });
writeFileSync(path.join(ROOT, 'results', 'mutation.md'), md);
writeFileSync(path.join(ROOT, 'results', 'mutation.json'), JSON.stringify({ control: { fails: controlFails }, results }, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
console.log(`\nMutationen erkannt: ${killed.length}/${applicable.length} → results/mutation.md`);
if (controlFails.length || killed.length < applicable.length) process.exitCode = 1;
