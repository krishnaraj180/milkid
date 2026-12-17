# Milkid Manager — Environment Variables

## Production values were not inspected

The Vercel dashboard was not accessible during this review. The table below describes variables referenced by source and the safe local sample, not the variables actually configured in Vercel. Never paste production values into chat or commit them.

## Required application variables

| Name | Required | Purpose / safe handling |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string; the application selects `milkid_db`. Store only in server-side secret storage. Never use it for synthetic tests. |
| `AUTH_SECRET` | Yes | Auth.js signing/encryption secret; source requires at least 16 characters. Generate a unique high-entropy secret (32 random bytes recommended). Keep it server-side. |
| `AUTH_URL` | Optional for core app; required by account-email flows | Canonical HTTPS application origin used to construct password-reset and email-verification links. |
| `APP_TIMEZONE` | No | Business date timezone; defaults to `Asia/Kolkata`. |
| `NODE_ENV` | Platform-managed | Runtime environment. Do not expose it through `NEXT_PUBLIC_*`. |

## Optional account email

| Name | Purpose |
|---|---|
| `RESEND_API_KEY` | Enables Resend calls for user-triggered password-reset, email-change, and test-email flows. Empty/unset disables sending and those flows return a configuration error. |
| `EMAIL_FROM` | Verified sender address required with `RESEND_API_KEY`. |

The application does not show automatic email-report delivery. Authentication email is a separate existing capability. Production configuration was not inspected, so whether these calls are currently enabled is **Not Verified**.

## Optional AI and feature controls

Keep these unset or explicitly `false` for disabled optional features:

| Name | Default in feature logic | Purpose |
|---|---|---|
| `AI_ENABLED` | Off unless enabled | Global AI provider gate. |
| `AI_ASSISTANT_ENABLED` | Off unless enabled | Assistant gate. |
| `AI_INSIGHTS_ENABLED` | Off | Insights gate. |
| `VOICE_ENABLED` | Off | Voice-entry gate. |
| `RECEIPT_SCANNER_ENABLED` | Off | Receipt scanner gate. |
| `FORECAST_ENABLED` | Off | Forecast gate. |

`GEMINI_API_KEY`, `GROQ_API_KEY`, `AI_PROVIDER`, `AI_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_TOOL_CALLS`, `AI_MAX_OUTPUT_TOKENS`, `AI_DAILY_REQUEST_LIMIT`, `VOICE_DRAFT_EXPIRY_MINUTES`, `RECEIPT_MAX_IMAGE_MB`, and `RECEIPT_MAX_PDF_MB` are optional provider/feature settings. Provider credentials are not required when the relevant features are disabled. The deployed values were not read.

The sample receipt caps (10 MB image / 15 MB PDF) exceed Vercel's documented 4.5 MB default request-body limit. The receipt feature is off by default; confirm any project-level larger-body configuration or reduce the caps before enabling it.

The former `VOICE_MAX_RECORDING_SECONDS` sample setting had no source-code consumer and was removed from `.env.example`; do not configure it as an application control.

No WhatsApp API credential or integration was found in the reviewed source paths. Existing message templates support manual use; no message was sent.

## Repository and exposure checks

- `.env.example` contains placeholders, has email and AI provider keys blank/disabled, and is not a source of production credentials.
- `.env.local` exists locally, is ignored by `.gitignore`, and is not tracked. Its contents were deliberately not read.
- No `NEXT_PUBLIC_*` environment references were found in application source.
- A limited working-tree scan found no matches for common private-key, database-URI, GitHub-token, Google-key, or Resend-key patterns. This did not scan Git history or replace GitHub secret scanning.
- `MONGODB_TEST_URI` is not present in the process environment or used by the current tests. Do not set it to production.

## Safe setup

Copy `.env.example` to an ignored local `.env.local` and replace only the required placeholders with credentials from the appropriate isolated environment. In Vercel, scope secrets to the intended Production or Preview environment, use a separate database and `AUTH_SECRET` for Preview, and never create `NEXT_PUBLIC_` versions of secrets. No Vercel values were changed.
