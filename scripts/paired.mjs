// Gepaarter Vergleich v140 ↔ v141 je Seite, mit 95-%-Bootstrap-Intervallen, getrennt nach
// Entwicklungs- und zurückgehaltener Testmenge (siehe studie/PRAEREGISTRIERUNG.md).
//
// Warum: Ein Unterschied in Summen sagt nichts über seine Unsicherheit. Hier wird je Seite
// die Differenz gebildet und über Seiten gezogen (Cluster-Bootstrap: Seiten, nicht Knoten, sind
// unabhängig). Testmenge = feste 30 % der Seiten (Hash des Dateinamens), an denen seit dem
// 8.12.2026 nichts mehr entwickelt wird.
//
//   node scripts/paired.mjs   (nach eval-pages für original und fixed) → results/PAIRED.md
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const load = (v) => { const f = path.join(ROOT, 'results', v, 'pages.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const A = load('original'), B = load('fixed');
if (!A || !B) { console.error('✗ results/original/pages.json und results/fixed/pages.json nötig'); process.exit(1); }

export const isTest = (file) => createHash('sha256').update('augmentable-split-2026-12-08|' + file).digest()[0] % 10 < 3;

// AAA- und best-practice-Regeln von axe (WCAG 2.1 A/AA = alles andere)
const AAA = new Set(['color-contrast-enhanced', 'identical-links-same-purpose', 'meta-refresh-no-exceptions', 'region', 'landmark-one-main', 'page-has-heading-one', 'heading-order', 'landmark-unique', 'landmark-no-duplicate-banner', 'landmark-no-duplicate-contentinfo', 'landmark-no-duplicate-main', 'landmark-complementary-is-top-level', 'landmark-banner-is-top-level', 'landmark-contentinfo-is-top-level', 'landmark-main-is-top-level', 'empty-heading', 'empty-table-header', 'skip-link', 'tabindex', 'scrollable-region-focusable', 'image-redundant-alt', 'label-title-only', 'aria-allowed-role', 'aria-dialog-name', 'aria-text', 'aria-treeitem-name', 'accesskeys', 'frame-tested', 'presentation-role-conflict', 'table-duplicate-name', 'p-as-heading', 'css-orientation-lock', 'focus-order-semantics', 'hidden-content', 'label-content-name-mismatch', 'target-size']);
// Nachträglich (nicht präregistriert), siehe studie/PRAEREGISTRIERUNG.md, Änderung vom 14.12.2026:
// - Kontrastkorrekturen setzen keinen Namen und fielen deshalb aus dem strengen Recall heraus, obwohl sie
//   über die WCAG-Formel objektiv geprüft sind. "Recall streng, korrigiert" zählt sie als belegt.
// - Zielbereich = Verstoßtypen, für die AugmentAble Funktionen hat (Kontrast, Namen, Bilder, Formulare, lang,
//   Landmark-Namen, tabindex). Strukturregeln (region, heading-order, duplicate-id …) behandelt es bewusst nicht.
const KONTRAST = new Set(['color-contrast', 'color-contrast-enhanced']);
const ZIEL = new Set(['color-contrast', 'image-alt', 'input-image-alt', 'role-img-alt', 'svg-img-alt', 'area-alt', 'button-name', 'input-button-name', 'link-name', 'label', 'select-name', 'label-title-only', 'html-has-lang', 'html-lang-valid', 'valid-lang', 'landmark-unique', 'tabindex', 'frame-title', 'meta-viewport', 'meta-viewport-large']);
const belegtKorr = (a) => KONTRAST.has(a.rule) || a.buckets.every((b) => b === 'belegt');
// Kennzahlen je Seite (gleiche Definitionen wie scripts/report.mjs)
function perPage(p) {
  const ann = (p.annotations || []).filter((a) => a.status !== 'nicht zuordenbar');
  return {
    zuordenbar: ann.length,
    behoben: ann.filter((a) => a.status === 'behoben').length,
    zuordenbar44: (p.annotations || []).filter((a) => a.status44 && a.status44 !== 'nicht zuordenbar').length,
    behoben44: (p.annotations || []).filter((a) => a.status44 === 'behoben').length,
    behoben44Streng: (p.annotations || []).filter((a) => a.status44 === 'behoben' && (a.buckets44 || []).every((b) => b === 'belegt')).length,
    behobenStreng: ann.filter((a) => a.status === 'behoben' && a.buckets.every((b) => b === 'belegt')).length,
    behobenStrengKorr: ann.filter((a) => a.status === 'behoben' && belegtKorr(a)).length,
    zuordenbarZiel: ann.filter((a) => ZIEL.has(a.rule)).length,
    behobenZiel: ann.filter((a) => ZIEL.has(a.rule) && a.status === 'behoben').length,
    behobenZielStreng: ann.filter((a) => ZIEL.has(a.rule) && a.status === 'behoben' && belegtKorr(a)).length,
    ueberschrieben: p.overwritten.length,
    warntext: p.warnTitles.length,
    // neu = nachher, aber nicht vorher; ohne Aufrücker AA→AAA (vorher color-contrast, jetzt nur noch color-contrast-enhanced = Verbesserung)
    neu: (() => { const bk = new Set(p.before.map((n) => n.rule + '|' + n.evalId)); return p.after.filter((n) => (!n.evalId || !bk.has(n.rule + '|' + n.evalId)) && !(n.rule === 'color-contrast-enhanced' && n.evalId && bk.has('color-contrast|' + n.evalId))).length; })(),
    neuAA: (() => { const bk = new Set(p.before.map((n) => n.rule + '|' + n.evalId)); return p.after.filter((n) => n.rule === 'color-contrast' && (!n.evalId || !bk.has(n.rule + '|' + n.evalId))).length; })(),
    delta: p.after.length - p.before.length,
    // nur WCAG A/AA (ohne AAA-Regel und ohne best-practice), damit Aufrücker AA→AAA nicht als Verschlechterung zählen
    deltaAA: p.after.filter((n) => !AAA.has(n.rule)).length - p.before.filter((n) => !AAA.has(n.rule)).length,
    panel: (p.panel || []).length,
    perfTask: p.perf && p.perf.taskMs != null ? p.perf.taskMs : null,
    perfSync: p.perf ? p.perf.syncMs : null,
    perfBase: p.perf && p.perf.baseline ? p.perf.baseline.taskMs : null,
  };
}
const ok = (r) => new Map(r.pages.filter((p) => !p.failed).map((p) => [p.file, perPage(p)]));
const a = ok(A), b = ok(B);
const files = [...a.keys()].filter((f) => b.has(f)).sort();

// Kennzahl = Funktion über eine Menge von Seiten (Quotient oder Summe)
const METRICS = [
  { key: 'recall', name: 'Recall (axe), annotierte Verstöße', fmt: 'pct', f: (rows) => ratio(rows, 'behoben', 'zuordenbar'), better: 'höher' },
  { key: 'recall_streng', name: 'Recall streng (nur belegte Namen)', fmt: 'pct', f: (rows) => ratio(rows, 'behobenStreng', 'zuordenbar'), better: 'höher' },
  { key: 'recall_streng_korr', name: 'Recall streng, korrigiert (Kontrast zählt) – nachträglich', fmt: 'pct', f: (rows) => ratio(rows, 'behobenStrengKorr', 'zuordenbar'), better: 'höher' },
  { key: 'recall_ziel', name: 'Recall im Zielbereich (axe) – nachträglich', fmt: 'pct', f: (rows) => ratio(rows, 'behobenZiel', 'zuordenbarZiel'), better: 'höher' },
  { key: 'recall_ziel_streng', name: 'Recall im Zielbereich, streng korrigiert – nachträglich', fmt: 'pct', f: (rows) => ratio(rows, 'behobenZielStreng', 'zuordenbarZiel'), better: 'höher' },
  { key: 'recall44', name: 'Recall, Zuordnung mit axe 4.4', fmt: 'pct', f: (rows) => ratio(rows, 'behoben44', 'zuordenbar44'), better: 'höher' },
  { key: 'recall44_streng', name: 'Recall streng, Zuordnung mit axe 4.4', fmt: 'pct', f: (rows) => ratio(rows, 'behoben44Streng', 'zuordenbar44'), better: 'höher' },
  { key: 'ueberschrieben', name: 'überschriebene Namen je Seite', fmt: 'num', f: (rows) => mean(rows, 'ueberschrieben'), better: 'niedriger' },
  { key: 'warntext', name: 'Warntexte in title je Seite', fmt: 'num', f: (rows) => mean(rows, 'warntext'), better: 'niedriger' },
  { key: 'neu', name: 'neue axe-Verstöße je Seite (ohne Aufrücker AA→AAA)', fmt: 'num', f: (rows) => mean(rows, 'neu'), better: 'niedriger' },
  { key: 'deltaAA', name: 'axe-Delta je Seite, nur WCAG A/AA', fmt: 'num', f: (rows) => mean(rows, 'deltaAA'), better: 'niedriger' },
  { key: 'neuAA', name: 'neue AA-Kontrastverstöße je Seite', fmt: 'num', f: (rows) => mean(rows, 'neuAA'), better: 'niedriger' },
  { key: 'delta', name: 'axe-Delta je Seite (nachher − vorher)', fmt: 'num', f: (rows) => mean(rows, 'delta'), better: 'niedriger' },
  { key: 'panel', name: 'Verstöße des Panels je Seite', fmt: 'num', f: (rows) => mean(rows, 'panel'), better: 'niedriger' },
  { key: 'perf', name: 'Hauptthread-Zeit nach Injektion (ms je Seite, inkl. Grundlast der Seite)', fmt: 'ms', f: (rows) => meanNN(rows, 'perfTask'), better: 'niedriger' },
];
function ratio(rows, num, den) { const d = rows.reduce((s, r) => s + r[den], 0); return d ? rows.reduce((s, r) => s + r[num], 0) / d : null; }
function meanNN(rows, k) { const v = rows.map((r) => r[k]).filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; }
function mean(rows, k) { return rows.length ? rows.reduce((s, r) => s + r[k], 0) / rows.length : null; }

// deterministischer Zufall (Mulberry32)
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pairedBoot(sub, m, B = 2000) {
  const r = rng(7);
  const va = sub.map((f) => a.get(f)), vb = sub.map((f) => b.get(f));
  const est = [m.f(va), m.f(vb)];
  const diffs = [];
  for (let i = 0; i < B; i++) {
    const idx = sub.map(() => Math.floor(r() * sub.length));
    const x = m.f(idx.map((j) => va[j])), y = m.f(idx.map((j) => vb[j]));
    if (x != null && y != null) diffs.push(y - x);
  }
  diffs.sort((p, q) => p - q);
  const lo = diffs[Math.floor(0.025 * diffs.length)], hi = diffs[Math.ceil(0.975 * diffs.length) - 1];
  const res = { v140: est[0], v141: est[1], diff: est[0] != null && est[1] != null ? est[1] - est[0] : null, lo, hi };
  Object.defineProperty(res, 'diffs', { value: diffs, enumerable: false }); // nicht ins JSON
  return res;
}
const fmt = (m, x) => (x == null ? '–' : m.fmt === 'pct' ? (100 * x).toFixed(1) + ' %' : m.fmt === 'ms' ? Math.round(x) + ' ms' : x.toFixed(2));
const fmtD = (m, x) => (x == null ? '–' : (x > 0 ? '+' : '') + (m.fmt === 'pct' ? (100 * x).toFixed(1) + ' P.' : m.fmt === 'ms' ? Math.round(x) + ' ms' : x.toFixed(2)));
function verdict(m, r) {
  if (r.lo == null) return '–';
  if (r.lo <= 0 && r.hi >= 0) return 'kein nachweisbarer Unterschied';
  const up = r.lo > 0;
  return (up === (m.better === 'höher')) ? '**v141 besser**' : '**v141 schlechter**';
}

const sets = { alle: files, Entwicklung: files.filter((f) => !isTest(f)), 'Testmenge (zurückgehalten)': files.filter(isTest) };
const out = { meta: { seiten: files.length, testmenge: sets['Testmenge (zurückgehalten)'].length, bootstrap: '2000 Ziehungen über Seiten, Perzentil, Seed 7', netz: B.meta?.config?.NETWORK }, sets: {} };
const md = ['# Gepaarter Vergleich v140 ↔ v141 (je Seite)', '',
  `${files.length} Seiten, die beide Versionen ohne Abbruch durchlaufen haben; Netz: ${out.meta.netz}. ` +
  'Intervalle: 95-%-Bootstrap über Seiten (2000 Ziehungen). Liegt 0 im Intervall der Differenz, ist kein Unterschied nachweisbar.',
  'Die **Testmenge** (30 % der Seiten, fest über einen Hash des Dateinamens) wurde ab dem 8.12.2026 nicht mehr zur Entwicklung verwendet; sie ist der aussagekräftigere Teil (studie/PRAEREGISTRIERUNG.md).', ''];
for (const [name, sub] of Object.entries(sets)) {
  md.push(`## ${name} (n = ${sub.length} Seiten)`, '', '| Kennzahl | v140 | v141 | Differenz [95-%-Intervall] | Ergebnis |', '| --- | ---: | ---: | --- | --- |');
  out.sets[name] = {};
  for (const m of METRICS) {
    const r = pairedBoot(sub, m);
    out.sets[name][m.key] = r;
    md.push(`| ${m.name} | ${fmt(m, r.v140)} | ${fmt(m, r.v141)} | ${fmtD(m, r.diff)} [${fmtD(m, r.lo)}; ${fmtD(m, r.hi)}] | ${verdict(m, r)} |`);
  }
  md.push('');
}
// ── Sensitivitätsanalyse (nachträglich, nicht präregistriert) ─────────────────────────────
// 1) Holm-Korrektur über die gerichteten Hypothesen H1, H3, H4, H5: einseitiger Bootstrap-p-Wert =
//    Anteil der Ziehungen, in denen die Differenz die Grenze NICHT unterschreitet.
// 2) H6 als Äquivalenztest (TOST, α = 5 %): kleinste Grenze ±δ, innerhalb der das 90-%-Intervall liegt.
const HYP = [
  { h: 'H1', key: 'ueberschrieben', grenze: 0 },
  { h: 'H3', key: 'neu', grenze: 0.5 },
  { h: 'H4', key: 'neuAA', grenze: 0.05 },
  { h: 'H5', key: 'deltaAA', grenze: 0 },
];
const q = (arr, p) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(p * arr.length)))];
md.push('## Sensitivitätsanalyse (nachträglich, nicht präregistriert)', '',
  'Holm-Korrektur über die vier gerichteten Hypothesen (einseitiger Bootstrap-p-Wert: Anteil der Ziehungen, in denen die Differenz die Grenze nicht unterschreitet; Auflösung 1/2000). ' +
  'H6 als Äquivalenztest (TOST, α = 5 %): kleinste Grenze ±δ, die das 90-%-Intervall einschließt. Diese Auswertung ersetzt die präregistrierten Urteile nicht.', '');
