import type { Snapshot } from './history';

// The alert rules (U9-11; SEC-LOG-05, NFR-OBS-01, NFR-OBS-03; docs/design/09_integration section 8.3). Pure functions of the history:
// the same history always gives the same findings, so each rule is tested with a made-up history.
export interface Thresholds {
  intervalMs: number; // the time between two looks
  downLooks: number; // looks in a row before "down" (2 at 30 s = one minute, so a restart does not call anyone)
  signinFactor: number; // failed sign-ins in the last hour above this many times the hourly average of the day before ...
  signinFloor: number; // ... and above this many in the hour, so a quiet system does not alarm on three failures
  otpFactor: number;
  otpFloor: number;
  kycPerHour: number; // views of KYC pictures by one staff member in an hour (more than)
  webhookIn10Min: number; // failed webhook signatures in 10 minutes (at least)
  outboxOldestSeconds: number; // an outbox older than this (5 minutes)
  jobFailuresPerHour: number; // a job that failed this many times in an hour and failed last
  errorPercent: number; // server errors above this share of the requests of 5 minutes
  errorMinRequests: number;
}

export const DEFAULTS: Thresholds = {
  intervalMs: 30_000,
  downLooks: 2,
  signinFactor: 5,
  signinFloor: 20,
  otpFactor: 3,
  otpFloor: 30,
  kycPerHour: 20,
  webhookIn10Min: 3,
  outboxOldestSeconds: 300,
  jobFailuresPerHour: 3,
  errorPercent: 5,
  errorMinRequests: 20,
};

/** `outage`: the website or the application is not serving people; those findings are shown on the public status page. */
export interface Finding {
  key: string;
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  outage?: boolean;
}

const MIN = 60_000;
const HOUR = 3600_000;

/** How much a counter grew in the window; a counter that went down (the backend restarted) counts from zero. */
export function increase(h: Snapshot[], from: number, pick: (s: Snapshot) => number): number {
  let total = 0;
  let prev: Snapshot | undefined;
  for (const s of h) {
    if (!s.metrics) continue;
    if (prev && s.t >= from) {
      const d = pick(s) - pick(prev);
      total += d >= 0 ? d : pick(s);
    }
    prev = s;
  }
  return total;
}

/** The average per hour of a counter over the day before the last hour; 0 while there is less than an hour of history. */
export function hourlyBaseline(h: Snapshot[], now: number, pick: (s: Snapshot) => number): number {
  const to = now - HOUR;
  const older = h.filter((s) => s.t <= to);
  if (older.length < 2) return 0;
  const hours = Math.min(24, (to - older[0].t) / HOUR);
  if (hours < 1) return 0;
  return increase(older, older[0].t, pick) / hours;
}

const lastN = (h: Snapshot[], n: number) => h.slice(-n);
const allFail = (h: Snapshot[], n: number, ok: (s: Snapshot) => boolean) => h.length >= n && lastN(h, n).every((s) => !ok(s));

