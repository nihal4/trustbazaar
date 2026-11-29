// What the seed wrote in its guide (scripts/demo/seed.sh -> demo-guide*.local.md, never in git): the accounts, the staff keys and one link per scenario.
// The live tests read it, so no password or key is ever written into the code or into the repository.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const GUIDE = process.env.DEMO_GUIDE ?? resolve(here, '../../../demo-guide.local.md');

export interface Member {
  name: string;
  role: string;
  phone: string;
  email: string;
  password: string;
}
export interface Staff {
  role: string;
  email: string;
  password: string;
  totpSecret: string;
}
export interface Scenario {
  who: string;
  what: string;
  path: string;
}

const cells = (line: string) => line.split('|').map((c) => c.trim().replace(/`/g, ''));

export function readGuide() {
  if (!existsSync(GUIDE)) throw new Error(`no guide at ${GUIDE}: run scripts/demo/seed.sh, or set DEMO_GUIDE`);
  const rows = readFileSync(GUIDE, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .map(cells);
  const code = /^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/;
  const members: Member[] = rows
    .filter((c) => /^01\d{9}$/.test(c[3] ?? '') && code.test(c[5] ?? ''))
    .map((c) => ({ name: c[1], role: c[2], phone: c[3], email: c[4], password: c[5] }));
  const staff: Staff[] = rows
    .filter((c) => /^[A-Z2-7]{32}$/.test(c[4] ?? '') && code.test(c[3] ?? ''))
    .map((c) => ({ role: c[1], email: c[2], password: c[3], totpSecret: c[4] }));
  const scenarios: Scenario[] = rows
    .filter((c) => /^https?:\/\/[^/]+\/orders\//.test(c[3] ?? ''))
    .map((c) => ({ who: c[1], what: c[2], path: new URL(c[3]).pathname }));
  const listings = [...readFileSync(GUIDE, 'utf8').matchAll(/^- (.+): (https?:\/\/\S+\/listings\/[0-9a-f-]{36})$/gm)].map((m) => ({
    title: m[1],
    path: new URL(m[2]).pathname,
  }));
  return { members, staff, scenarios, listings };
}

export const guide = readGuide();
export const member = (name: string): Member => {
  const m = guide.members.find((x) => x.name === name);
  if (!m) throw new Error(`no member ${name} in the guide`);
  return m;
};
export const staffOf = (email: string): Staff => {
  const s = guide.staff.find((x) => x.email === email);
  if (!s) throw new Error(`no staff ${email} in the guide`);
  return s;
};
/** The scenario of `who` whose description starts with `what`. */
export const scenario = (who: string, what: string): string => {
  const s = guide.scenarios.find((x) => x.who === who && x.what.startsWith(what));
  if (!s) throw new Error(`no scenario ${who}: ${what}`);
  return s.path;
};
/** The path of a listing of the guide whose title starts with `prefix`. */
export const listingPath = (prefix: string): string => {
  const l = guide.listings.find((x) => x.title.startsWith(prefix));
  if (!l) throw new Error(`no listing ${prefix} in the guide`);
  return l.path;
};
