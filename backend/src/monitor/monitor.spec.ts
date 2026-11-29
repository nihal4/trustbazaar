import { AlertBook, REMINDER_MS } from './alerts';
import { loadMonitorConfig } from './config';
import { snapshotFrom, type Snapshot } from './history';
import { describe as describeEvent, MAX_PER_HOUR, Notifier, type MailOut } from './notifier';
import { parseMetrics } from './parse';
import { DEFAULTS, evaluate, hourlyBaseline, increase } from './rules';
import { buildStatus, renderHtml, STATUS_HEADERS } from './status';

// U9-11. The rules are pure functions of the history, so each is tested with a history made up here: one look every 30 seconds.
const STEP = 30_000;
const HOUR = 3600_000;
const T0 = Date.UTC(2026, 10, 29, 0, 0, 0);
const base = (t: number): Snapshot => ({
  t,
  web: true,
  live: true,
  ready: true,
  metrics: true,
  signin: 0,
  otp: 0,
  chain: 0,
  webhook: 0,
  escrow: 0,
  req: 0,
  req5xx: 0,
  kyc: {},
  outboxOldest: {},
  jobFailed: {},
  jobFailures: {},
});
/** `looks` snapshots ending at `end`, each built by `f(i, snapshot)`. */
const history = (looks: number, end: number, f: (i: number, s: Snapshot) => void = () => undefined): Snapshot[] =>
  Array.from({ length: looks }, (_, i) => {
    const s = base(end - (looks - 1 - i) * STEP);
    f(i, s);
    return s;
  });
const keys = (h: Snapshot[], now: number) =>
  evaluate(h, now, DEFAULTS)
    .map((f) => f.key)
    .sort();

describe('metrics are read back', () => {
  it('NFR-OBS-03 the Prometheus text of the backend is parsed, with labels and without comments', () => {
    const s = parseMetrics(
      '# HELP x y\n# TYPE x counter\ntb_http_requests_total{method="GET",route="/api/v1/a/:id",status="5xx"} 12\ntb_websocket_connections 3\nbad line\n',
    );
    expect(s).toEqual([
      { name: 'tb_http_requests_total', labels: { method: 'GET', route: '/api/v1/a/:id', status: '5xx' }, value: 12 },
      { name: 'tb_websocket_connections', labels: {}, value: 3 },
    ]);
  });

  it('NFR-OBS-03 a snapshot sums the counters the rules read, and splits the 5xx requests', () => {
    const s = snapshotFrom(1, {
      web: true,
      live: true,
      ready: true,
      samples: parseMetrics(
        'tb_http_requests_total{status="2xx"} 90\ntb_http_requests_total{status="5xx"} 10\ntb_signin_failures_total{kind="password"} 4\ntb_signin_failures_total{kind="otp"} 1\ntb_kyc_views_total{staff="s1"} 7\ntb_outbox_oldest_seconds{outbox="orders"} 12',
      ),
    });
    expect(s).toMatchObject({ req: 100, req5xx: 10, signin: 5, kyc: { s1: 7 }, outboxOldest: { orders: 12 }, metrics: true });
    expect(snapshotFrom(1, { web: true, live: true, ready: true, samples: null }).metrics).toBe(false);
  });
});

describe('is it up', () => {
  const now = T0 + 2 * HOUR;
  it('NFR-OBS-01 one failed look is not an alert, two in a row (a minute) are', () => {
    const one = history(20, now, (i, s) => {
      if (i === 19) s.live = s.ready = false;
    });
    expect(keys(one, now)).toEqual([]);
    const two = history(20, now, (i, s) => {
      if (i >= 18) s.live = s.ready = false;
    });
    expect(keys(two, now)).toEqual(['app-down']);
  });

  it('NFR-OBS-01 a backend that answers but reports no database is "not ready", not "down"', () => {
    const h = history(20, now, (i, s) => {
      if (i >= 18) s.ready = false;
    });
    expect(keys(h, now)).toEqual(['app-not-ready']);
    expect(evaluate(h, now)[0]).toMatchObject({ severity: 'critical', outage: true });
  });

  it('NFR-OBS-01 a stopped website is its own alert', () => {
    expect(
      keys(
        history(20, now, (i, s) => {
          if (i >= 18) s.web = false;
        }),
        now,
      ),
    ).toEqual(['web-down']);
  });

  it('NFR-OBS-03 unreadable metrics on a live backend are a warning, and the metric rules wait', () => {
    const h = history(20, now, (i, s) => {
      if (i >= 18) {
        s.metrics = false;
        s.signin = 0;
      }
    });
    expect(evaluate(h, now)).toMatchObject([{ key: 'metrics-down', severity: 'warning' }]);
  });
});

