# Milkid Manager — Deployment Rollback Guide

## Current status

Vercel dashboard access was skipped, so the actual project, deployment list, and rollback controls were not inspected. No deployment or rollback was performed. The production URL responded to read-only checks, but the latest deployed commit is unknown.

## Safe application rollback

1. Obtain the deployment owner's approval and identify the last known-good Vercel deployment by URL and commit SHA in the Vercel dashboard.
2. Review the release's database/schema changes before rollback. Do not assume that application code rollback reverses database changes.
3. Use Vercel's rollback/redeploy controls for the selected deployment; do not change production environment variables or database data as part of a code rollback without separate approval.
4. Verify the resulting deployment URL, HTTPS, `/api/health`, redirect to login, and an authorized login only with owner approval.
5. Review the new deployment/runtime logs and record the rollback deployment and reason.

## Database safety

- Preserve all production records; do not restore a backup over production merely to reverse an application release.
- If data corruption is suspected, pause writes and follow the separate isolated recovery procedure in [backup-and-restore.md](./backup-and-restore.md).
- Test application/database compatibility on an isolated restored copy before changing production traffic.

The current local worktree contains uncommitted changes on `fix/final-production-testing`; it was not deployed. Do not promote that worktree as part of an incident rollback.
