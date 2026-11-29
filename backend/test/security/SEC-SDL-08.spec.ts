import { readFileSync } from 'fs';
import { join } from 'path';

// SEC-SDL-08 (should): a dynamic scan (OWASP ZAP baseline) is run against the release candidate and its findings are
// triaged before the demonstration. The scan is wired in .github/workflows/security.yml; the triage is U9-04's.
const ROOT = join(__dirname, '..', '..', '..');
const security = readFileSync(join(ROOT, '.github/workflows/security.yml'), 'utf8');

describe('SEC-SDL-08 dynamic scan', () => {
  it('SEC-SDL-08 the ZAP baseline runs against the whole system started with Compose', () => {
    expect(security).toMatch(/zap-baseline:/);
    expect(security).toMatch(/docker compose up --build -d --wait/);
    expect(security).toMatch(/uses: zaproxy\/action-baseline@[0-9a-f]{40}/); // pinned to a commit
    expect(security).toMatch(/target: "http:\/\/localhost:8080"/);
  });

  it('SEC-SDL-08 it can be started on demand for a release candidate', () => {
    expect(security).toMatch(/workflow_dispatch:/);
    expect(security).toMatch(/zap:\s*\{\s*description:/);
  });

  // U9-04: the scan of the release candidate and its triage are kept in docs/security/. The test cannot judge a verdict,
  // but it keeps the record whole: every rule the scan raised has a row with a verdict, and nothing failed.
  const triage = readFileSync(join(ROOT, 'docs/security/zap-baseline.md'), 'utf8');
  const report = JSON.parse(readFileSync(join(ROOT, 'docs/security/zap/baseline-2026-11-29.json'), 'utf8')) as {
    site: { alerts: { pluginid: string; name: string }[] }[];
  };
  const alerts = report.site.flatMap((s) => s.alerts);

  it("SEC-SDL-08 the findings of the release candidate's scan are triaged in the repository (U9-04)", () => {
    expect(alerts.length).toBeGreaterThan(0);
    for (const a of alerts) {
      const row = triage.split('\n').find((l) => l.startsWith('| ') && l.includes(a.pluginid));
      expect({ rule: a.pluginid, name: a.name, triaged: !!row }).toEqual({ rule: a.pluginid, name: a.name, triaged: true });
      expect(row).toMatch(/\*\*(Accepted|False positive|Informational|Fixed)\*\*/);
    }
  });

  it('SEC-SDL-08 the scan failed no rule and reached the API', () => {
    expect(triage).toMatch(/\| Baseline \(72 URLs\) \| 0 \|/);
    expect(triage).toMatch(/\| API, passive \(305 URLs\) \| 0 \|/);
  });
});