describe('the alerts of SEC-LOG-05', () => {
  const now = T0 + 26 * HOUR;
  const day = 26 * 120; // looks in 26 hours
  /** a counter that grows by `perHour` before the last hour and by `lastHour` in it */
  const growing = (field: 'signin' | 'otp', perHour: number, lastHour: number) =>
    history(day, now, (i, s) => {
      const hours = (i * STEP) / HOUR;
      const lastStart = 25;
      s[field] = hours <= lastStart ? perHour * hours : perHour * lastStart + lastHour * (hours - lastStart);
    });

  it('SEC-LOG-05 a spike in failed sign-ins: more than 5 times the hourly average, and at least 20', () => {
    expect(keys(growing('signin', 4, 60), now)).toContain('signin-spike');
    expect(keys(growing('signin', 4, 18), now)).not.toContain('signin-spike'); // under the floor
    expect(keys(growing('signin', 40, 150), now)).not.toContain('signin-spike'); // a busy day, 3.75 times
    expect(keys(growing('signin', 0, 25), now)).toContain('signin-spike'); // a quiet system with 25 in an hour
  });

  it('SEC-LOG-05 OTP volume above 3 times the hourly average, and at least 30', () => {
    expect(keys(growing('otp', 10, 45), now)).toContain('otp-spike');
    expect(keys(growing('otp', 10, 25), now)).not.toContain('otp-spike');
  });

  it('SEC-LOG-05 one staff member viewing more than 20 identity pictures in an hour', () => {
    const h = history(120, now, (i, s) => {
      s.kyc = { 'staff-a': i * 0.3, 'staff-b': i * 0.05 };
    });
    const found = evaluate(h, now).filter((f) => f.key.startsWith('kyc-views'));
    expect(found.map((f) => f.key)).toEqual(['kyc-views:staff-a']);
    expect(found[0].detail).toContain('staff-a');
  });

  it('SEC-LOG-05 any break in the audit chain, and any rejected escrow transition, at once', () => {
    const h = history(40, now, (i, s) => {
      if (i >= 30) {
        s.chain = 1;
        s.escrow = 2;
      }
    });
    expect(keys(h, now)).toEqual(['audit-chain', 'escrow-rejected']);
    expect(evaluate(h, now).every((f) => f.severity === 'critical')).toBe(true);
  });

  it('SEC-LOG-05 repeated webhook signature failures: three in ten minutes', () => {
    expect(
      keys(
        history(40, now, (i, s) => {
          s.webhook = i >= 30 ? 3 : 0;
        }),
        now,
      ),
    ).toContain('webhook-signature');
    expect(
      keys(
        history(40, now, (i, s) => {
          s.webhook = i >= 30 ? 2 : 0;
        }),
        now,
      ),
    ).not.toContain('webhook-signature');
  });

  it('SEC-LOG-05 an outbox older than 5 minutes for two looks, and a job that fails three times in an hour and failed last', () => {
    const stuck = history(10, now, (i, s) => {
      s.outboxOldest = { orders: i >= 8 ? 400 : 0 };
    });
    expect(keys(stuck, now)).toEqual(['outbox:orders']);
    const blip = history(10, now, (i, s) => {
      s.outboxOldest = { orders: i === 9 ? 400 : 0 };
    });
    expect(keys(blip, now)).toEqual([]);
    const jobs = history(120, now, (i, s) => {
      s.jobFailed = { 'chat.send': 1 };
      s.jobFailures = { 'chat.send': Math.floor(i / 20) };
    });
    expect(keys(jobs, now)).toEqual(['job:chat.send']);
    const recovered = history(120, now, (i, s) => {
      s.jobFailed = { 'chat.send': 0 };
      s.jobFailures = { 'chat.send': Math.floor(i / 20) };
    });
    expect(keys(recovered, now)).toEqual([]);
  });

  it('NFR-OBS-03 server errors above 5% of the requests of five minutes, with at least 20 requests', () => {
    const bad = history(12, now, (i, s) => {
      s.req = i * 10;
      s.req5xx = i;
    });
    expect(keys(bad, now)).toEqual(['errors-5xx']);
    const fine = history(12, now, (i, s) => {
      s.req = i * 10;
      s.req5xx = i * 0.2;
    });
    expect(keys(fine, now)).toEqual([]);
    const quiet = history(12, now, (i, s) => {
      s.req = i;
      s.req5xx = i;
    });
    expect(keys(quiet, now)).toEqual([]);
  });

  it('SEC-LOG-05 a counter that goes back to zero (the backend restarted) is counted from zero, not as a negative change', () => {
    const h = history(10, now, (i, s) => {
      s.signin = i < 5 ? i * 10 : (i - 5) * 10;
    });
    expect(increase(h, h[0].t, (s) => s.signin)).toBe(80);
    expect(hourlyBaseline(h, now, (s) => s.signin)).toBe(0); // less than an hour before the last hour
  });

  it('SEC-LOG-05 a quiet and healthy system gives no finding at all', () => {
    expect(evaluate(history(day, now), now)).toEqual([]);
  });
});

