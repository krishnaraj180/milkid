# Milkid Manager Production Audit

> Historical Phase 2 snapshot. The Tamil/₹ PDF font limitation identified below was corrected in the Phase 4 local worktree and covered by automated Unicode-map tests. This later correction has not been deployed or visually accepted by the client.

## Scope and safety

This audit is based on the checked-out source and local validation only. No production credentials, environment-variable values, MongoDB data, or Vercel settings were read. No production login, database write, backup, restore, or deployment was attempted. Existing customer and financial records were not modified.

## Findings recorded before implementation

### Critical business and usability findings

- The application has Today, Customers, Money, and Costs pages. Message-template APIs exist, but there is no Messages page; the user has confirmed that a Messages website section is not required.
- Costs has planning assumptions and a recorded-expenses list. Manual expense entry is not available in the UI. The only expense-entry UI is the optional receipt scanner, which defaults off, although the expense API accepts manual records.
- Client documentation is stale: it describes an Account Security section that is no longer present, and lists Messages despite there being no Messages UI.
- The deployment guide is Render-specific, while the requested production host is Vercel. No deployment-host configuration was queried.
- Both PDF builders silently limit output to 48 lines, so larger customer or delivery reports omit records. Non-ASCII characters, including Tamil, are replaced with spaces.
- Receipt extraction checks the receipt-scanner flag, but does not check the global AI-disabled setting before making a Gemini request. This can make a provider request when the scanner flag is enabled even if `AI_ENABLED=false`.

### Security and integrity observations

- Admin credentials are MongoDB-backed. Passwords are verified with bcrypt; the existing credential-update script reuses the hash mechanism and increments the session version. The Auth.js JWT lifetime is seven days, and protected API requests check the current session version.
- Login attempts are limited in a process-local map. This is not a shared limit across Vercel serverless instances and should not be treated as a durable production abuse control.
- Reviewed protected business APIs use administrator authorization and schema validation. No clear NoSQL injection or stored-XSS issue was found in the reviewed paths. Security headers exist, but no Content Security Policy was found.
- Expense idempotency returns a matching key's existing record without checking that the submitted payload matches it. Payment idempotency does check key conflicts.
- Payment overpayment validation reads existing billing totals before inserting the payment; concurrent requests can race. This requires an isolated MongoDB concurrency test before quantifying or changing behavior. Credits are a supported business outcome when explicitly confirmed.
- AI action drafts are checked for ownership and expiry, but their confirmation endpoint does not re-check whether voice actions are currently enabled. Customer-creation drafts also use fallback values for missing data. AI features default off.
- Monthly PDF/report and multiple-user behavior cannot be validated against production or an isolated MongoDB database in this environment.

### Financial, database, performance, and deployment observations

- Core calculations use integer paise and millilitres. Delivery records retain their quantity and unit-price snapshot; reversed payments are excluded from billing calculations. Delivery uniqueness is enforced by customer and date. Bottle updates use a MongoDB transaction.
- Estimated costs/profit are separate from recorded expenses; the estimates use a 30-day assumption. These should not be silently combined or interpreted as actuals.
- MongoDB connection reuse is implemented outside request handlers. The current connection uses `maxPoolSize: 10`; no production metrics or Atlas connection limits were available, so no pool tuning is justified.
- A production bundle build succeeds locally. This does not verify Vercel environment configuration, production database connectivity, TLS, plan limits, or deployed authentication.
- No local `mongodump` executable was found. Atlas backup policy and a restore drill were not verified.
- No live-device or browser viewport test, concurrent-user test, production latency baseline, or Lighthouse measurement was available at this stage.

## Baseline verification (before code changes)

| Check | Result |
|---|---|
| `npm run lint` | Not configured; npm reports a missing `lint` script. |
| `npx tsc --noEmit` | Passed. |
| `npm test` | Passed: 22 tests, 0 failures. |
| `npm run build` | Passed with Next.js 16.5.1 on Node.js 24.16.0. Next disabled the configured Turbopack worker-thread strategy and fell back to child processes. |
| `npm audit --omit=dev` | Passed: 0 production dependency vulnerabilities reported. |

## Final audit results

### 1. Existing application assessment

The application is a Next.js 16 / React 19 app with MongoDB/Mongoose, Auth.js credentials login, bcrypt password hashes, and server-protected management pages and APIs. Its user-facing modules are Today, Customers, Money, and Costs. Optional AI features are controlled by environment flags and default off.

