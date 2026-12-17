# Milkid Manager — Backup and Restore

## Current status

**Not Verified.** The MongoDB Atlas plan and backup settings could not be inspected. No backup was created, downloaded, or restored, and no production collections were queried. Do not claim that automated backups are configured.

## Required operating procedure

1. Have the database owner identify the production Atlas project, cluster, plan, and permitted backup features in the Atlas dashboard.
2. Configure a recurring Atlas snapshot/backup policy supported by that plan. Record its owner, frequency, retention, encryption, and alert/failure process.
3. Restrict backup and restore permissions to named operators; use MFA and encrypted storage. Never store database dumps in GitHub, the app's `public` folder, or Vercel temporary storage.
4. Before a risky data operation, take a fresh backup/snapshot and verify its completion in Atlas.
5. Test recovery by restoring into a separately named, isolated database. Never restore test data over production.
6. Validate customer counts and references, delivery history, historical prices, billing, payments, bottle transactions, expenses, settings, and relevant indexes. Have the business owner approve any comparison of totals.
7. Record backup and restore-test dates, retention, recovery owner, and recovery contact in the client's private operational records.

## Tool-based backup fallback

If the selected Atlas plan does not provide suitable managed backups, the database owner should use an approved, current MongoDB Database Tools release from a trusted machine. Use a protected credential/configuration mechanism rather than placing a password or URI in shell history, source files, or logs. Write an encrypted archive outside the repository, verify its integrity, and restrict access. Confirm the tool's documented consistency behavior and options for the actual cluster before relying on a dump as a recovery point.

No `mongodump` execution was performed. The correct production target and backup permissions were not verified.

## Recovery runbook

1. Declare the incident, pause application writes through an owner-approved procedure, and preserve the original database.
2. Select a known-good snapshot/backup and restore it to a new isolated target.
3. Verify collections, indexes, references, and financial summaries; investigate discrepancies without silently rewriting historical records.
4. Obtain business-owner approval before directing the application at the recovered database.
5. Change the production `MONGODB_URI` only with explicit approval, then perform read-only health and login checks.
6. Preserve the original production database until recovery is confirmed and the owner authorizes its disposition.

Application rollback does not roll database records back. See [rollback-guide.md](./rollback-guide.md).
