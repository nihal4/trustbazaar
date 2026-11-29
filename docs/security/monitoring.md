# Monitoring and alerts (U9-11; NFR-OBS-01, NFR-OBS-03, SEC-LOG-05)

A small monitor watches the running system, tells the team by e-mail when something starts or stops being wrong, and publishes a public status page. It uses no outside monitoring service: its only outside connection is the SMTP account the application already uses for its mail.

## What runs

One extra container, `monitor`, from the backend's own image (`node dist/monitor/monitor.js`, code in `backend/src/monitor/`). It is an optional overlay, so the base system keeps its four containers (NFR-MNT-01):

```
docker compose -f docker-compose.yml -f docker-compose.monitor.yml up -d
docker compose -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.monitor.yml --env-file prod.env up -d
```

Every 30 seconds it (1) asks the web container (`/healthz`) and the backend (`/api/v1/health/live` and `/ready`) whether they answer, (2) reads the backend's metrics port (9464, inside the `edge` network only), (3) applies the rules below to the last 25 hours of looks, (4) mails the team and (5) updates the status page. The history and the open alerts are kept in a volume, so a restart of the monitor loses nothing. It is on the `edge` network only: it cannot reach PostgreSQL or Redis.

| Setting | Meaning |
|---|---|
| `MONITOR_EMAIL_MODE=smtp`, `SMTP_URL`, `EMAIL_FROM` | send alerts through the SMTP account (Brevo in the demonstration); without them alerts go to the monitor's log only |
| `ALERT_EMAIL=a@example.com,b@example.com` | who gets the alerts |
| `MONITOR_SITE=https://status.example.com` | the address of the status page, written in the alert mails |
| `TB_STATUS_PORT` (8081) | where the status page is published, on `127.0.0.1` only; route a hostname of the TLS front or the Cloudflare tunnel to it |
| `MONITOR_INTERVAL_MS` (30000) | time between two looks |

## The alerts

| Alert | Fires when | Severity | Needs |
|---|---|---|---|
| The website does not answer | the web container fails its health check in 2 looks in a row (1 minute) | critical | NFR-OBS-01 |
| The application does not answer | the backend fails its liveness check in 2 looks in a row | critical | NFR-OBS-01 |
| The application is not ready | the backend runs but reports PostgreSQL or Redis unreachable, 2 looks in a row | critical | NFR-OBS-01 |
| The metrics cannot be read | the backend answers but its metrics port does not | warning | NFR-OBS-03 |
| Many failed sign-ins | at least 20 in the last hour and more than 5 times the hourly average of the day before | warning | SEC-LOG-05 |
| Many one-time codes sent | at least 30 in the last hour and more than 3 times the hourly average | warning | SEC-LOG-05 |
| One staff member viewed many identity pictures | more than 20 views by one staff account in an hour | warning | SEC-LOG-05 |
| The audit log hash chain is broken | any break in the last 15 minutes | critical | SEC-LOG-05 |
| Repeated webhook signature failures | 3 or more in 10 minutes | warning | SEC-LOG-05 |
| An escrow transition was rejected | any, in the last 15 minutes | critical | SEC-LOG-05 |
| An outbox is stuck | the oldest undelivered event is over 5 minutes old in 2 looks in a row | warning | SEC-LOG-05 |
| A job keeps failing | 3 failed runs in an hour and the last one failed | warning | NFR-OBS-03 |
| Many server errors | more than 5% of the requests of 5 minutes (at least 20 requests) ended in an error | warning | NFR-OBS-03 |

How an alert behaves: it is mailed once when it starts; it is mailed again as a reminder every 6 hours while it lasts; when it has been gone for 2 looks a "RESOLVED" mail follows. At most 10 mails an hour are sent (an alert storm does not flood the inbox; the rest wait for the next hour). A mail that fails to send is tried again at the next look. Every alert is also written to the monitor's log as a JSON line. The first thing to do about an alert is in [`SECURITY.md`](../../SECURITY.md) (the incident procedure).

## The status page

`http://127.0.0.1:8081/` (and `/status.json`) answers "is TrustBazaar working?": the website, the application, the database and cache; the availability of the last 24 hours; and the recent outages with their start and end in Dhaka time. It shows no counters, no staff names and none of the security alerts, runs no script, and loads nothing from another site. It is served by the monitor itself on its own port, so it still answers when the website or the application is down.

## What it cannot do

- **It runs on the same host as the system.** If the host loses power or its network, the monitor is down with it and nobody is mailed. An outside check is needed for that: Cloudflare can notify by e-mail when the tunnel is down or when a hostname stops answering (free, in the Cloudflare dashboard under Notifications), and a second machine can poll the status page. This belongs to the deployment task (U9-10).
- **It does not watch the host.** Disk space, memory and the state of the other containers beyond what the health checks say are not read (that would need access to the Docker socket, which the monitor does not get).
- **A dead monitor is silent.** Docker restarts it (`restart: unless-stopped`) and the Compose health check watches it; the status page not answering is the sign.
- **The rules are thresholds**, not a model. A sign-in attack slower than the thresholds is not seen here (the rate limits of SEC-ABU-01 still hold).

## Drill of 2026-11-29

On a separate Compose copy with the overlay (looks every 5 seconds):

| Step | Result |
|---|---|
| Healthy | status page "operational", three components operational, CSP `default-src 'none'`, `Cache-Control: no-store` |
| Stop the backend | the alert "The application does not answer" fired after 2 looks (10 s); the status page showed "not available" with an open incident |
| Start the backend | the alert resolved after 25 s; the incident was closed with its start and end |
| Stop the web container, SMTP to a local mail catcher | one mail "CRITICAL ALERT: The website does not answer" to the team address with the cause, the start in UTC and Dhaka time, and the status page address; after the restart a "RESOLVED" mail |
| Restart the monitor | it came back with its 35 earlier looks restored |

The rules themselves are tested with made-up histories in `backend/src/monitor/monitor.spec.ts` (23 tests).
