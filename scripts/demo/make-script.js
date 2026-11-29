#!/usr/bin/env node
// Fills docs/demo/DEMO-SCRIPT.md with the accounts, passwords and links of the seed's guide and writes demo-script.local.md (not in git: it holds passwords).
//   node scripts/demo/make-script.js [guide.md] [out.md]       defaults: demo-guide.local.md  demo-script.local.md
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const guidePath = process.argv[2] || path.join(root, 'demo-guide.local.md');
const out = process.argv[3] || path.join(root, 'demo-script.local.md');
if (!fs.existsSync(guidePath)) { console.error(`no guide at ${guidePath}: run scripts/demo/seed.sh and copy demo-guide.local.md here`); process.exit(1); }
const guide = fs.readFileSync(guidePath, 'utf8');
const rows = guide.split('\n').filter((l) => l.startsWith('|')).map((l) => l.split('|').map((c) => c.trim().replace(/`/g, '')));
const code = /^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/;
const members = rows.filter((c) => /^01\d{9}$/.test(c[3] || '') && code.test(c[5] || '')).map((c) => ({ name: c[1], phone: c[3], email: c[4], pw: c[5] }));
const staff = rows.filter((c) => /^[A-Z2-7]{32}$/.test(c[4] || '') && code.test(c[3] || '')).map((c) => ({ email: c[2], pw: c[3], key: c[4] }));
const scen = rows.filter((c) => /^https?:\/\/[^/]+\/orders\//.test(c[3] || '')).map((c) => ({ who: c[1], what: c[2], url: c[3] }));
const listings = [...guide.matchAll(/^- (.+): (https?:\/\/\S+\/listings\/[0-9a-f-]{36})$/gm)].map((m) => ({ title: m[1], url: m[2] }));
const site = new URL(scen[0].url).origin;
const fail = [];
const get = (list, f, what) => { const x = list.find(f); if (!x) fail.push(what); return x; };
const text = fs.readFileSync(path.join(root, 'docs', 'demo', 'DEMO-SCRIPT.md'), 'utf8').replace(/\{\{(\w+)(?:\|([^}]*))?\}\}/g, (all, kind, arg = '') => {
  const [a, b] = arg.split('|');
  if (kind === 'site') return site;
  if (kind === 'phone') return get(members, (m) => m.name === a, `member ${a}`)?.phone ?? all;
  if (kind === 'email') return get(members, (m) => m.name === a, `member ${a}`)?.email ?? all;
  if (kind === 'pw') return get(members, (m) => m.name === a, `member ${a}`)?.pw ?? all;
  if (kind === 'staffpw') return get(staff, (s) => s.email === a, `staff ${a}`)?.pw ?? all;
  if (kind === 'key') return get(staff, (s) => s.email === a, `staff ${a}`)?.key ?? all;
  if (kind === 'game') return get(listings, (l) => l.title.startsWith(a), `game listing ${a}`)?.url ?? all;
  if (kind === 'order') return get(scen, (s) => s.who === a && s.what.startsWith(b), `order ${a}: ${b}`)?.url ?? all;
  fail.push(`unknown token ${all}`);
  return all;
});
if (fail.length) { console.error('could not fill:\n  ' + [...new Set(fail)].join('\n  ') + '\n(run the seed again with the current scripts/demo/seed.js)'); process.exit(1); }
fs.writeFileSync(out, text, { mode: 0o600 });
console.log(`written ${path.relative(root, out)} (${text.length} characters, ${[...text.matchAll(/https?:\/\/\S+/g)].length} links); it holds passwords: do not commit it`);