out.sensitivitaet = {};
for (const name of ['Testmenge (zurückgehalten)', 'alle']) {
  const sub = sets[name];
  const rows = HYP.map((x) => {
    const m = METRICS.find((k) => k.key === x.key);
    const r = pairedBoot(sub, m);
    const p = Math.max(r.diffs.filter((d) => d >= x.grenze).length / r.diffs.length, 1 / (2 * r.diffs.length));
    return { ...x, name: m.name, p };
  });
  const order = [...rows].sort((u, v) => u.p - v.p);
  let maxAdj = 0;
  order.forEach((x, i) => { maxAdj = Math.max(maxAdj, Math.min(1, x.p * (order.length - i))); x.pHolm = maxAdj; });
  const rs = pairedBoot(sub, METRICS.find((k) => k.key === 'recall_streng'));
  const d = rs.diffs;
  const delta = Math.max(Math.abs(q(d, 0.05)), Math.abs(q(d, 0.95)));
  out.sensitivitaet[name] = { holm: rows.map(({ h, p, pHolm }) => ({ h, p, pHolm })), h6_delta_min: delta };
  md.push(`### ${name} (n = ${sub.length})`, '', '| Hypothese | Grenze | p einseitig | p nach Holm | bei α = 5 % |', '| --- | ---: | ---: | ---: | --- |');
  for (const x of rows) md.push(`| ${x.h} ${x.name} | ${x.grenze} | ${x.p.toFixed(4)} | ${x.pHolm.toFixed(4)} | ${x.pHolm < 0.05 ? 'bestätigt' : 'nicht bestätigt'} |`);
  md.push('', `H6 (Recall streng) äquivalent ab einer Grenze von **±${(100 * delta).toFixed(2)} Prozentpunkten** (90-%-Intervall ${(100 * q(d, 0.05)).toFixed(2)} bis ${(100 * q(d, 0.95)).toFixed(2)} P.).`, '');
}

