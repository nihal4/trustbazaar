# Backup and restore rehearsal (U9-05, NFR-REL-05, SEC-DAT-06)

NFR-REL-05 asks for a restore test before each release. This file records the rehearsal of the whole system, the one the design's `09_backup_restore_test.sh` (database only, on the schemas) does not cover: the running Compose system, its file volumes, and the encryption of the backup. How to run and use the scripts is in [`SECURITY.md`](../../SECURITY.md).

## Run of 2026-11-29

`sh scripts/backup/restore_rehearsal.sh` on the Mac development machine, against `main` plus the U9-05 branch, as its own Compose project (`tbrestore`, port 18081, own volumes):

| Step | Result |
|---|---|
| Start a copy and fill it through the real API with `demo-seed.js` | 737 rows in the 13 application schemas, 84 stored files |
| Stop the application so counts and backup are of the same state, take an encrypted backup | `tb-<time>.db.enc` and `tb-<time>.files.enc`, each with its `.mac`, folder mode 700, one line in `backup.log` per file; neither file contains `PGDMP` or a tar header |
| `docker compose down -v` (volumes destroyed), start empty PostgreSQL and Redis | the init script made the roles and the empty database |
| `scripts/backup/restore.sh <time> --replace`, then start the application | restore and start in **20 seconds** |
| Compare | the same 737 rows in every table, the same 84 files with the same checksums, the integration checks of the design pass, the migration job applies nothing (the record of applied migrations came back), `/api/v1/health/ready` is ok and `/api/v1/categories` answers |

**Recovery point and time.** Backups are nightly, so a restore returns the system to the last night's state: a recovery point of up to 24 hours. The production target of 15 minutes needs continuous WAL archiving, which the demonstration setup does not have. The measured recovery time was 20 seconds for a small data set; the target is 4 hours.

## What was found and fixed while building it

- A test of the helper that checks key-file permissions (`SEC-DAT-06`) showed that the first version accepted a key file with mode 644: it looked for all group bits instead of any. It now compares the mode string.
- `demo-seed.js` had gone stale and could not fill a fresh system: since U10-25 every sign-in needs an e-mail code (the seeded `.test` accounts have no mailbox, so the seed now turns `email_two_step` off for them), and the seed posted more listings than the limits allow (CP-35 creation, CP-28 active listings), so it now skips a listing that hits a limit and goes on. A rebuilt demonstration seed is a separate task (see the Decisions log).

## Not covered

- The backup and the key were on the same machine in the rehearsal. In use, the key must be kept off the backup disk (SECURITY.md).
- The size of the data: 737 rows is small. The restore time grows with the data, but the 4-hour target leaves a large margin.
- Restoring onto another host with a different `PUBLIC_ORIGIN` or different secrets: the backup holds data, not configuration; the environment file is kept separately.
