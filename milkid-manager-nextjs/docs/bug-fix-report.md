# Milkid Manager — Phase 2 Bug-Fix Report

## Fixes implemented

| Defect | Change | Evidence |
|---|---|---|
| Regex-only date checks accepted impossible calendar dates; invalid billing months could silently fall back to the current month. | Added calendar-aware date/month validation across relevant schemas and return HTTP 400 for an invalid billing-month query. | Date boundary and invalid-input tests; TypeScript check; production build. |
| Bottle arithmetic could be duplicated and invalid/negative balances were not consistently rejected. | Added a shared bottle-balance helper and use it in the bottle and AI action routes; missing AI bottle quantities are no longer defaulted to one. | Bottle balance and invalid-input unit tests. |
| An idempotency key could be reused with changed transaction details. | Shared payload comparison is used for payment, expense, and bottle retries; changed payloads are not treated as exact retries. | Idempotency unit tests. |
| Manual expense entry was unavailable while receipt scanning was disabled. | Added a manual expense form and kept optional receipt controls feature-gated. | Production build and TypeScript check; authenticated database workflow not run. |
| Long PDF reports could silently omit records. | PDF output is paginated and long lines are wrapped. | Phase 2 covered pagination; Phase 4 updates the regression test to check the 93-line page boundary and adds Tamil/₹ Unicode map checks. |
| Receipt/voice AI paths could run despite global/feature disablement or accept fallback customer data. | Enforced current AI/feature enablement and required customer details before confirming voice actions. | Feature-flag/schema tests and production build; provider calls were not made. |
| The initial administrator seed script echoed the password as it was typed. | Added a shared hidden-input prompt for both admin scripts and aligned bootstrap password validation with the existing credential validator. | Two focused tests verify no echo, raw-mode restoration, and cancellation; no credentials were changed. |

No Messages website page or navigation was added. Existing message APIs were left unchanged.

## Unresolved risks (not represented as fixed)

- Payment overpayment checks read the balance before inserting a payment; concurrent submissions may race. This requires an isolated database reproduction and a carefully reviewed atomicity fix.
- AI action confirmation may race when creating a customer. It was not tested against a database.
- Login rate limiting is process-local and is not shared across Vercel serverless instances.
- Protected workflow, payment duplicate prevention under concurrency, and database transactions were not exercised in an isolated test environment.

## Verification

`npm test`: 33 passed, 0 failed. `npx tsc --noEmit`: passed. `npm run build`: passed. `npm audit --omit=dev`: 0 vulnerabilities. `npm run lint`: unavailable because no lint script is defined.
