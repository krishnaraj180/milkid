# Milkid Manager — Hosting and Cost Review

**Reviewed:** 2026-12-17 using public provider documentation. The actual Vercel and MongoDB Atlas accounts/bills were not inspected.

## Existing Vercel

The request states the site uses Vercel Hobby, but the dashboard was unavailable, so the actual account plan is **Not Verified**. Current Vercel terms say Hobby is for personal or non-commercial use; if this commercial dairy application is on Hobby, that use is unsuitable. The same terms describe use of content for model training on Hobby or trial Pro accounts. Review the client's data/privacy requirements and terms before hosting business records there.

Public pricing lists Hobby at **$0/month** and Pro starting at **$20/month**, before any account-specific seats, usage, taxes, or add-ons. This is not a bill estimate. Do not upgrade without approval.

Sources: [Vercel Terms of Service](https://vercel.com/legal/terms), [Vercel Pricing](https://vercel.com/pricing).

## Zero-cost alternatives considered

### Cloudflare Workers + OpenNext

- OpenNext documents support for Next.js 16 and the Node.js runtime.
- The Workers Free plan lists 100,000 requests/day, 10 ms CPU per request, and 128 MB memory. The Paid Workers plan has a $5/month minimum.
- Cloudflare documents `node:net` as supported, but DNS and TLS APIs are only partially supported. This app uses Mongoose, MongoDB Atlas SRV/TLS connections, and Auth.js; successful production compatibility has not been tested.
- Cloudflare documents that outbound TCP connections do not come from its published IP ranges. Atlas network-access allowlisting and a secure, stable egress strategy therefore need explicit validation.
- The app also has in-memory rate limiting and optional receipt-upload code; these require compatibility and workload tests before moving.

**Conclusion:** A possible staging candidate, not an approved or verified migration. The free quota alone does not establish production suitability, data isolation, or a zero total bill.

Sources: [OpenNext Cloudflare support](https://opennext.js.org/cloudflare), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/), [TCP sockets and egress note](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/).

### Local deployment

An existing always-on computer could avoid a new hosting subscription, but availability, power/network reliability, secure remote access, updates, backups, and support would become the business owner's responsibility. It is not suitable for users outside the same trusted network without additional network/security design. No local server was evaluated.

## Total cost

The actual Atlas tier, Vercel plan, domains, email usage, and monthly traffic are unknown. Atlas and any transactional email are separate from compute hosting. A trustworthy total monthly estimate cannot be produced until the owner reviews actual provider bills and usage. No service was purchased or changed.
