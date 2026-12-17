# Milkid Manager — Vercel Deployment, Backup, and Handover

## Before deploying

- GitHub currently reports `main` as unprotected. Enable branch protection and required status checks before production releases; the repository contains `.github/workflows/ci.yml`, but run history was unavailable during this audit.
- Use a separate MongoDB database and separate `AUTH_SECRET` for Preview deployments. Never point Preview or local testing at production data.
- The application requires Node.js 20.9 or later. Vercel should use a supported Node.js version for the project.
- The package root is `milkid-manager-nextjs/` within the repository. No `vercel.json` is present; the actual Vercel Root Directory and Node version were not inspected.
- The public candidate URL `https://milkid-manager-nextjs.vercel.app/` redirected to sign-in, and `/api/health` reported a connected database. The Vercel dashboard was not available, so the project's configured domain, deployment SHA, environment-variable names, and logs remain unverified.
- Do not deploy the uncommitted `fix/final-production-testing` worktree. No production settings or credentials were changed in this audit.
- The repository also contains a legacy `render.yaml`; do not create or migrate to a Render service based on that file.
- Current Vercel documentation sets a 4.5 MB default request-body and response-body limit. The optional receipt route allows 10 MB images / 15 MB PDFs in source, and PDF downloads are buffered. These paths are feature-gated and production use was not verified; before enabling receipt scanning or serving large PDFs, validate the project's plan/configuration and stay within the applicable request/response limits.
- Unicode PDF generation uses the licensed WOFF assets in `public/fonts/`; `next.config.ts` traces them into the report-generation function. Verify Tamil and ₹ PDFs in a Vercel Preview deployment before production use.
- Confirm the Vercel plan permits this commercial business use. Vercel's current terms restrict Hobby to personal or non-commercial use; they also describe model-training use of content for Hobby or trial Pro. Review the current [Vercel Terms of Service](https://vercel.com/legal/terms) and the client's data/privacy requirements before choosing a plan.
- No database integration tests currently consume a test URI. If a separate test database is provisioned, keep its URI in secure local/Preview environment storage and never use the production URI for tests.

## Vercel project configuration

If the existing Vercel project is retained, verify its current repository connection, Root Directory, framework, Node runtime, production branch, build settings, domains, and environment-variable scopes in the dashboard before changing anything. The local app package's build command is `npm run build`; Vercel manages the start command. Do not create a new project or configure a Render service as part of this guide.

Add these server-side environment variables in **Vercel → Project → Settings → Environment Variables**:

| Variable | Requirement |
|---|---|
| `MONGODB_URI` | Required. Atlas connection string for the `milkid_db` database. |
| `AUTH_SECRET` | Required. Generate a unique random secret of at least 16 characters, and keep it only in Vercel/local secret storage. |
| `AUTH_URL` | Optional in the project schema; when set, use the production HTTPS origin. |
| `APP_TIMEZONE` | Optional; defaults to `Asia/Kolkata`. |
| `RESEND_API_KEY` | Optional; required for supported password-reset and verification email delivery. |
| `EMAIL_FROM` | Optional; required with email delivery and must be an authorized sender. |

Generate a secret locally without putting it in source control:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Set production variables only for the Production environment. Use a separate test database and secret for Preview. Do not expose server secrets through `NEXT_PUBLIC_*` variables. Configure Atlas Network Access according to the Vercel plan's supported outbound-network guidance; avoid opening database access broadly unless the deployment provider's documented architecture requires it and the risk is explicitly accepted.

Optional AI features default off. Keep `AI_ENABLED`, `AI_ASSISTANT_ENABLED`, `AI_INSIGHTS_ENABLED`, `VOICE_ENABLED`, `RECEIPT_SCANNER_ENABLED`, and `FORECAST_ENABLED` unset or set to `false` unless the client explicitly approves enabling a feature. AI provider keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) are not required when AI features are disabled. The sample `.env.example` uses placeholders and leaves optional provider keys blank.

## Administrator credentials

Credentials are stored in MongoDB; the password is stored as a bcrypt hash. Never put a real password in source code, a command argument, deployment logs, or Git history. `create-admin` is bootstrap-only and refuses to create a second administrator; its initial password prompt is hidden. `update-admin-credentials` preserves the existing administrator ID and invalidates existing sessions by incrementing `sessionVersion`.

- Use `npm run create-admin` only when there is no administrator account. The script refuses to create another admin when one already exists.
- To update an existing administrator, use `npm run update-admin-credentials` from a trusted local terminal with the intended `MONGODB_URI` loaded from a protected local environment file. The script prompts for the email and hidden password, checks for duplicates, asks for explicit confirmation, preserves the existing user ID, and invalidates prior sessions.
- Do not run either command against production without the account owner's explicit approval and a verified recovery plan. Do not run credential changes from a Vercel build.

## Deploy and smoke-test

1. Run `npm ci`, `npx tsc --noEmit`, `npm test`, and `npm run build` locally. There is no `lint` script in the current package.
2. Deploy to a Preview environment backed by an isolated test database and verify login, logout, protected pages, a synthetic customer/delivery/payment/expense workflow, and PDF download.
3. Review Vercel build and function logs for errors; do not log environment values or passwords.
4. Promote to Production only after client approval. Verify production login and a read-only health check after deployment. Do not use production for synthetic write tests.
5. To roll back application code, use Vercel's deployment rollback to the last verified deployment. A code rollback does not roll back database writes.

Vercel dashboard settings and deployed logs were not inspected. The public health endpoint reported `database: connected`, but this is not a substitute for isolated write tests or data-integrity verification. See [production-verification.md](./production-verification.md), [environment-variables.md](./environment-variables.md), and [rollback-guide.md](./rollback-guide.md).

## Database backup and recovery

No backup was created or restore tested during this audit, and `mongodump` was not available in the local environment. Confirm the client's Atlas tier and its currently available backup/snapshot controls before handover; do not assume a particular plan includes automated backups.

1. In Atlas, configure the backup/snapshot policy available for the client's plan and record the retention period and owner.
2. Before a risky data migration, take an Atlas snapshot if the plan supports it. Otherwise have the database administrator create an encrypted backup using approved MongoDB Database Tools from a trusted machine.
3. Periodically restore a snapshot/backup into a **new isolated database**, not over production. Check customer counts, delivery history, billing, payments, bottle transactions, and expenses before treating the restore as verified.
4. For recovery, pause writes, restore to a separate database first, validate it, and obtain business-owner approval before directing the application to that database. Preserve the original production database until recovery is confirmed.
5. Record the backup date, restore-test date, retention, access owner, and recovery contact in the client's operational records. Restrict backup access because it contains personal and financial data.

## Legacy data migration

Only migrate a reviewed legacy backup into an isolated database first:

```powershell
npm run validate-legacy -- backup.json
npm run migrate-legacy -- backup.json
npm run migrate-legacy -- backup.json --apply
npm run reconcile-data -- backup.json
```

The migration command without `--apply` is a dry run. Verify reconciliation and obtain approval before any production migration.
