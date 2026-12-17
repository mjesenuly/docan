# Backup → restore drill

**Result (17 Dec 2026, run [50038582102](https://github.com/mjesenuly/docan/actions/runs/50038582102)):** a fresh logical backup of **dev** restored into an isolated, throwaway Postgres in **4.4 s**, every table row-for-row equal to the live database; the **prod** backup archive verified intact. Daily backups were broken before this drill and are fixed now (see "What the drill found").

## How it works
- **Backup:** Helm CronJob `docan-pg-backup` (`infra/helm/docan/templates/backup.yaml`), daily at 21:00 UTC (02:00 Almaty). `pg_dump -Fc` through the CNPG read-write service to a host directory per namespace (`/var/backups/docan/<ns>`), last 7 dumps kept.
- **Drill:** workflow `drill-backup-restore.yml` → `infra/drills/backup-restore.sh` on the node as `deploy`:
  1. runs an on-demand backup job from the CronJob and waits for it (fails loudly with pod events and logs otherwise);
  2. starts `infra/drills/restore-pod.yaml`: a pod with its **own** empty Postgres, restores the newest dump there, compares row counts per table with the live DB (read-only `count(*)`) and checks order-number uniqueness;
  3. **prod is never restored over**: for prod the drill only checks that the archive is complete (`pg_restore --list`).

## Evidence (run 50038582102)

| Step | dev | prod |
|---|---|---|
| On-demand backup | 4 s | 5 s |
| Dump size / TOC entries | 2,765,251 B / 92 | 305,224 B / 92 |
| Restore into isolated Postgres | 4,402 ms | not restored (archive check only) |
| Result | `restored` | `archive-ok` |

Row counts, live vs restored (dev; dev holds load-test data):

| Table | Live | Restored |
|---|---:|---:|
| seller | 6 | 6 |
| product | 20 | 20 |
| orders | 42,068 | 42,068 |
| click | 100,356 | 100,356 |
| payment / image / webhook_event / oncall_subscriber | 0 | 0 |
| schema_migrations | 7 | 7 |

Integrity check: `order_numbers_unique=true`. **RTO** for the current data size: about 10 s from dump to a queryable database (backup 4–5 s + restore 4.4 s), plus pod start. **RPO:** up to 24 h (daily dump); point-in-time recovery would need CNPG WAL archiving to object storage, not configured on the single-node VPS.

## What the drill found (and fixed)
1. **Daily backups had never succeeded.** The backup image was `postgresql:16`; the CNPG server is 17.5, and `pg_dump` refuses a newer server (`aborting because of server version mismatch`) → backup pods in CrashLoopBackOff. Found by run 50038106164 with the diagnostics added in PR #98; fixed by moving the backup and restore images to `postgresql:17`.
2. **The first drill reported success while the backup had timed out** (run 50000649013): the workflow piped the output through `tee` without `pipefail`. Now the step uses `pipefail` and the script exits 1 with diagnostics.
3. **Cleanup command was wrong** (`kubectl delete pod A job B` reads both as pods) → fixed in PR #103.

## Limits
- Backups live on the same VPS as the database: a lost VPS loses both. Next step: copy dumps off-site (S3-compatible bucket) nightly.
- No point-in-time recovery (see RPO).
- Prod restore is verified as an archive, not restored, by design (no restore into prod during the drill).
