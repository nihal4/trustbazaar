# Security Policy

## Project Status

TrustBazaar is an academic capstone project under active development (Daffodil International University, Department of Software Engineering). It is not yet a deployed production system — all payment and courier integrations run in sandbox/test mode only, per the constraints documented in `docs/srs.tex`. No real financial transactions are processed anywhere in this repository.

## Supported Versions

Only the `main` branch is actively maintained. There are no tagged releases yet; security fixes are applied directly to `main`.

| Branch | Supported |
| ------ | --------- |
| `main` | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability in this project:

1. **Do not open a public issue.** Use [GitHub's private vulnerability reporting](https://github.com/nihal4/trustbazaar/security/advisories/new) for this repository, if enabled, or email **sm.nihal4@gmail.com** directly with details.
2. Include what you found, how to reproduce it, and its potential impact if you can.
3. You can expect an initial response within **5 business days** — this is a student team, not a staffed security desk, so response times may vary around exam periods or project deadlines.
4. If confirmed, we'll work on a fix and credit you in the fix's commit/PR unless you'd prefer to stay anonymous.
5. Please allow us reasonable time to address the issue before any public disclosure.

## Scope

Given the project's current stage, the most relevant areas for security review are:
- Authentication and JWT handling (`backend/src/modules/auth`)
- KYC document handling and access control (`backend/src/modules/kyc`)
- Escrow/payment settlement logic (`backend/src/modules/payments`)
- Auction bid concurrency (`backend/src/modules/auctions`)

Since all payment provider integrations are sandbox-only, reports involving real financial impact are out of scope by definition — but logic errors that *would* cause real harm in a production deployment (e.g. a way to bypass escrow, double-spend a bid, or forge KYC approval) are very much in scope and appreciated.

## Incident procedure

For a suspected breach, a leaked secret, or an abuse that is under way (SEC-IRM-03). It is short on purpose: read it once before the demonstration, and run through it as a drill (see the last section).

**Roles.** One team member **leads** (decides, and keeps the time log), one **investigates** (logs, database, audit trail), one **communicates** (users, the supervisor, the authority). With a team of three each person has one role; with fewer, the lead also communicates.

**1. Contain.** Do the quickest thing that stops the harm, then investigate.
- Stop new orders or payouts, or turn the game-account feature off, with the emergency switches of the staff console (they need a second administrator's approval, SEC-IRM-04).
- Suspend the affected accounts in the staff console: suspending an account ends all of its sessions at once. A staff account that is disabled loses its sessions too.
- A secret may be exposed: replace it in the environment file (keys are versioned, `NAME_V<n>`, so a new version can be added next to the old one), restart the backend, and treat everything the old secret protected as exposed. Rotate the provider keys (Stripe, Brevo) at the provider as well.
- A host is compromised: stop the Compose system (`docker compose stop`), keep the volumes, and do the next step before anything is rebuilt.

**2. Preserve evidence.** Before any change: take an encrypted backup (`sh scripts/backup/backup.sh`, below), copy the container logs (`docker compose logs --no-color > incident-YYYYMMDD.log`, the logs are JSON lines with a correlation id and the UTC time), and note the time of every action. The audit log in the database is append-only and hash-chained, so it shows if rows were removed; do not run any clean-up before it is copied.

**3. Investigate.** Start from the correlation id of the first bad request, follow it in the logs, and check the audit log for the accounts and staff involved. Write down what was reached: which accounts, which data classes (identity documents, payout details, game-account credentials are encrypted and were or were not readable), and for how long.

**4. Recover.** Fix the cause, restore from the last good backup if data was damaged (`scripts/backup/restore.sh`), rotate what was exposed, and bring the system back with `docker compose up -d --wait`. Check `scripts/compose_smoke.sh` and the sign-in.

**5. Notify.** If personal data was exposed, tell the affected users without delay, and notify the authority as the Personal Data Protection law of Bangladesh requires (NFR-CMP-01; the text of the law and the authority to inform are to be confirmed by the supervisor before the first real deployment). The message says what happened, what data, what we did, and what the user should do (change the password, watch for phishing). The security contact is at the top of this file and in `/.well-known/security.txt`.

**6. Review.** Within a week, write what happened and what changes (a Decisions-log entry in `PROGRESS.md` and, if a security requirement was not met, a task).

**Fix times for known vulnerabilities** (SEC-IRM-01, CP-42): critical within 7 days, high within 30.

## Backups and restore

Daily encrypted backups of the database and the file volumes, and a restore that has been rehearsed (SEC-DAT-06, NFR-REL-05, DV-64). The scripts are in `scripts/backup/`; the last rehearsal is recorded in [`docs/security/restore-rehearsal.md`](docs/security/restore-rehearsal.md).

- **Make a backup:** `BACKUP_KEY_FILE=/path/to/tb-backup.key BACKUP_DIR=/path/to/backups sh scripts/backup/backup.sh`. It writes `tb-<UTC time>.db.enc` (the database) and `tb-<UTC time>.files.enc` (the six file volumes), each with a `.mac` file, and logs the action to `backup.log` in the folder. The folder is mode 700. It keeps every backup of the last 14 days and the Sunday backups of the last 8 weeks.
- **The key:** create it once with `umask 077; openssl rand -base64 48 > tb-backup.key`. Keep it **off the backup disk and offline** as well (a printed copy or a password manager): without it no backup can be opened, and with it every backup can. The script refuses a key file that others can read. The identity documents and evidence inside the volumes are also encrypted per file under keys that are not in the backup.
- **Nightly at 02:30 Dhaka time** (cron on the host): `30 2 * * * cd /path/to/trustbazaar && CRON_TZ=Asia/Dhaka BACKUP_KEY_FILE=... BACKUP_DIR=... sh scripts/backup/backup.sh >> /var/log/tb-backup.log 2>&1`. Copy the backup folder to a second disk or another machine regularly: a backup on the same disk does not survive the disk.
- **Restore:** start the system's PostgreSQL and Redis, stop the application (`docker compose stop backend web`), then `sh scripts/backup/restore.sh <time> --replace` (the time is the part of the file name after `tb-`), then `docker compose up -d --wait`. Without `--replace` it refuses a database that already holds accounts.
- **Rehearse it before each release:** `sh scripts/backup/restore_rehearsal.sh` (about 5 minutes) builds a separate copy of the system, fills it with the demonstration data, backs it up, destroys it, restores it and compares every table and file.
- **Not in the demonstration setup:** continuous WAL archiving (the production target of a 15-minute recovery point). With nightly backups the recovery point is up to 24 hours, which the record states.

## Monitoring and alerts

The optional `monitor` container (`docker-compose.monitor.yml`) watches the website, the application and the alert events of SEC-LOG-05, mails the team (`ALERT_EMAIL`) and publishes a status page. What it checks, its settings, its limits and its drill are in [`docs/security/monitoring.md`](docs/security/monitoring.md). An alert mail is the start of the incident procedure above.

## Incident drill

Before the demonstration the team goes once through the incident procedure with an invented case (for example "a staff password was posted in a chat"), with each person in their role, and writes the date and what was unclear below.

| Date | Case | Who | What was unclear or missing |
|---|---|---|---|
| (to be done by the team) | | | |
