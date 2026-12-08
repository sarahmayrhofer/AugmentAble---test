// Zugangscodes verwalten – direkt über die D1-Datenbank (nutzt den wrangler-Login, kein ADMIN_TOKEN nötig)
//   npm run code -- neu "Testperson 01"
//   npm run code -- liste
//   npm run code -- sperren AA-XXXX-XXXX-XXXX
//   npm run code -- nutzung
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const cwd = dirname(fileURLToPath(import.meta.url));
const sqlStr = (s) => "'" + String(s).replace(/'/g, "''") + "'";

function d1(sql) {
  const out = execSync(`npx wrangler d1 execute augmentable --remote --json --command ${JSON.stringify(sql)}`, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: true,
  });
  const parsed = JSON.parse(out);
  return (parsed[0] && parsed[0].results) || [];
}

function newCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const s = [...randomBytes(12)].map((b) => a[b % a.length]).join('');
  return `AA-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'neu') {
  const code = newCode();
  const label = (arg || '').slice(0, 100);
  d1(`INSERT INTO codes (code, label, active, created) VALUES (${sqlStr(code)}, ${sqlStr(label)}, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))`);
  console.log(`\nNeuer Zugangscode für "${label}":  ${code}\n`);
} else if (cmd === 'liste') {
  console.table(d1('SELECT code, label, active, created FROM codes ORDER BY created'));
} else if (cmd === 'sperren' && arg) {
  d1(`UPDATE codes SET active = 0 WHERE code = ${sqlStr(arg.trim().toUpperCase())}`);
  console.log(`Gesperrt: ${arg}`);
} else if (cmd === 'nutzung') {
  console.table(d1('SELECT u.day, c.label, u.requests AS anfragen, u.upstream AS modellaufrufe FROM usage u LEFT JOIN codes c ON c.code = u.code ORDER BY u.day DESC LIMIT 100'));
} else {
  console.log('Befehle:\n  npm run code -- neu "Testperson 01"\n  npm run code -- liste\n  npm run code -- sperren AA-XXXX-XXXX-XXXX\n  npm run code -- nutzung');
}
