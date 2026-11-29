import type { AlertBook, Incident } from './alerts';
import type { Snapshot } from './history';

// The public status page (U9-11). It answers "is TrustBazaar working?" and nothing else: no counters, no staff names, no addresses, no
// security findings (those go to the team by e-mail). It is served by the monitor on its own port, so it still answers when the
// website or the application is down.
type State = 'operational' | 'degraded' | 'outage';
interface Component {
  name: string;
  state: State;
}
export interface PublicStatus {
  overall: State;
  updatedAt: string;
  components: Component[];
  uptime24h: number | null; // percent of the looks in the last 24 hours in which the application was ready
  incidents: { title: string; from: string; to: string | null }[];
}

const DAY = 24 * 3600_000;

export function buildStatus(h: Snapshot[], book: AlertBook, now: number): PublicStatus {
  const last = h[h.length - 1];
  const day = h.filter((s) => now - s.t <= DAY);
  const comp = (name: string, ok: boolean | undefined): Component => ({ name, state: ok === undefined ? 'degraded' : ok ? 'operational' : 'outage' });
  const components: Component[] = last
    ? [comp('Website', last.web), comp('Application', last.live && last.ready), comp('Database and cache', last.live ? last.ready : undefined)]
    : [comp('Website', undefined), comp('Application', undefined), comp('Database and cache', undefined)];
  const down = components.filter((c) => c.state === 'outage').length;
  const unknown = components.filter((c) => c.state === 'degraded').length;
  const overall: State = down >= 2 || (down === 1 && components[1].state === 'outage') ? 'outage' : down === 1 || unknown > 0 ? 'degraded' : 'operational';
  const publicIncidents: Incident[] = book.incidents.slice(-10).reverse();
  return {
    overall,
    updatedAt: new Date(last ? last.t : now).toISOString(),
    components,
    uptime24h: day.length >= 10 ? Math.round((day.filter((s) => s.live && s.ready).length / day.length) * 10_000) / 100 : null,
    incidents: publicIncidents.map((i) => ({ title: i.title, from: new Date(i.from).toISOString(), to: i.to === null ? null : new Date(i.to).toISOString() })),
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const dhaka = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' });
const LABEL: Record<State, string> = { operational: 'Operational', degraded: 'Partly unavailable', outage: 'Not available' };
const HEADLINE: Record<State, string> = {
  operational: 'Everything is working',
  degraded: 'Some parts are not working',
  outage: 'TrustBazaar is not available',
};

export function renderHtml(s: PublicStatus): string {
  const rows = s.components.map((c) => `<li class="row ${c.state}"><span>${esc(c.name)}</span><strong>${LABEL[c.state]}</strong></li>`).join('');
  const inc = s.incidents.length
    ? s.incidents
        .map(
          (i) =>
            `<li><strong>${esc(i.title)}</strong><br><span>${esc(dhaka(i.from))}${i.to ? ` to ${esc(dhaka(i.to))}` : ', still going on'} (Dhaka time)</span></li>`,
        )
        .join('')
    : '<li>No incidents recorded.</li>';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="30">
<title>TrustBazaar status</title><link rel="stylesheet" href="/status.css"></head>
<body><main>
<h1 class="${s.overall}">${HEADLINE[s.overall]}</h1>
<p class="muted">Updated ${esc(dhaka(s.updatedAt))} (Dhaka time). This page refreshes by itself.</p>
<ul class="rows">${rows}</ul>
<p class="muted">${s.uptime24h === null ? 'Not enough data yet for the last 24 hours.' : `Available ${s.uptime24h}% of the time in the last 24 hours.`}</p>
<h2>Recent incidents</h2><ul class="incidents">${inc}</ul>
</main></body></html>`;
}

export const CSS = `:root{color-scheme:light dark;--bg:#f7f4ee;--fg:#1f2430;--muted:#5b6475;--card:#fff;--line:#d9d4c7;--ok:#1f7a4d;--warn:#a86a00;--bad:#b3261e}
@media (prefers-color-scheme:dark){:root{--bg:#14171c;--fg:#e8e6e1;--muted:#a0a8b8;--card:#1d2128;--line:#2d333d;--ok:#4cc38a;--warn:#e0a030;--bad:#f2766d}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}
main{max-width:40rem;margin:0 auto;padding:2rem 1rem}h1{font-size:1.6rem;margin:0 0 .25rem}h2{font-size:1.1rem;margin-top:2rem}
h1.operational{color:var(--ok)}h1.degraded{color:var(--warn)}h1.outage{color:var(--bad)}.muted{color:var(--muted);font-size:.9rem}
ul{list-style:none;margin:1rem 0;padding:0}.rows .row{display:flex;justify-content:space-between;gap:1rem;background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.75rem 1rem;margin-bottom:.5rem}
.row.operational strong{color:var(--ok)}.row.degraded strong{color:var(--warn)}.row.outage strong{color:var(--bad)}
.incidents li{border-left:3px solid var(--line);padding:.25rem .75rem;margin-bottom:.75rem}.incidents span{color:var(--muted);font-size:.9rem}`;

/** The headers of the status page: nothing may run in it, nothing may embed it. */
export const STATUS_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
} as const;
