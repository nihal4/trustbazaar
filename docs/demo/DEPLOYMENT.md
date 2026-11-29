# The demonstration host (U9-10)

The demonstration runs on the owner's Ubuntu PC, reached from the Mac by SSH, and is published by a Cloudflare Tunnel at `https://trustbaazer.n4server.bid`. Cloudflare terminates HTTPS and sets HSTS, so it is the "TLS front" of the ASVS rows (V3.4.1, V12). The web container listens on `127.0.0.1:8090` only; nothing else is exposed.

## What runs where

| Part | Where |
|---|---|
| The four containers (web, backend, Postgres, Redis) | `docker compose` in `~/trustbazaar` on the PC, project `trustbazaar`, files `docker-compose.yml` + `docker-compose.prod.yml`, settings in `prod.env` (mode 600, never in git) |
| The tunnel | `cloudflared` as a systemd service (`systemctl status cloudflared`); the route `trustbaazer.n4server.bid` to `http://localhost:8090` is set in the Cloudflare dashboard (Networks, Tunnels, trustbazaar, Routes) |
| E-mail | Brevo SMTP (`SMTP_URL`, `EMAIL_FROM` in `prod.env`) |
| Simulated | payments (`PAYMENT_MODE=mock`), courier, SMS (`SMS_MODE=log`), identity check; bKash and Nagad are skipped |
| Banner | `DEMO_BANNER=1` in `prod.env` builds the web image with a strip on every page that says it is a demonstration |
| Client address | Cloudflare puts the visitor in `X-Forwarded-For`; nginx takes it (`real-ip-front.conf`), so rate limits and logs see the visitor, not the tunnel. `CF-Connecting-IP` is not needed |
| Backups | `~/tb-backup.sh` from cron at 02:30 Dhaka time, encrypted files in `~/tb-backups`, key in `~/.tb/tb-backup.key` (keep a copy of the key somewhere else: a backup is useless without it) |

## Everyday commands (on the PC)

```sh
cd ~/trustbazaar
export COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml COMPOSE_ENV_FILES=prod.env
docker compose ps                       # all four should be healthy
docker compose logs -f backend          # follow the log
sh ~/tb-backup.sh                       # a backup now
sh scripts/demo/seed.sh --demo-host     # renew the demonstration data and the auction clocks (run before a demonstration)
```

The accounts and the links of every scenario are in `~/trustbazaar/demo-guide.local.md` (not in git: it holds passwords).

## Update to a new version

From the Mac, in the repository on the commit to deploy:

```sh
git archive --format=tar HEAD | ssh nihal@192.168.10.20 'tar -x -C ~/trustbazaar'
ssh nihal@192.168.10.20 'cd ~/trustbazaar && export COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml COMPOSE_ENV_FILES=prod.env && docker compose build && docker compose up -d --wait'
```

`prod.env`, `.demo-secret` and `demo-guide.local.md` are not in the archive and are kept.

## Notes

- Database and Redis passwords must be URL-safe (hex): they sit inside connection URLs, and a password with `/`, `+` or `=` makes the migration fail with "Invalid URL". Use `openssl rand -hex 32` for them.
- If the PC loses power, Docker and the tunnel start again on boot (`restart` policy and systemd); the site is down meanwhile.
- Setup used a temporary passwordless-sudo file `/etc/sudoers.d/90-tb-setup`; remove it when setup is finished (`sudo rm /etc/sudoers.d/90-tb-setup`).

## Tests of the running system (U9-12)

`frontend/e2e/live/` drives the real screens over the web with Playwright. It reads the accounts from the seed's guide (`demo-guide*.local.md`, never in git), so nothing secret is in the code.

- **Read-only suite** (`smoke`): home page, search and listing in English and Bangla, sign-in by phone and by e-mail, buyer, seller and unverified member clicking around, every order and listing of the guide as the person it is written for, the staff console, a phone in Bangla. It changes nothing, so it is safe on the demonstration site. GitHub runs it every night at 03:30 Dhaka time (`.github/workflows/live.yml`, needs the repository secret `DEMO_GUIDE_MD`: the text of `demo-guide.local.md`). By hand, from the Mac, with no Docker:
  `cd frontend && LIVE_URL=https://trustbaazer.n4server.bid npx playwright test -c e2e/live/live.config.ts smoke`
- **Journeys** (`journeys`, `LIVE_MUTATE=1`): pay, hand over, release, rate, dispute, two-operator decision, approval, outbid, identity check. They change the data, so they run on a **copy** of the system: a second Compose project on the host (`COMPOSE_PROJECT_NAME=tbtest`, its own port, a second tunnel route), seeded with its own guide. Reset it with `docker compose down -v`, start it and seed it again before each run.
  `DEMO_GUIDE=../demo-guide.test.local.md LIVE_URL=https://<the copy> LIVE_MUTATE=1 npx playwright test -c e2e/live/live.config.ts journeys`
