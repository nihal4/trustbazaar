import type { Sample } from './parse';

// One look at the system (U9-11): what answered, and the few counters and gauges that the alert rules read. The monitor keeps
// about 25 hours of these, one every 30 seconds, so a rule can compare the last hour with the day before (SEC-LOG-05).
export interface Snapshot {
  t: number; // ms since 1970
  web: boolean; // the web container answers
  live: boolean; // the backend process answers
  ready: boolean; // the backend reports PostgreSQL and Redis reachable (NFR-OBS-01)
  metrics: boolean; // the metrics were read in this look
  signin: number; // tb_signin_failures_total, all kinds
  otp: number; // tb_otp_sent_total, all purposes
  chain: number; // tb_audit_chain_breaks_total
  webhook: number; // tb_webhook_signature_failures_total
  escrow: number; // tb_escrow_transitions_rejected_total
  req: number; // tb_http_requests_total, all
  req5xx: number; // of which server errors
  kyc: Record<string, number>; // tb_kyc_views_total by staff account
  outboxOldest: Record<string, number>; // tb_outbox_oldest_seconds by outbox
  jobFailed: Record<string, number>; // tb_job_last_failed by job (1 = the last run failed)
  jobFailures: Record<string, number>; // tb_job_failures by job (failed runs since the backend started)
}

export interface Probes {
  web: boolean;
  live: boolean;
  ready: boolean;
  samples: Sample[] | null; // null when the metrics could not be read
}

const sum = (samples: Sample[], name: string, only?: (s: Sample) => boolean) =>
  samples.filter((s) => s.name === name && (!only || only(s))).reduce((a, s) => a + s.value, 0);
const by = (samples: Sample[], name: string, label: string): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const s of samples) if (s.name === name && s.labels[label] !== undefined) out[s.labels[label]] = (out[s.labels[label]] ?? 0) + s.value;
  return out;
};

export function snapshotFrom(t: number, p: Probes): Snapshot {
  const m = p.samples ?? [];
  return {
    t,
    web: p.web,
    live: p.live,
    ready: p.ready,
    metrics: p.samples !== null,
    signin: sum(m, 'tb_signin_failures_total'),
    otp: sum(m, 'tb_otp_sent_total'),
    chain: sum(m, 'tb_audit_chain_breaks_total'),
    webhook: sum(m, 'tb_webhook_signature_failures_total'),
    escrow: sum(m, 'tb_escrow_transitions_rejected_total'),
    req: sum(m, 'tb_http_requests_total'),
    req5xx: sum(m, 'tb_http_requests_total', (s) => s.labels.status === '5xx'),
    kyc: by(m, 'tb_kyc_views_total', 'staff'),
    outboxOldest: by(m, 'tb_outbox_oldest_seconds', 'outbox'),
    jobFailed: by(m, 'tb_job_last_failed', 'job'),
    jobFailures: by(m, 'tb_job_failures', 'job'),
  };
}

const KEEP_MS = 25 * 3600_000;
export const trim = (h: Snapshot[], now: number): Snapshot[] => h.filter((s) => now - s.t <= KEEP_MS);
