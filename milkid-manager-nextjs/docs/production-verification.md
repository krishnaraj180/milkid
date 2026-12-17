# Milkid Manager — Production Verification

**Checked:** 2026-12-17. This is a read-only source/public-endpoint audit. No production credentials were inspected or changed, and no business records were read or written.

## Status

| Area | Status | Evidence / limitation |
|---|---|---|
| Public website | Passed (limited) | `https://milkid-manager-nextjs.vercel.app/` responded and redirected to `/today`, then `/login`. This URL is also the prior sample `AUTH_URL`; Vercel's domain list was not accessible, so the canonical project domain is not confirmed. |
| HTTPS | Passed (public check) | The public login page and health endpoint were fetched over HTTPS. Certificate and security-header details were not separately inspected. |
| Database health | Passed (health only) | Public `GET /api/health` returned `ok: true` and `database: connected`. This confirms the health handler's connection check only, not collection contents, permissions, or data integrity. |
| Unauthenticated page/API protection | Passed (limited) | `/today` redirected to `/login`; unauthenticated `GET /api/customers` returned 401. No valid user login was performed. |
| Public authentication-page responsiveness | Passed (simulated) | `/login`, `/forgot-password`, `/reset-password`, and `/verify-email` returned 200 at 320, 360, 390, 430, 768, 1024, and 1440 px. All 28 checks had no horizontal overflow. This is browser viewport simulation, not physical-device testing. |
| Production login/session | Not Verified | No production credentials were supplied or tested. Logout, expiry, secure-cookie attributes, and session-version invalidation were not exercised in production. |
| Vercel project, connected repo, root, framework, Node version, production branch, domain settings | Blocked | The Vercel dashboard required sign-in; dashboard inspection was skipped. The app package is inside `milkid-manager-nextjs/`; no `vercel.json` is present in the repository. |
| Latest deployed commit | Not Verified | GitHub `main` currently points to [`7e35ebd`](https://github.com/krishnaraj180/milkid/commit/7e35ebdd1e5170d2e4fa0152ad40270b6d97a58f). Vercel's deployed SHA is unknown. The local `fix/final-production-testing` worktree is uncommitted and was not deployed. |
| GitHub branch controls | Failed / risk | GitHub metadata reported `main` as not protected. The GitHub Actions API returned no workflow runs, although the repository contains `.github/workflows/ci.yml`; CI execution is not verified. |
| Vercel environment variable names/values | Not Verified | No production variable names or values were viewed. Code-required names are listed in [environment-variables.md](./environment-variables.md). |
| MongoDB Atlas plan, cluster identity, user roles, TLS, network access, indexes, storage, connection limits | Blocked | Production database inspection was declined. No Atlas metadata or documents were queried. Model index declarations in source are not proof that Atlas indexes exist. |
| Customer and financial-data integrity | Blocked | No customer, delivery, bottle, billing, payment, expense, or settings data was inspected. No production writes occurred. |
| Backups and restore | Not Verified | No Atlas backup configuration was inspected; no backup or restore was performed. See [backup-and-restore.md](./backup-and-restore.md). |
| Production runtime/deployment logs | Blocked | Vercel dashboard access was skipped; no production logs were retrieved. |
| Serverless payload compatibility | Partial | Current Vercel docs state 4.5 MB default request and response limits. The optional receipt route allows 10 MB images / 15 MB PDFs; PDF downloads buffer responses. Production configuration and actual report sizes were unavailable. |
| Optional feature flags in production | Not Verified | Source defaults and the safe sample environment were reviewed; deployed values were not accessible. |
| Multi-device/concurrent workflows | Not Verified | No authenticated accounts or isolated test database were available. |
| Messages/Settings UI | Not Applicable | The user previously declined a Messages website section. No Messages page or Settings page was added; message APIs remain protected, and cost-planning settings are within Costs. |

## Production checks performed

- Public root/login route and health endpoint were requested over HTTPS.
- Four public authentication pages were checked at all seven requested viewport widths; protected business pages were not authenticated or inspected.
- Unauthenticated protected-page and customer-API behavior was checked without credentials.
- `GET /api/messages` was deliberately not requested: its handler inserts missing template records, so that GET is not read-only.
- No login, customer lookup, financial query, file download, email, AI-provider, or other write operation was performed.

## Conclusion

Only public availability, a database-connected health response, and unauthenticated access behavior are confirmed. Deployment configuration, credentials, data integrity, backups, logs, and live feature settings remain unverified. Do not treat this report as approval to deploy or as a production-data audit.
