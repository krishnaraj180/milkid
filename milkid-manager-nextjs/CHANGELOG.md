# Changelog

All notable changes to Milkid Manager are documented here.

## [1.0.0] - 2026-12-20

Release preparation for the approved private dairy-management scope.

### Included

- Today delivery tracking and glass-bottle transactions.
- Customer management, monthly billing, payment tracking, and balances.
- Costs, recorded expenses, and estimated profit.
- PDF report generation and manual sharing.
- Authenticated management pages and protected API routes.
- Optional AI, voice, receipt-scanner, forecasting, and scheduled-job controls remain disabled by default.
- Release, deployment, backup, maintenance, and client-handover documentation.

### Verification status

- `npm.cmd run typecheck`: passed.
- `npm.cmd run build`: passed locally; Next.js emitted a Node.js 24 worker-thread fallback warning.
- `npm.cmd test`: blocked in the current environment by Node.js `uv_os_get_passwd` / ENOMEM before tests ran.
- `npm.cmd run lint`: unavailable; no lint script is defined in `package.json`.
- Production credentials, Vercel/Atlas settings, backup/restore, and client acceptance remain unverified.

This release is prepared locally only. The `v1.0.0` Git tag and production deployment require explicit approval.
