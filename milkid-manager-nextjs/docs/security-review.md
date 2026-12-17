# Milkid Manager — Security Review

## Scope and safety

Reviewed authentication, selected protected API/input-validation paths, feature gating, dependency audit results, and repository configuration. This was a source review, not a penetration test. No production secrets, database contents, or Vercel settings were accessed; no production credential was changed.

## Authentication and credentials

- Administrator credentials are stored in MongoDB. Password verification uses bcrypt; no insecure default credential fallback was found in the reviewed implementation.
- Auth.js uses JWT sessions with a seven-day maximum lifetime. Protected API paths check the current session version. The credential update script reuses the password hash mechanism, preserves the administrator ID, and increments the session version; the bootstrap script refuses to create another administrator if one exists.
- These flows were reviewed in source, not exercised with a real test user. New/old credential acceptance, logout, expiry, and session invalidation therefore remain unverified at runtime.
- The current user/role and bootstrap design does not demonstrate provisioning or independently testing 2–4 operator accounts.
- Initial administrator creation now uses hidden terminal input; both seed/update paths share the same password-strength validator. No seed or credential-update command was executed.

## Findings and mitigations

- Relevant request schemas now validate real calendar dates/months, not just string shapes. Negative and fractional transaction values are rejected where applicable.
- Payment, expense, and bottle idempotency comparisons reject a reused key when the transaction details differ.
- AI receipt and voice execution paths now enforce feature/global enablement. AI features default off in the tested feature-flag logic.
- `npm audit --omit=dev` reported zero production dependency vulnerabilities.
- No clear NoSQL injection or stored-XSS issue was identified in the reviewed paths; this is not a whole-application guarantee.

## Remaining security and integrity risks

- Login throttling uses an in-memory process-local map, so limits do not coordinate across Vercel instances or survive restarts.
- No Content Security Policy was found in the reviewed configuration.
- The public health endpoint reports whether the database is connected and includes a timestamp. It exposes no credentials or records, but this operational detail could be reduced if public monitoring does not require it.
- Payment balance validation and insertion are separate operations and may race under concurrent requests. AI action confirmation can also race for customer creation. Neither was reproduced because no isolated database was available.
- The integration/E2E test environment, production security headers, Vercel environment-variable scope, HTTPS behavior, and Atlas network access were not verified.
- Authentication email delivery remains a supported user-triggered flow; no automatic reporting email integration was identified. Provider behavior and production settings were not exercised.

## Required before handover

Use an isolated test database to test authentication, protected APIs, duplicate submissions, and concurrent payments. Review shared rate limiting and CSP with the deployment owner. Verify Vercel Production/Preview secrets and the selected Vercel plan. Do not test credentials or writes against production.