export function evaluate(h: Snapshot[], now: number, th: Thresholds = DEFAULTS): Finding[] {
  const out: Finding[] = [];
  if (h.length === 0) return out;
  const last = h[h.length - 1];

  // ---- is it up (NFR-OBS-01)
  if (allFail(h, th.downLooks, (s) => s.web))
    out.push({
      key: 'web-down',
      severity: 'critical',
      outage: true,
      title: 'The website does not answer',
      detail: 'The web container did not answer its health check in the last looks. Visitors cannot open the site.',
    });
  if (allFail(h, th.downLooks, (s) => s.live)) {
    out.push({
      key: 'app-down',
      severity: 'critical',
      outage: true,
      title: 'The application does not answer',
      detail: 'The backend did not answer its liveness check in the last looks: the process is stopped, starting, or stuck.',
    });
  } else if (allFail(h, th.downLooks, (s) => s.ready)) {
    out.push({
      key: 'app-not-ready',
      severity: 'critical',
      outage: true,
      title: 'The application is not ready',
      detail: 'The backend runs but reports that PostgreSQL or Redis cannot be reached.',
    });
  } else if (allFail(h, th.downLooks, (s) => s.metrics) && last.live) {
    out.push({
      key: 'metrics-down',
      severity: 'warning',
      title: 'The metrics cannot be read',
      detail: 'The backend answers, but its metrics port does not. The alerts that read metrics are blind until it is back.',
    });
  }
  if (!last.metrics) return out; // the rules below read the metrics

  // ---- SEC-LOG-05: a spike in failed sign-ins, OTP volume above normal
  const signinHour = increase(h, now - HOUR, (s) => s.signin);
  const signinAvg = hourlyBaseline(h, now, (s) => s.signin);
  if (signinHour >= th.signinFloor && signinHour > th.signinFactor * signinAvg) {
    out.push({
      key: 'signin-spike',
      severity: 'warning',
      title: 'Many failed sign-ins',
      detail: `${Math.round(signinHour)} failed sign-ins in the last hour (the usual is ${signinAvg.toFixed(1)} an hour). Someone may be guessing passwords.`,
    });
  }
  const otpHour = increase(h, now - HOUR, (s) => s.otp);
  const otpAvg = hourlyBaseline(h, now, (s) => s.otp);
  if (otpHour >= th.otpFloor && otpHour > th.otpFactor * otpAvg) {
    out.push({
      key: 'otp-spike',
      severity: 'warning',
      title: 'Many one-time codes sent',
      detail: `${Math.round(otpHour)} codes sent in the last hour (the usual is ${otpAvg.toFixed(1)} an hour). SMS or e-mail abuse may be under way.`,
    });
  }

  // ---- SEC-LOG-05: one staff member viewing many KYC pictures
  const staff = new Set<string>();
  for (const s of h.filter((x) => now - x.t <= HOUR)) for (const k of Object.keys(s.kyc)) staff.add(k);
  for (const who of staff) {
    const n = increase(h, now - HOUR, (s) => s.kyc[who] ?? 0);
    if (n > th.kycPerHour)
      out.push({
        key: `kyc-views:${who}`,
        severity: 'warning',
        title: 'One staff member viewed many identity pictures',
        detail: `Staff account ${who} viewed ${Math.round(n)} identity pictures in the last hour (the limit is ${th.kycPerHour}). Check the audit log.`,
      });
  }

  // ---- SEC-LOG-05: a break in the audit chain, repeated webhook signature failures, a rejected escrow transition
  const chain = increase(h, now - 15 * MIN, (s) => s.chain);
  if (chain > 0)
    out.push({
      key: 'audit-chain',
      severity: 'critical',
      title: 'The audit log hash chain is broken',
      detail:
        'A check of the audit log found an entry that does not match the one before it. Preserve the database and the logs (SECURITY.md, incident procedure).',
    });
  const hooks = increase(h, now - 10 * MIN, (s) => s.webhook);
  if (hooks >= th.webhookIn10Min)
    out.push({
      key: 'webhook-signature',
      severity: 'warning',
      title: 'Repeated webhook signature failures',
      detail: `${Math.round(hooks)} webhook calls with a wrong signature in 10 minutes. Someone may be forging payment or courier events.`,
    });
  const escrow = increase(h, now - 15 * MIN, (s) => s.escrow);
  if (escrow > 0)
    out.push({
      key: 'escrow-rejected',
      severity: 'critical',
      title: 'An escrow transition was rejected',
      detail: `${Math.round(escrow)} escrow transition(s) refused in the last 15 minutes. A bug or an attack on the money flow: check the logs.`,
    });

  // ---- queues and jobs
  for (const [outbox, age] of Object.entries(last.outboxOldest)) {
    const before = h[h.length - 2];
    if (age > th.outboxOldestSeconds && before && (before.outboxOldest[outbox] ?? 0) > th.outboxOldestSeconds) {
      out.push({
        key: `outbox:${outbox}`,
        severity: 'warning',
        title: `The ${outbox} outbox is stuck`,
        detail: `Its oldest undelivered event is ${Math.round(age / 60)} minutes old (the limit is ${Math.round(th.outboxOldestSeconds / 60)}). Notifications and follow-up steps are late.`,
      });
    }
  }
  for (const [job, failed] of Object.entries(last.jobFailed)) {
    const n = increase(h, now - HOUR, (s) => s.jobFailures[job] ?? 0);
    if (failed === 1 && n >= th.jobFailuresPerHour)
      out.push({
        key: `job:${job}`,
        severity: 'warning',
        title: `The job ${job} keeps failing`,
        detail: `${Math.round(n)} failed runs in the last hour and the last one failed too.`,
      });
  }

  // ---- NFR-OBS-03: the error rate
  const req = increase(h, now - 5 * MIN, (s) => s.req);
  const err = increase(h, now - 5 * MIN, (s) => s.req5xx);
  if (req >= th.errorMinRequests && (err / req) * 100 > th.errorPercent) {
    out.push({
      key: 'errors-5xx',
      severity: 'warning',
      title: 'Many server errors',
      detail: `${Math.round(err)} of ${Math.round(req)} requests in the last 5 minutes ended in a server error (${((err / req) * 100).toFixed(1)}%).`,
    });
  }
  return out;
}
