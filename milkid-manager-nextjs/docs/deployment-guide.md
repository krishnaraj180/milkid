# Milkid Manager — Production Deployment & Handover Guide

## 1. GitHub Repository Setup
1. Create a **private** repository (`milkid-manager`) under the client's GitHub account.
2. Verify `.gitignore` excludes `.env*`, `node_modules/`, `.next/`, and any `milkid-backup-*.json` files.
3. Push the `main` branch and enable branch protection on `main` (require CI checks from `.github/workflows/ci.yml`).

## 2. MongoDB Atlas Production Setup
1. Create a production cluster under the client's Atlas account (enable automated daily backups if on M10+).
2. Create a least-privilege database user with `readWrite` access to `milkid_db` only.
3. Restrict **Network Access** to Render's outbound IPs (avoid `0.0.0.0/0` in production).

## 3. Render Web Service Setup
1. In Render, create a **New Web Service** connected to your private GitHub repository (or use `render.yaml`).
2. Configure:
   - **Runtime:** Node.js
   - **Build Command:** `npm ci && npx next build --webpack`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Set **Environment Variables** in Render:
   - `NODE_ENV=production`
   - `APP_TIMEZONE=Asia/Kolkata`
   - `MONGODB_URI=<your-production-atlas-srv-uri>`
   - `AUTH_SECRET=<32+-char-random-secret>`
   - `AUTH_URL=https://<your-render-or-custom-domain>`
   - `RESEND_API_KEY=<your-resend-api-key>`
   - `EMAIL_FROM=<verified-sender-address>`

   Configure a verified sender/domain in Resend. These email settings power login-email verification and password-reset links.

## 4. Custom Domain & HTTPS
1. Add your custom domain (e.g. `manager.milkid.in`) in Render → **Settings → Custom Domains**.
2. Add the DNS `CNAME` / `A` record provided by Render at your domain registrar.
3. Wait for Render to provision the TLS/HTTPS certificate, then update `AUTH_URL` to `https://<your-custom-domain>`.

## 5. Initial Administrator & Data Cutover
1. Run `npm run create-admin` against the production `MONGODB_URI` to create the client's administrator account.
2. If migrating legacy `localStorage` data:
   - `npm run validate-legacy -- backup.json`
   - `npm run migrate-legacy -- backup.json` (dry-run)
   - `npm run migrate-legacy -- backup.json --apply`
   - `npm run reconcile-data -- backup.json`

## 6. Rollback Procedure
- **Code rollback:** In Render → **Deploys**, click **Rollback to this deploy** on the last verified commit.
- **Database recovery:** Restore from MongoDB Atlas snapshot into an isolated database first, verify, and never overwrite post-cutover transactions without approval.
