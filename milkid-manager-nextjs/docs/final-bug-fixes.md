# Milkid Manager — Final Bug Fixes

## Verified Phase 4 correction

| Defect | Root cause | Correction | Verification | Deployment/client status |
|---|---|---|---|---|
| Tamil customer/business text and the ₹ sign disappeared from generated PDFs. | The original PDF builder replaced every non-ASCII character with a space and used a built-in Courier font without Tamil glyphs. | Replaced the ASCII-only writer with Unicode font embedding using SIL Open Font License Noto Sans Latin, Latin-ext, and Tamil assets. Browser exports and server reports use the same PDF builder; the report API traces the static fonts into its serverless bundle. Reports now include the ₹ symbol. | Regression test parses the PDF, inflates its ToUnicode maps, checks Tamil and U+20B9 mappings, and verifies a 93-line report paginates to three pages. Local build and typecheck pass. | Local worktree only. No deployment or client visual acceptance. |
| Legacy nested PDF handlers remained inside customer/delivery rendering callbacks. | Stale duplicate handlers shadowed the active PDF controls and retained the old synchronous API. | Removed the unused duplicate blocks; the active PDF controls now await generation and report errors through the existing toast UI. | Full TypeScript check and build pass. | Local worktree only. |

## Not confirmed as fixed

No client feedback has been collected, and no authenticated database workflow was available. Payment concurrency, multi-user access, backup/restore, production credentials, mobile-device download behavior, and deployment settings remain unverified. Do not describe these as resolved.

## Checks run

- `npm test`: 33 passed, 0 failed.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed.
- `npm audit --omit=dev`: 0 vulnerabilities reported.
- `npm run lint`: unavailable because no lint script is defined.
