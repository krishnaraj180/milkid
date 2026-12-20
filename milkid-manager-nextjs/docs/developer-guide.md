# Developer Guide

## Architecture

Milkid Manager is a Next.js App Router application using TypeScript, React, Tailwind CSS, Auth.js credentials authentication, Mongoose, and MongoDB Atlas. User-facing management routes are under `src/app/(management)`. Domain services are under `src/services`; validation is under `src/validators`; calculations are under `src/lib/calculations`.

## Change policy

The v1.0 scope is frozen. Do not add AI delivery, WhatsApp/email delivery, multi-tenant SaaS, customer-facing website functionality, or new account-settings sections without a separately approved change request.

Preserve customer IDs, delivery history, billing records, payment history, bottle transactions, and existing relationships. Do not write directly to production for testing.

## Local workflow

```text
npm install
copy .env.example .env.local
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

The repository currently has no `lint` script. Use a separately approved lint-tool change before adding one; do not treat a missing script as a passed lint check.

## Authentication and data safety

Passwords are bcrypt-hashed in MongoDB. The administrator credential updater preserves the administrator ID, clears reset tokens, and increments the session version. Never put credentials in source, arguments, logs, GitHub, or documentation. Use an isolated database and secret for Preview and synthetic tests.

## Optional features

Feature flags in `src/lib/feature-flags.ts` and the environment configuration keep AI, voice, forecasting, receipt scanning, and scheduled AI work disabled by default. Disabled paths must not call providers or require provider credentials.

## Release checklist

Run the checks in [final-release-report.md](./final-release-report.md), obtain client and infrastructure confirmation, then request explicit approval before deployment or creating the `v1.0.0` tag.
