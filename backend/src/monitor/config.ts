import { DEFAULTS, type Thresholds } from './rules';

// The monitor's settings, from the environment (U9-11). Everything has a value that works inside the Compose network.
export interface MonitorConfig {
  backend: string; // http://backend:3000
  metrics: string; // http://backend:9464/metrics
  web: string; // http://web:8080
  port: number; // the status page
  intervalMs: number;
  stateFile: string;
  smtpUrl: string;
  from: string;
  alertTo: string[];
  site: string; // the public address of the status page, for the alert mails
  thresholds: Thresholds;
}

export function loadMonitorConfig(env: NodeJS.ProcessEnv): MonitorConfig {
  const num = (k: string, d: number) => {
    const v = env[k];
    if (v === undefined || v === '') return d;
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`${k}: a positive number is needed`);
    return n;
  };
  const intervalMs = num('MONITOR_INTERVAL_MS', DEFAULTS.intervalMs);
  const emailMode = env.EMAIL_MODE ?? 'log';
  return {
    backend: env.MONITOR_BACKEND ?? 'http://backend:3000',
    metrics: env.MONITOR_METRICS ?? 'http://backend:9464/metrics',
    web: env.MONITOR_WEB ?? 'http://web:8080',
    port: num('MONITOR_PORT', 8081),
    intervalMs,
    stateFile: env.MONITOR_STATE ?? '/var/lib/monitor/state.json',
    smtpUrl: emailMode === 'smtp' ? (env.SMTP_URL ?? '') : '',
    from: env.EMAIL_FROM ?? 'alerts@localhost',
    alertTo: (env.ALERT_EMAIL ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    site: env.MONITOR_SITE ?? '',
    thresholds: { ...DEFAULTS, intervalMs },
  };
}
