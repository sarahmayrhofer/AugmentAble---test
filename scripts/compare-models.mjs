// Modellvergleich auf VizWiz: liest results/modelle/<modell>.json (je ein vizwiz_summary.json pro
// Modell, erzeugt im Workflow „Modellvergleich“) und schreibt eine Tabelle mit 95-%-Intervallen.
// Entscheidungshilfe für die Ersatzmodell-Liste in userscript/augmentable.user.js.
import { readdirSync, readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const DIR = path.resolve('results', 'modelle');
if (!existsSync(DIR)) { console.error('✗ results/modelle fehlt'); process.exit(1); }
const rows = [];
for (const f of readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()) {
  const { summary: s, items } = JSON.parse(readFileSync(path.join(DIR, f), 'utf8'));
  const ok = items.filter((i) => i.alt);
  const problems = ok.filter((i) => /\boption\s*\d|\*\*|^here(?:'s| is| are)\b/im.test(i.alt)).length;
  rows.push({ model: f.replace(/\.json$/, '').replace('__', '/'), s, problems, nOk: ok.length });
}
const f3 = (x) => (x == null ? '–' : x.toFixed(3));
const ci = (s, k) => (s.ci95 && s.ci95[k] ? ` [${f3(s.ci95[k][0])}; ${f3(s.ci95[k][1])}]` : '');
const md = [
  '# Modellvergleich auf VizWiz',
  '',
  'Gleiche Stichprobe für alle Modelle; Ähnlichkeit = SBERT-Kosinus zu 5 menschlichen Beschreibungen; in eckigen Klammern 95-%-Bootstrap-Intervall.',
  'Ein Modell ist als Ersatz geeignet, wenn es (fast) alle Bilder beschreibt, keine Vorschlagslisten/Markdown liefert und sein Intervall das des Standardmodells überlappt.',
  '',
  '| Modell | beschrieben | Ähnlichkeit (Mittel) | KI − Mensch | CIDEr-D (Mensch) | Länge Median | > 125 Zeichen | „Image of …“ | Listen/Markdown | deutsch auf de-Seite |',
  '| --- | :---: | --- | --- | --- | :---: | :---: | :---: | :---: | :---: |',
  ...rows.map(({ model, s, problems }) => `| ${model} | ${s.beschrieben}/${s.n} | ${f3(s.sim_mean)}${ci(s, 'sim_mean')} | ${f3(s.ki_minus_mensch)}${ci(s, 'ki_minus_mensch')} | ${f3(s.cider)}${ci(s, 'cider')} (${f3(s.cider_human)}) | ${s.laenge_median ?? '–'} | ${s.ueber_125_zeichen} | ${s.beginnt_mit_image_of} | ${problems} | ${s.de_deutsch}/${s.de_n} |`),
  '',
  rows.length ? `Menschliche Obergrenze (gleich für alle): ${f3(rows[0].s.human_ceiling)}${ci(rows[0].s, 'human_ceiling')}` : '',
  '',
].join('\n');
writeFileSync(path.join(DIR, 'VERGLEICH.md'), md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
console.log(md);
