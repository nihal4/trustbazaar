import { createServer } from 'http';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { AlertBook } from './alerts';
import { loadMonitorConfig, type MonitorConfig } from './config';
import { snapshotFrom, trim, type Probes, type Snapshot } from './history';
import { Notifier, smtpMail } from './notifier';
import { parseMetrics } from './parse';
import { evaluate } from './rules';
import { buildStatus, CSS, renderHtml, STATUS_HEADERS } from './status';

// The "monitor" container's entry (U9-11; docs/security/monitoring.md): the same image as the backend, started with
// `node dist/monitor/monitor.js`, in an optional Compose file (docker-compose.monitor.yml) so that the system keeps its four containers (NFR-MNT-01).
// Every 30 seconds it asks the website and the application whether they answer (NFR-OBS-01), reads the backend's metrics (NFR-OBS-03),
// applies the alert rules (SEC-LOG-05), mails the team when something starts or stops, and serves a public status page on its own port.
// It uses no outside service: only the SMTP account the application already uses for its mail.
const log = (o: Record<string, unknown>) => console.log(JSON.stringify({ time: new Date().toISOString(), level: 'info', module: 'monitor', ...o }));

async function ok(url: string, ms = 5000): Promise<boolean> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
    await r.arrayBuffer();
    return r.ok;
  } catch {
    return false;
  }
}

async function probe(c: MonitorConfig): Promise<Probes> {
  const [web, live, ready] = await Promise.all([ok(`${c.web}/healthz`), ok(`${c.backend}/api/v1/health/live`), ok(`${c.backend}/api/v1/health/ready`)]);
  let samples: Probes['samples'] = null;
  try {
    const r = await fetch(c.metrics, { signal: AbortSignal.timeout(5000) });
    if (r.ok) samples = parseMetrics(await r.text());
  } catch {
    /* no metrics in this look */
  }
  return { web, live, ready, samples };
}

interface Saved {
  history: Snapshot[];
  book: ReturnType<AlertBook['toJSON']>;
}
function load(file: string): Saved | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Saved;
  } catch {
    return null;
  }
}
function save(file: string, history: Snapshot[], book: AlertBook): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify({ history, book: book.toJSON() }), { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
  } catch (e) {
    log({ level: 'warn', msg: 'state not saved', error: (e as Error).message });
  }
}

async function main(): Promise<void> {
  const cfg = loadMonitorConfig(process.env);
  const saved = load(cfg.stateFile);
  let history: Snapshot[] = trim(saved?.history ?? [], Date.now());
  const book = AlertBook.from(saved?.book as never);
  const mail = cfg.smtpUrl && cfg.alertTo.length ? smtpMail(cfg.smtpUrl, cfg.from) : null;
  const notifier = new Notifier(mail, cfg.alertTo, cfg.site, log);
  log({ msg: 'monitor started', intervalMs: cfg.intervalMs, mail: mail ? `to ${cfg.alertTo.length} address(es)` : 'log only', restoredLooks: history.length });

  const server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    const send = (code: number, type: string, body: string) => {
      res.writeHead(code, { 'Content-Type': type, ...STATUS_HEADERS });
      res.end(body);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain; charset=utf-8', 'method not allowed');
    if (path === '/healthz') return send(200, 'text/plain; charset=utf-8', 'ok\n');
    if (path === '/status.css') return send(200, 'text/css; charset=utf-8', CSS);
    if (path === '/status.json') return send(200, 'application/json; charset=utf-8', JSON.stringify(buildStatus(history, book, Date.now())));
    if (path === '/' || path === '/status') return send(200, 'text/html; charset=utf-8', renderHtml(buildStatus(history, book, Date.now())));
    return send(404, 'text/plain; charset=utf-8', 'not found');
  });
  await new Promise<void>((resolve) => server.listen(cfg.port, resolve));
  log({ msg: 'status page listening', port: cfg.port });

  let looks = 0;
  const tick = async () => {
    const now = Date.now();
    try {
      history.push(snapshotFrom(now, await probe(cfg)));
      history = trim(history, now);
      const events = book.update(evaluate(history, now, cfg.thresholds), now);
      await notifier.deliver(events, now); // also retries the mails that could not be sent before
      if (++looks % 10 === 1 || events.length) save(cfg.stateFile, history, book);
    } catch (e) {
      log({ level: 'error', msg: 'look failed', error: (e as Error).message });
    }
  };
  await tick();
  const timer = setInterval(() => void tick(), cfg.intervalMs);
  const stop = () => {
    clearInterval(timer);
    save(cfg.stateFile, history, book);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(JSON.stringify({ level: 'fatal', module: 'monitor', msg: (e as Error).message }));
    process.exit(1);
  });
}
