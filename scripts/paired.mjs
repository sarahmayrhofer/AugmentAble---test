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
    ueberschrieben: p.overwritten.length,
    warntext: p.warnTitles.length,
    // neu = nachher, aber nicht vorher; ohne Aufrücker AA→AAA (vorher color-contrast, jetzt nur noch color-contrast-enhanced = Verbesserung)
    neu: (() => { const bk = new Set(p.before.map((n) => n.rule + '|' + n.evalId)); return p.after.filter((n) => (!n.evalId || !bk.has(n.rule + '|' + n.evalId)) && !(n.rule === 'color-contrast-enhanced' && n.evalId && bk.has('color-contrast|' + n.evalId))).length; })(),
    neuAA: (() => { const bk = new Set(p.before.map((n) => n.rule + '|' + n.evalId)); return p.after.filter((n) => n.rule === 'color-contrast' && (!n.evalId || !bk.has(n.rule + '|' + n.evalId))).length; })(),
    delta: p.after.length - p.before.length,
    // nur WCAG A/AA (ohne AAA-Regel und ohne best-practice), damit Aufrücker AA→AAA nicht als Verschlechterung zählen
    deltaAA: p.after.filter((n) => !AAA.has(n.rule)).length - p.before.filter((n) => !AAA.has(n.rule)).length,
    panel: (p.panel || []).length,
  };
}
const ok = (r) => new Map(r.pages.filter((p) => !p.failed).map((p) => [p.file, perPage(p)]));
const a = ok(A), b = ok(B);
const files = [...a.keys()].filter((f) => b.has(f)).sort();

// Kennzahl = Funktion über eine Menge von Seiten (Quotient oder Summe)
const METRICS = [
  { key: 'recall', name: 'Recall (axe), annotierte Verstöße', fmt: 'pct', f: (rows) => ratio(rows, 'behoben', 'zuordenbar'), better: 'höher' },
  { key: 'recall_streng', name: 'Recall streng (nur belegte Namen)', fmt: 'pct', f: (rows) => ratio(rows, 'behobenStreng', 'zuordenbar'), better: 'höher' },
  { key: 'recall44', name: 'Recall, Zuordnung mit axe 4.4', fmt: 'pct', f: (rows) => ratio(rows, 'behoben44', 'zuordenbar44'), better: 'höher' },
  { key: 'recall44_streng', name: 'Recall streng, Zuordnung mit axe 4.4', fmt: 'pct', f: (rows) => ratio(rows, 'behoben44Streng', 'zuordenbar44'), better: 'höher' },
  { key: 'ueberschrieben', name: 'überschriebene Namen je Seite', fmt: 'num', f: (rows) => mean(rows, 'ueberschrieben'), better: 'niedriger' },
  { key: 'warntext', name: 'Warntexte in title je Seite', fmt: 'num', f: (rows) => mean(rows, 'warntext'), better: 'niedriger' },
  { key: 'neu', name: 'neue axe-Verstöße je Seite (ohne Aufrücker AA→AAA)', fmt: 'num', f: (rows) => mean(rows, 'neu'), better: 'niedriger' },
  { key: 'deltaAA', name: 'axe-Delta je Seite, nur WCAG A/AA', fmt: 'num', f: (rows) => mean(rows, 'deltaAA'), better: 'niedriger' },
  { key: 'neuAA', name: 'neue AA-Kontrastverstöße je Seite', fmt: 'num', f: (rows) => mean(rows, 'neuAA'), better: 'niedriger' },
  { key: 'delta', name: 'axe-Delta je Seite (nachher − vorher)', fmt: 'num', f: (rows) => mean(rows, 'delta'), better: 'niedriger' },
  { key: 'panel', name: 'Verstöße des Panels je Seite', fmt: 'num', f: (rows) => mean(rows, 'panel'), better: 'niedriger' },
];
function ratio(rows, num, den) { const d = rows.reduce((s, r) => s + r[den], 0); return d ? rows.reduce((s, r) => s + r[num], 0) / d : null; }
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
  return { v140: est[0], v141: est[1], diff: est[0] != null && est[1] != null ? est[1] - est[0] : null, lo, hi };
}
const fmt = (m, x) => (x == null ? '–' : m.fmt === 'pct' ? (100 * x).toFixed(1) + ' %' : x.toFixed(2));
const fmtD = (m, x) => (x == null ? '–' : (x > 0 ? '+' : '') + (m.fmt === 'pct' ? (100 * x).toFixed(1) + ' P.' : x.toFixed(2)));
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
writeFileSync(path.join(ROOT, 'results', 'PAIRED.md'), md.join('\n'));
writeFileSync(path.join(ROOT, 'results', 'paired.json'), JSON.stringify(out, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n' + md.join('\n') + '\n');
console.log(md.join('\n'));
