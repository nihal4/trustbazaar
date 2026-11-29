import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

// SEC-GEN-01: an ASVS 5.0 Level 2 checklist is kept in the repository, one row for each requirement: met, not applicable
// or deviated, with the reason (docs/security/asvs-5.0-level2.md; U9-04). It cannot show that a "met" row is true, but it
// can keep the file whole: all rows are there, none is empty, and every file it names exists.
const ROOT = join(__dirname, '..', '..', '..');
const file = readFileSync(join(ROOT, 'docs/security/asvs-5.0-level2.md'), 'utf8');
const STATUS = ['met', 'not applicable', 'deviated'];

// | V1.1.1 | 2 | requirement text | met | evidence |
const rows = file
  .split('\n')
  .filter((l) => /^\| V\d+\.\d+\.\d+ \|/.test(l))
  .map((l) => l.split(/(?<!\\)\|/).map((c) => c.trim()))
  .filter((c) => c.length >= 7)
  .map((c) => ({ id: c[1], level: c[2], text: c[3], status: c[4], reason: c[5] }));

// ASVS 5.0.0 has this many Level 1 and Level 2 requirements in each chapter (counted from its published JSON)
const PER_CHAPTER: Record<string, number> = {
  V1: 27,
  V2: 11,
  V3: 19,
  V4: 10,
  V5: 9,
  V6: 35,
  V7: 18,
  V8: 7,
  V9: 7,
  V10: 29,
  V11: 14,
  V12: 9,
  V13: 13,
  V14: 9,
  V15: 13,
  V16: 16,
  V17: 7,
};

describe('SEC-GEN-01 the ASVS 5.0 Level 2 checklist', () => {
  it('SEC-GEN-01 has one row for each of the 253 Level 1 and Level 2 requirements, no more and no fewer', () => {
    expect(rows).toHaveLength(253);
    expect(new Set(rows.map((r) => r.id)).size).toBe(253);
    for (const [chapter, n] of Object.entries(PER_CHAPTER)) {
      expect(rows.filter((r) => r.id.startsWith(`${chapter}.`))).toHaveLength(n);
    }
    expect(rows.every((r) => r.level === '1' || r.level === '2')).toBe(true);
  });

  it('SEC-GEN-01 every row says met, not applicable or deviated, and gives its evidence or reason', () => {
    for (const r of rows) {
      expect(STATUS).toContain(r.status);
      expect(r.reason.length).toBeGreaterThanOrEqual(8);
      expect(r.text.length).toBeGreaterThan(20);
    }
  });

  it('SEC-GEN-01 every repository file a row names exists', () => {
    const roots = /^(backend|frontend|docs|scripts|\.github)\//;
    const top = new Set(['BUILDING.md', 'SECURITY.md', 'audit-exceptions.json', 'prod.env.example', 'docker-compose.yml', 'docker-compose.prod.yml']);
    const missing: string[] = [];
    for (const r of rows) {
      for (const [, p] of r.reason.matchAll(/`([^`\s]+)`/g)) {
        if ((roots.test(p) || top.has(p)) && !p.includes('*') && !p.includes('<') && !existsSync(join(ROOT, p))) missing.push(`${r.id}: ${p}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('SEC-GEN-01 the chapters about OAuth and WebRTC are not applicable, as the design says', () => {
    for (const r of rows.filter((x) => /^V(10|17)\./.test(x.id))) expect(r.status).toBe('not applicable');
  });

  it('SEC-GEN-01 the summary and the table of deviations agree with the rows', () => {
    const count = (s: string) => rows.filter((r) => r.status === s).length;
    expect(file).toContain(`**Summary:** 253 requirements: ${count('met')} met, ${count('not applicable')} not applicable, ${count('deviated')} deviated.`);
    const deviations = file.slice(file.indexOf('## Deviations'));
    const listed = [...deviations.matchAll(/^\| (V\d+\.\d+\.\d+) \|/gm)].map((m) => m[1]);
    expect(listed).toEqual(rows.filter((r) => r.status === 'deviated').map((r) => r.id));
  });
});
