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
