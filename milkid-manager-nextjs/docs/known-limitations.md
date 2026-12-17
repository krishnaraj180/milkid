# Milkid Manager — Known Limitations

- No isolated MongoDB test URI or local MongoDB server was available. Authenticated API persistence, full business workflows, concurrency, and database integrity were not tested.
- No E2E or database integration test runner is configured. The 31 passing tests are unit/schema/helper tests.
- Production records, credentials, Vercel settings, Atlas configuration, logs, backups, and restore procedures were not accessed or verified.
- Payment overpayment validation and payment insertion are not one atomic operation; simultaneous requests may race. AI action confirmation can also race during customer creation.
- Login throttling is process-local rather than shared across serverless instances. A Content Security Policy was not found.
- The current admin account bootstrap/role model does not establish support for separate 2–4 operator accounts; this must be resolved or explicitly accepted before multi-user handover.
- No physical-device tests, protected-page viewport checks, production latency baseline, Lighthouse run, or browser performance trace were collected.
- The current local branch embeds Noto Sans Latin/Latin-ext/Tamil fonts for generated PDFs. Automated PDF tests verify Tamil and ₹ Unicode maps and pagination; visual review in a real PDF reader, client mobile testing, and production verification remain pending. These changes have not been deployed.
- Estimated costs/profit are separate from recorded expenses and use a 30-day estimate. Do not interpret estimates as actual expenses or silently alter historical financial records.
- No backup or restore drill was performed. Atlas backup features and retention depend on the client's plan and remain unknown.
- The actual Vercel plan is unknown. Current Vercel terms restrict Hobby use to personal or non-commercial purposes. The current terms also state that content from Hobby or trial Pro accounts may be used for model training; review the terms and data implications before using such a plan for business data: [Vercel Terms of Service](https://vercel.com/legal/terms).
- No deployment was performed. The local build does not prove production environment configuration, database connectivity, or persistence after redeployment.
- No client feedback or approval has been collected, and client training has not been delivered.