describe('what is told, and when', () => {
  const finding = { key: 'app-down', severity: 'critical' as const, outage: true, title: 'The application does not answer', detail: 'x' };

  it('SEC-LOG-05 a finding is sent once, repeated as a reminder after six hours, and resolved after two looks without it', () => {
    const b = new AlertBook();
    expect(b.update([finding], 1000).map((e) => e.type)).toEqual(['fired']);
    expect(b.update([finding], 2000)).toEqual([]);
    expect(b.update([finding], 1000 + REMINDER_MS).map((e) => e.type)).toEqual(['reminder']);
    expect(b.update([], 1000 + REMINDER_MS + 30_000)).toEqual([]); // one look without it is not yet "resolved"
    expect(b.update([finding], 1000 + REMINDER_MS + 60_000)).toEqual([]); // and it came back: the same alert
    b.update([], 1000 + REMINDER_MS + 90_000);
    expect(b.update([], 1000 + REMINDER_MS + 120_000).map((e) => e.type)).toEqual(['resolved']);
    expect(b.active.size).toBe(0);
  });

  it('NFR-REL-06 an outage becomes an incident with its start and its end; a security finding does not', () => {
    const b = new AlertBook();
    b.update([finding, { key: 'audit-chain', severity: 'critical', title: 'chain', detail: 'y' }], 1000);
    b.update([], 31_000);
    b.update([], 61_000);
    expect(b.incidents).toEqual([{ title: 'The application does not answer', from: 1000, to: 61_000 }]);
    expect(AlertBook.from(JSON.parse(JSON.stringify(b.toJSON()))).incidents).toEqual(b.incidents);
  });

  it('SEC-LOG-05 an alert mail says what, since when, and what to read; a resolved one says so', () => {
    const e = { type: 'fired' as const, finding, since: Date.UTC(2026, 10, 29, 5, 0, 0), at: Date.UTC(2026, 10, 29, 5, 1, 0) };
    const m = describeEvent(e, 'https://status.example');
    expect(m.subject).toBe('[TrustBazaar] CRITICAL ALERT: The application does not answer');
    expect(m.text).toContain('2026-11-29T05:00:00.000Z');
    expect(m.text).toContain('Dhaka time');
    expect(m.text).toContain('https://status.example');
    expect(describeEvent({ ...e, type: 'resolved' }, '').subject).toBe('[TrustBazaar] RESOLVED: The application does not answer');
  });

  it('SEC-LOG-05 mail goes out through the account, never more than ten an hour, and a failed one is tried again', async () => {
    const sent: string[] = [];
    let fail = false;
    const mail: MailOut = {
      send: async (_to, subject) => {
        if (fail) throw new Error('smtp down');
        sent.push(subject);
      },
    };
    const lines: Record<string, unknown>[] = [];
    const n = new Notifier(mail, ['team@example.test'], '', (o) => lines.push(o));
    const ev = (i: number) => ({ type: 'fired' as const, finding: { ...finding, key: `k${i}`, title: `t${i}` }, since: 0, at: 0 });
    await n.deliver(
      Array.from({ length: MAX_PER_HOUR + 3 }, (_, i) => ev(i)),
      1000,
    );
    expect(sent).toHaveLength(MAX_PER_HOUR);
    await n.deliver([], 1000 + 3600_000 + 1);
    expect(sent).toHaveLength(MAX_PER_HOUR + 3);
    fail = true;
    await n.deliver([ev(99)], 2 * 3600_000);
    expect(lines.some((l) => l.msg === 'alert mail failed')).toBe(true);
    fail = false;
    await n.deliver([], 2 * 3600_000 + 60_000);
    expect(sent).toContain('[TrustBazaar] CRITICAL ALERT: t99');
  });

  it('SEC-LOG-05 with no mail account the alert is only logged', async () => {
    const lines: Record<string, unknown>[] = [];
    await new Notifier(null, [], '', (o) => lines.push(o)).deliver([{ type: 'fired', finding, since: 0, at: 0 }], 1);
    expect(lines).toMatchObject([{ msg: 'alert', key: 'app-down' }]);
  });
});

