import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { runInNewContext } from 'vm';

// U9-09: the demonstration data (scripts/demo/) is invented, stays inside the limits of the system, and carries no secret. The seed itself
// runs against a whole system (scripts/demo/seed.sh); these tests keep its data file and its repository hygiene honest.
const ROOT = resolve(__dirname, '..', '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
type Person = { key: string; email: string; phone: string; kyc: string; pro?: boolean };
type Listing = { seller: string; cat: string; format: string; title: string; price: number; shape: string; soon?: boolean; ended?: boolean; long?: boolean };
const ctx: Record<string, unknown> = {};
runInNewContext(`${read('scripts/demo/data.js')}\nthis.out = { PEOPLE, STAFF, CATEGORIES, LISTINGS, WEIGHT, CHATS };`, ctx);
const { PEOPLE, STAFF, CATEGORIES, LISTINGS, WEIGHT, CHATS } = ctx.out as {
  PEOPLE: Person[];
  STAFF: { email: string }[];
  CATEGORIES: string[][];
  LISTINGS: Listing[];
  WEIGHT: Record<string, string[]>;
  CHATS: [string, string, string[]][];
};

describe('the demonstration data', () => {
  it('FR-LST-09 no seller is given more active listings than the limit allows (10, and 50 for a Pro Seller)', () => {
    const per = new Map<string, number>();
    for (const l of LISTINGS) per.set(l.seller, (per.get(l.seller) ?? 0) + 1);
    for (const [seller, n] of per) {
      const pro = PEOPLE.find((p) => p.key === seller)?.pro === true;
      expect(n).toBeLessThanOrEqual(pro ? 50 : 10);
    }
    expect(LISTINGS.length).toBeGreaterThanOrEqual(60);
  });

  it('FR-LST-09 every listing has a seller, a category, a shape with a weight class and a unique title', () => {
    const keys = new Set(PEOPLE.map((p) => p.key));
    const cats = new Set(CATEGORIES.map((c) => c[0]));
    for (const l of LISTINGS) {
      expect(keys.has(l.seller)).toBe(true);
      expect(cats.has(l.cat)).toBe(true);
      expect(WEIGHT[l.shape]).toBeDefined();
      expect(l.price).toBeGreaterThan(0);
    }
    expect(new Set(LISTINGS.map((l) => l.title)).size).toBe(LISTINGS.length);
    for (const [buyer, prefix] of CHATS) {
      expect(keys.has(buyer)).toBe(true);
      expect(LISTINGS.some((l) => l.title.startsWith(prefix))).toBe(true);
    }
  });

  it('FR-AUC-01 the demonstration holds auctions that are live, ending in minutes, closed and long', () => {
    const auctions = LISTINGS.filter((l) => l.format === 'auction');
    expect(auctions.length).toBeGreaterThanOrEqual(10);
    expect(auctions.some((l) => l.soon)).toBe(true);
    expect(auctions.some((l) => l.ended)).toBe(true);
    expect(auctions.some((l) => l.long)).toBe(true);
    expect(auctions.some((l) => !l.soon && !l.ended && !l.long)).toBe(true);
  });

  it('SEC-INF-04 the people are invented: reserved .test addresses, one numbering of phone numbers, no real data', () => {
    for (const p of [...PEOPLE, ...STAFF]) expect(p.email).toMatch(/^[a-z0-9]+@trustbazaar\.test$/);
    for (const p of PEOPLE) expect(p.phone).toMatch(/^\+880170000\d{4}$/);
    expect(new Set(PEOPLE.map((p) => p.phone)).size).toBe(PEOPLE.length);
    expect(new Set(PEOPLE.map((p) => p.email)).size).toBe(PEOPLE.length);
    expect(PEOPLE.filter((p) => p.kyc === 'queue').length).toBeGreaterThanOrEqual(3);
    expect(STAFF.filter((s) => (s as { role?: string }).role === 'operator').length).toBeGreaterThanOrEqual(2); // four eyes needs two operators
  });

  it('SEC-DAT-05 no password, key or setup secret is written in the demonstration files or the guide, and the generated guide is kept out of git', () => {
    for (const f of ['scripts/demo/data.js', 'scripts/demo/seed.js', 'scripts/demo/seed.sh', 'docs/demo/GUIDE.md']) {
      const text = read(f);
      expect(text).not.toMatch(/(?:password|secret|passwd)\s*[:=]\s*['"`][^'"`$]{6,}['"`]/i);
      expect(text).not.toMatch(/\b[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}\b/); // a password in the seed's own format
    }
    const ignore = read('.gitignore');
    expect(ignore).toMatch(/^demo-guide\*?\.local\.md$/m); // the pattern demo-guide*.local.md also covers the guides of a test copy
    expect(ignore).toMatch(/^demo-script\*?\.local\.md$/m); // the filled demonstration script holds the passwords too
    expect(ignore).toMatch(/^\.demo-secret$/m);
    expect(existsSync(join(ROOT, 'trustbazaar-demo-credentials.txt'))).toBe(false);
    expect(existsSync(join(ROOT, 'demo-seed.js'))).toBe(false);
  });

  it('SEC-INF-04 the seed refuses to run outside development unless told to, and refuses a system with real accounts', () => {
    const seed = read('scripts/demo/seed.js');
    expect(seed).toMatch(/DEMO_ALLOW/);
    expect(seed).toMatch(/DEMO_FORCE/);
    expect(seed).toMatch(/NOT LIKE/);
    expect(read('scripts/demo/seed.sh')).toMatch(/openssl rand/);
  });
});
