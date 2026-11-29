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
  if (kind === 'live') return all; // a line marker, handled below
  if (kind === 'site') return site;
  if (kind === 'practice') return /-test\./.test(site) ? '> **PRACTICE COPY.** This file and the website address in it belong to a rehearsal copy of the demonstration site. Nothing you do here touches the real demonstration site. Everything is invented. The copy is reset from time to time, and then the links in an old file stop working: always use the newest file.' : '';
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
const practiceEdition = /-test\./.test(site);
// {{live}} lines are for the person who presents (the sentences to say); {{practice-only}} lines are for the person who rehearses. "Point at" becomes "You will see" when practising.
const lineMarked = (txt) => txt.split('\n').filter((l) => !(practiceEdition ? l.startsWith('{{live}}') : l.startsWith('{{practice-only}}'))).map((l) => l.replace(/^\{\{(live|practice-only)\}\}/, '')).join('\n');
const marked = practiceEdition ? lineMarked(text).replace(/\*\*Point at:\*\*/g, '**You will see:**').replace(/\*\*Say:\*\* "[^"]*"\s*/g, '').replace(/^(\d+\. )Say: "[^"]*"\s*/gm, '$1') : lineMarked(text);
const final = practiceEdition ? marked.replace(/## Right before you start[\s\S]*$/, '## Practising again\n\nEach feature can be done once on a given copy of the practice site, because it uses up an order, a case or an auction. When you have used something up, ask Nihal to reset the practice site (about five minutes) and send you the newest file and PDF: the links in the old ones stop working after a reset.\n') : marked;
if (fail.length) { console.error('could not fill:\n  ' + [...new Set(fail)].join('\n  ') + '\n(run the seed again with the current scripts/demo/seed.js)'); process.exit(1); }
fs.writeFileSync(out, final, { mode: 0o600 });
console.log(`written ${path.relative(root, out)} (${final.length} characters, ${[...final.matchAll(/https?:\/\/\S+/g)].length} links); it holds passwords: do not commit it`);