describe('the public status page', () => {
  const now = T0 + HOUR;
  it('NFR-REL-06 it reports the components, the uptime of the day and the incidents, and nothing internal', () => {
    const h = history(200, now, (i, s) => {
      if (i >= 190) s.ready = false;
    });
    const book = new AlertBook();
    book.update(evaluate(h, now), now);
    const st = buildStatus(h, book, now);
    expect(st.overall).toBe('outage');
    expect(st.components.find((c) => c.name === 'Application')?.state).toBe('outage');
    expect(st.uptime24h).toBe(95);
    expect(st.incidents).toHaveLength(1);
    const html = renderHtml(st);
    expect(html).toContain('TrustBazaar is not available');
    const text = JSON.stringify(st) + html;
    for (const secret of ['kyc', 'staff', 'signin', 'webhook', 'escrow', 'chain']) expect(text.toLowerCase()).not.toContain(secret);
  });

  it('NFR-REL-06 a healthy system is "operational", no data is "degraded", and the page runs no script and loads nothing from outside', () => {
    expect(buildStatus(history(20, now), new AlertBook(), now).overall).toBe('operational');
    expect(buildStatus([], new AlertBook(), now).overall).toBe('degraded');
    const html = renderHtml(buildStatus(history(20, now), new AlertBook(), now));
    expect(html).not.toMatch(/<script|style=|onclick/i);
    expect(STATUS_HEADERS['Content-Security-Policy']).toMatch(/default-src 'none'.*frame-ancestors 'none'/);
    expect(STATUS_HEADERS['Cache-Control']).toBe('no-store');
  });
});

describe('the settings', () => {
  it('NFR-OBS-01 the defaults work inside the Compose network; mail is used only when EMAIL_MODE is smtp', () => {
    const d = loadMonitorConfig({});
    expect(d).toMatchObject({
      backend: 'http://backend:3000',
      metrics: 'http://backend:9464/metrics',
      web: 'http://web:8080',
      port: 8081,
      smtpUrl: '',
      alertTo: [],
    });
    const m = loadMonitorConfig({ EMAIL_MODE: 'smtp', SMTP_URL: 'smtp://u:p@host:587', ALERT_EMAIL: 'a@x.test, b@x.test' });
    expect(m.smtpUrl).toBe('smtp://u:p@host:587');
    expect(m.alertTo).toEqual(['a@x.test', 'b@x.test']);
    expect(() => loadMonitorConfig({ MONITOR_INTERVAL_MS: '0' })).toThrow(/positive/);
  });
});