### 2. Critical bugs identified

- Expense entry was unavailable from the UI while receipt scanning was disabled.
- Long PDFs silently omitted report lines.
- Receipt extraction could call Gemini despite an explicit global AI disable.
- Voice customer creation could proceed with fabricated fallback values; action confirmation did not re-check voice/AI enablement.
- Expense idempotency did not reject reuse of a key with different details.

### 3. Bugs fixed

- Added manual expense recording to Costs; receipt upload controls remain conditional on the receipt-scanner flag.
- Kept the website focused on its existing modules; no Messages page or navigation was added, per the user's clarification. Existing message APIs were left unchanged.
- Added mobile sign-out and clarified the browser-storage warning.
- Changed both PDF output paths to share a paginated builder with line wrapping; added a regression test that verifies three-page output includes the final record.
- Receipt extraction now requires both its feature flag and an enabled AI configuration. Global `AI_ENABLED=false` is case-insensitive.
- Voice action confirmation now checks current feature flags and validates required customer-creation details instead of using placeholder defaults.
- Expense idempotency now returns a conflict if an existing key is submitted with different expense details.
- Semantic calendar validation now rejects impossible dates and invalid months across delivery, payment, billing, bottle, legacy, report, and AI input schemas. Invalid billing-month queries return HTTP 400 instead of silently using the current month.
- Bottle balance arithmetic is shared and rejects invalid quantities and negative balances. Payment, expense, and bottle idempotency comparisons now reject changed transaction details for a reused request.
- Updated client and deployment instructions for the current UI, Vercel, manual expense entry, credential handling, and backup/recovery steps.
- No existing API contract was changed; the new workflows use the existing protected endpoints and services.

### 4. Security review

Credentials remain MongoDB-backed with bcrypt verification and no insecure default credential fallback found. The existing update script preserves the administrator record and increments its session version; the bootstrap script refuses to create another admin once one exists. Neither production credentials nor production login were exercised, so rejection of old credentials and success of new credentials are not empirically verified.

Protected routes use administrator authorization and validated inputs in the reviewed paths. No clear NoSQL injection or stored-XSS issue was found. AI receipt and voice execution now respect current global/feature enablement. Remaining security limitations include process-local login rate limiting (not global across Vercel instances) and no Content Security Policy. These warrant remediation/review before production handover.

### 5. Functional test results

Source and build review covers the four intended user-facing modules. There is no separate Settings page; the Costs module contains the cost-planning settings. Unit tests cover calculations and billing behavior. The new expense form compiled but could not be exercised against an authenticated isolated database. No production business operation was performed.

### 6. Financial calculation test results

Existing deterministic tests passed for integer paise/millilitre conversion, daily delivery summaries, monthly billing, historical delivery-rate snapshots, reversed-payment exclusion, and estimated costs/profit. No production records were changed. Payment-overpayment behavior under concurrent requests remains untested and may race between the balance read and payment insert.

### 7. Multiple-user test results

Not run: no isolated MongoDB test database was available. Duplicate delivery uniqueness and transactional bottle updates are implemented; payment idempotency is enforced by a unique key. Cross-session consistency, concurrent payment limits, and AI draft confirmation races still require isolated database testing.

### 8. Mobile responsiveness results

A local production build was served with dummy database settings. Login, forgot-password, reset-password, and verify-email pages returned HTTP 200 at 320px, 360px, 390px, 430px, 768px, 1024px, and 1440px. All 28 viewport/page checks had document and body widths equal to the viewport. This is simulated browser testing, not physical-device testing. Protected pages and business workflows could not be inspected without an isolated authenticated database.

### 9. Performance measurements

The production build emitted 22 static chunk files totaling 976,533 raw bytes; the largest individual chunk was 229,533 bytes. This is a local artifact-size snapshot, not a compressed transfer size or before/after comparison. No production latency, request count, Lighthouse score, or database query timing was measured. MongoDB connection reuse exists and currently sets `maxPoolSize: 10`; no tuning was made without production metrics. The supplied logo remains approximately 1.7 MB and was not recompressed.

### 10. Database integrity

No production or test database was queried or modified. Customer, delivery, billing, payment, bottle, and expense preservation therefore cannot be confirmed from live data. Existing calculations and data model relationships were reviewed in source only.

### 11. Disabled-feature verification

Unit tests confirm optional AI feature defaults are off. Receipt extraction now refuses requests if either its scanner flag or global AI configuration is disabled. No provider request was made during validation. Automatic email/WhatsApp reporting and scheduled AI jobs were not found in the reviewed application paths; email remains used for supported authentication flows.

