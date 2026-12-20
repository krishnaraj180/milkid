# Milkid Manager

Internal dairy business management system built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **MongoDB Atlas (Mongoose)**, and **Auth.js**.

## Release and handover status

Version **1.0.0** is prepared locally but is not deployed or Git-tagged. The final release report is [docs/final-release-report.md](docs/final-release-report.md). It records the exact verification status and remaining blockers; do not treat local build results as production or client acceptance.

Client instructions are in [docs/user-manual.md](docs/user-manual.md). Developer and operating procedures are in [docs/developer-guide.md](docs/developer-guide.md), [docs/deployment-guide.md](docs/deployment-guide.md), [docs/backup-and-restore.md](docs/backup-and-restore.md), and [docs/maintenance-guide.md](docs/maintenance-guide.md).

## Setup & Environment

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   - `MONGODB_URI`: MongoDB Atlas SRV connection string. URL-encode special characters in the database password.
   - `AUTH_SECRET`: 32+ character random secret (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `APP_TIMEZONE`: `Asia/Kolkata`
   - `AUTH_URL`, `RESEND_API_KEY`, and `EMAIL_FROM` to enable password reset and login-email confirmation through Resend.
3. Create the initial administrator account (only when no administrator exists):
   ```bash
   npm run create-admin
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

### Updating an existing administrator's credentials

Administrator credentials are stored in MongoDB, not in Vercel environment variables. Do not add client email or password variables to Vercel. The updater uses the existing `MONGODB_URI` and `AUTH_SECRET` application variables; `AUTH_SECRET` must be present because the shared environment validator requires it.

Deploy this code to Vercel before updating production credentials so the session-version checks are active. Then, on a trusted machine with Vercel CLI access, pull the production environment into the ignored local `.env.local` file and run the update command:

```bash
vercel env pull .env.local --environment=production
npm run update-admin-credentials
```

The script asks for the current and new email, reads the new password without echoing it, validates the account and email uniqueness, and requires a final confirmation before writing. It hashes the password with bcryptjs (12 rounds), preserves the user ID and role, clears outstanding email/password reset tokens, and invalidates existing sessions. The initial-admin script refuses to create another administrator once one exists. Do not pass credentials as command-line arguments, commit `.env.local`, or run this against production until you have verified the selected Vercel environment and explicitly approved the update.

Afterward, test the new login in the production site, confirm the prior credentials are rejected, and confirm any previously signed-in browser is sent back to login when it requests a protected page or API. The updater changes only the administrator document; business records are not changed. If rollback is needed, run the same updater again using the current login email, the desired rollback email, and a fresh password. This preserves the administrator ID and invalidates sessions again.

### Vercel deployment

- Add `MONGODB_URI` and `AUTH_SECRET` to the Vercel project's Environment Variables for each deployment environment you use, then redeploy.
- Leave `AUTH_URL` unset on Vercel unless you need to override it; never set it to `http://localhost:3000` in production.
- Make sure MongoDB Atlas network access permits connections from your Vercel deployment. Prefer configured Vercel egress IPs or a private connection where available.

## Legacy Data Migration & Reconciliation

1. **Validate** a legacy `milkid` JSON backup (read-only):
   ```bash
   npm run validate-legacy -- path/to/milkid-backup.json
   ```
2. **Dry-Run** (previews counts & conflicts without writing):
   ```bash
   npm run migrate-legacy -- path/to/milkid-backup.json
   ```
3. **Apply** (idempotent import into MongoDB `milkid_db`):
   ```bash
   npm run migrate-legacy -- path/to/milkid-backup.json --apply
   ```
4. **Reconcile** (compares legacy totals vs MongoDB):
   ```bash
   npm run reconcile-data -- path/to/milkid-backup.json
   ```

## Verification Commands

- `npm run typecheck` — TypeScript strict check
- `npm test` — Unit tests (`node --test`)
- `npm run build` — Production build