// ── Laufzeit ──────────────────────────────────────────────────────────────────────────────
const pctl = (v, p) => { const s = [...v].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
const perfRows = (map) => files.map((f) => map.get(f)).filter((x) => x.perfTask != null);
if (perfRows(b).length) {
  const ms = (x) => (x == null ? '–' : Math.round(x) + ' ms');
  const extraLoad = (m) => perfRows(m).filter((r) => r.perfBase != null).map((r) => r.perfTask - r.perfBase);
  md.push('## Laufzeit (Hauptthread)', '',
    `Hauptthread-Zeit (Chrome DevTools: TaskDuration) im Fenster Injektion + ${B.meta?.config?.SETTLE_MS || 2500} ms. Zusatzlast = dieses Fenster minus dasselbe Fenster vorher ohne Skript (jede 5. Seite, fest über Hash). ` +
    'Seiten laufen parallel; absolute Werte hängen vom Runner ab, der Vergleich der Versionen nicht.', '',
    '| | v140 | v141 |', '| --- | ---: | ---: |');
  const row = (label, fn) => md.push(`| ${label} | ${fn(a)} | ${fn(b)} |`);
  row('Seiten mit Messung', (m) => perfRows(m).length);
  row('synchrone Laufzeit beim Start, Median / 95. Perzentil', (m) => ms(pctl(perfRows(m).map((r) => r.perfSync), 0.5)) + ' / ' + ms(pctl(perfRows(m).map((r) => r.perfSync), 0.95)));
  row('Hauptthread im Fenster, Median / 95. Perzentil', (m) => ms(pctl(perfRows(m).map((r) => r.perfTask), 0.5)) + ' / ' + ms(pctl(perfRows(m).map((r) => r.perfTask), 0.95)));
  row(`Zusatzlast durch das Skript, Median / 95. Perzentil (n = ${extraLoad(b).length})`, (m) => ms(pctl(extraLoad(m), 0.5)) + ' / ' + ms(pctl(extraLoad(m), 0.95)));
  md.push('');
  out.laufzeit = { v140_zusatz_median: pctl(extraLoad(a), 0.5), v141_zusatz_median: pctl(extraLoad(b), 0.5), v141_zusatz_p95: pctl(extraLoad(b), 0.95) };
}
writeFileSync(path.join(ROOT, 'results', 'PAIRED.md'), md.join('\n'));
writeFileSync(path.join(ROOT, 'results', 'paired.json'), JSON.stringify(out, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n' + md.join('\n') + '\n');
console.log(md.join('\n'));
