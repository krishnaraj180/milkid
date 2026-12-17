# Milkid Manager — Client Acceptance Testing

**Status:** Client UAT not started. No client feedback or approval has been received.  
**Environment:** Source-level checks and public unauthenticated pages only. Production credentials and business records were not accessed or changed.

## Safe test setup

1. Provision a separate MongoDB database for Preview/UAT. Do not copy production data or use the production URI.
2. Store the test URI and a separate test `AUTH_SECRET` only in approved local/Preview secret storage. Do not paste credentials into chat, test output, or documentation.
3. The current unit tests do not consume `MONGODB_TEST_URI`, and no local MongoDB server was available. Database-backed acceptance scenarios below are therefore blocked until a safe test database and authenticated test account are provided.
4. Use synthetic customer names and transactions only in that isolated environment. Never create sample financial entries in production.
5. Client-led production tests, if later authorized, must be genuine business activity and must not be used as destructive test data.

## Acceptance matrix

| Area | Expected result | Actual evidence | Status |
|---|---|---|---|
| Client business name, logo, contact/address, current price, quantities, timezone, report branding | Client-approved details appear correctly without changing historical delivery prices. | Source uses the Milkid logo and `Asia/Kolkata`; customer quantity is a positive integer in mL. Client details, deployed settings, default prices, and report branding were not confirmed. | Not Verified |
| Administrator login and sessions | Client signs in, refreshes, logs out/in; invalid credentials are rejected; old sample credentials fail. | Source uses bcrypt-backed MongoDB credentials and session-version checks. No production login or credential test was performed. | Blocked |
| Today dashboard | Values match actual business records for the Kolkata business date. | Asia/Kolkata date logic has deterministic tests; production dashboard data and authenticated refresh were not examined. | Blocked |
| Customer management | Client adds, edits, searches, views history, and deactivates a synthetic test customer; history remains. | Validation code reviewed; no database-backed customer workflow was run. | Blocked |
| Daily delivery | Only actual deliveries are marked complete; dates, amounts, price snapshots, and summaries remain consistent. | Financial helper tests passed; no authenticated delivery workflow or production record was touched. | Blocked |
| Bottle balance | 10 issued minus 7 returned yields 3; invalid returns are rejected. | Deterministic unit test passed for 10 → 3 and rejects negative balances. No database transaction was run. | Passed (automated only) |
| Monthly billing | 30 delivered litres at ₹60/L totals ₹1,800; skips and historical prices are respected. | Synthetic billing calculation tests passed, including historical price changes and requested billing examples. No client data was queried. | Passed (automated only) |
| Payments | ₹1,800 bill less ₹1,000 payment leaves ₹800; full payment clears balance; duplicate and concurrent submissions are safe. | Partial/full arithmetic is unit-tested. Persistence, duplicate clicks, overpayment race, and concurrency were not tested against a database. | Blocked |
| Costs and profit | Actual expense entries are clearly separate from 30-day estimates; totals are understandable. | Cost calculation tests passed. Expense creation/history and client interpretation were not verified in an authenticated environment. | Blocked |
| PDF export | Report period, totals, Tamil names, ₹ symbol, page layout, and mobile download are correct. | Local PDF parser and regression tests pass for Tamil/₹ Unicode maps and multipage output. A browser returned the sample as `application/pdf`; its built-in viewer did not render a usable visual preview. Client visual/mobile acceptance and production generation remain unverified. | Not Verified |
| Multi-user use | 2–4 authorized sessions see consistent records without duplicates or lost updates. | No separate test database or authenticated accounts were available. The current admin-role setup does not demonstrate separate operator accounts; payment concurrency remains a risk. | Blocked |
| Mobile usability | Client completes workflows on Android Chrome/iPhone Safari and desktop without overflow or broken downloads. | Four public auth pages passed simulated viewport checks at 320, 360, 390, 430, 768, 1024, and 1440 px. No physical device or protected business workflow was tested. | Not Verified |
| Home-screen access/offline | Shortcut opens the site; no offline claim unless implemented. | No manifest or service worker was found. Shortcut instructions are prepared; offline support is not implemented/verified. | Not Applicable (offline); shortcut pending client test |
| Optional AI/email/WhatsApp | Disabled optional features make no provider calls; no automatic report delivery. | Source defaults and unit tests show optional AI flags off. Production flags were not inspected; automated WhatsApp/report email delivery was not found. | Not Verified in production |
| Backup and recovery | Backup policy is active and a restore to an isolated database succeeds. | No backup or restore was performed; Atlas settings were not inspected. | Blocked |
| Client feedback/training | Client provides feedback and independently completes the workflow after training. | Feedback not collected; training guide prepared but training not delivered. | Not Started |

## Local regression checks

- `npm test`: 33 passed, 0 failed.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed; Node.js 24/Turbopack emitted a non-blocking worker-thread fallback warning.
- `npm audit --omit=dev`: 0 vulnerabilities reported.
- `npm run lint`: unavailable; no lint script exists.

These are local code checks, not client acceptance. No production deployment, credentials, database records, backups, or financial writes were used.

## Client execution record

Complete this section during a supervised UAT session. Do not enter credentials in this document.

- Client/operator:
- Date and device/browser:
- Test database/environment:
- Scenarios completed:
- Issues and reproduction steps:
- Client comments:
- Client acceptance decision:
- Follow-up owner and due date:
