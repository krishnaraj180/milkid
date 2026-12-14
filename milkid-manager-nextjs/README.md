# Milkid Manager

Internal dairy business management system built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **MongoDB Atlas (Mongoose)**, and **Auth.js**.

## Setup & Environment

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   - `MONGODB_URI`: MongoDB Atlas SRV connection string
   - `AUTH_SECRET`: 32+ character random secret (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `AUTH_URL`: `http://localhost:3000` (or production URL)
   - `APP_TIMEZONE`: `Asia/Kolkata`
3. Create the administrator account:
   ```bash
   npm run create-admin
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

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