### 12. Automated test results

- `npm test`: passed, 31 tests, 0 failures (includes validation, billing, bottle-balance, idempotency, feature-flag, PDF-pagination, and rate-limit unit tests).
- `npx tsc --noEmit`: passed.
- `npm run lint`: unavailable; `package.json` has no `lint` script.
- `npm audit --omit=dev`: 0 production dependency vulnerabilities reported after changes; dependency manifests were not changed.

### 13. Production build status

`npm run build` passed on Node.js 24.16.0 with Next.js 16.5.1. Next emitted a non-blocking warning that its configured Turbopack worker-thread strategy is disabled on this Node version and fell back to child processes.

### 14. Vercel compatibility

The local production build passes and the runtime is Node.js-compatible. Public authentication pages served locally using dummy database settings. Vercel settings, deployed functions, environment variables, Atlas connectivity, HTTPS, logs, plan limits, and persistence across redeployments were not inspected. Vercel's current terms restrict Hobby to personal or non-commercial use; confirm the client's plan and applicable data-use terms before handover.

### 15. Backup and recovery

No backup or restore was performed; Atlas backup availability and retention are unknown, and `mongodump` was not installed locally. The deployment guide now describes an isolated restore procedure. A real backup and restore drill remain handover prerequisites.

### 16. Remaining issues and limitations

- Replace process-local login rate limiting with a shared production control and review CSP policy.
- In an isolated database, test concurrent payment overpayment checks and simultaneous AI action confirmation; the latter can still race for customer creation.
- Verify backup retention and complete an isolated restore drill.
- Run authenticated end-to-end tests for all five modules and all protected APIs against synthetic data.
- Verify Vercel Production/Preview variables, Atlas access, production login, password reset email, and deployed health behavior with the owner.
- Confirm the Vercel plan permits this commercial business use and review applicable content/model-training terms.
- Tamil characters are still not supported by the built-in Courier PDF font and are rendered as spaces.
- Actual operating expenses remain separate from estimated cost/profit figures by design.

### 17. Files modified

The current worktree changes are not committed. They include:

- API routes: `src/app/api/ai/actions/confirm/route.ts`, `src/app/api/ai/receipts/extract/route.ts`, `src/app/api/ai/voice/interpret/route.ts`, `src/app/api/billing/[customerId]/route.ts`, `src/app/api/bottles/route.ts`, `src/app/api/expenses/route.ts`, and `src/app/api/payments/route.ts`.
- UI: deleted `src/components/expenses/ReceiptScanner.tsx`; added `src/components/expenses/ExpenseEntry.tsx`; updated `src/components/layout/ManagementShell.tsx`, `src/components/layout/PageHeader.tsx`, and `src/features/costs/CostsView.tsx`.
- Business logic and models: `src/lib/ai/config.ts`, `src/lib/ai/receipts/schemas.ts`, `src/lib/ai/tool-registry.ts`, `src/lib/ai/voice/intent-registry.ts`, `src/lib/calculations/bottles.ts`, `src/lib/idempotency.ts`, `src/lib/pdf.ts`, `src/models/BottleTransaction.ts`, `src/models/Delivery.ts`, `src/models/Expense.ts`, and `src/models/Payment.ts`.
- Validation and tests: `src/validators/billing.validator.ts`, `src/validators/bottle.validator.ts`, `src/validators/date.validator.ts`, `src/validators/delivery.validator.ts`, `src/validators/legacy-data.validator.ts`, `src/validators/payment.validator.ts`, `src/validators/report.validator.ts`, `tests/api-validation.test.js`, `tests/auth-validator.test.js`, `tests/milkid.test.js`, and `tests/rate-limit.test.js`.
- Configuration and docs: `package.json`, `docs/client-user-guide.md`, `docs/deployment-guide.md`, `docs/production-audit-report.md`, `docs/final-test-report.md`, `docs/bug-fix-report.md`, `docs/security-review.md`, `docs/performance-report.md`, `docs/known-limitations.md`, and `docs/production-readiness.md`.

### 18. Client handover readiness

**Classification: Not ready for production handover.** The source/build checks pass, and the app can proceed to controlled client acceptance testing in an isolated Preview environment. Do not treat production credentials, live business data, backup/recovery, concurrency, or Vercel configuration as verified until the remaining items above are completed.
