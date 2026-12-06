# Backend

Optional Cloudflare Worker API for the Wrapped counter, aggregate percentile ranges, and expiring share links. The analytics export and raw calculated statistics stay in the browser. Frontend requests are disabled while the `linkedin-wrapped-api` meta value in the site HTML is blank.

## Requirements

- Node.js 20 or later
- Wrangler 4 (installed by this package)
- A Cloudflare account for remote D1/R2 provisioning and deployment

## Local development

From this directory:

```sh
npm install
npx wrangler d1 migrations apply linkedin-wrapped-dev --local --env dev
npm run dev
```

Wrangler starts the Worker at `http://localhost:8787`. The local D1 database is created under Wrangler's local state. Local R2 bindings use Wrangler's local bucket simulation. Check `/api/health`; the app features require D1 and R2 bindings to be available.

To use the app with this local Worker, serve the site from `http://localhost:8000`, set `linkedin-wrapped-api` in `index.html` to `http://localhost:8787`, and add that origin to the local page's `connect-src` CSP. Restore the blank meta value before committing local-only configuration.

## Provision production resources

Create separate D1 databases and buckets for development and production. Copy the database IDs Wrangler prints into the matching `database_id` fields in `wrangler.toml`; the checked-in UUIDs are placeholders and remote migrations/deploys will fail until replaced.

```sh
npx wrangler login
npx wrangler d1 create linkedin-wrapped-dev
npx wrangler d1 create linkedin-wrapped-production
npx wrangler r2 bucket create linkedin-wrapped-shares-dev
npx wrangler r2 bucket create linkedin-wrapped-shares-dev-preview
npx wrangler r2 bucket create linkedin-wrapped-shares-production
npx wrangler r2 bucket lifecycle add linkedin-wrapped-shares-production expire-shares shares/ --expire-days 30
```

Apply the schema to both remote databases after updating their IDs:

```sh
npx wrangler d1 migrations apply linkedin-wrapped-dev --remote --env dev
npx wrangler d1 migrations apply linkedin-wrapped-production --remote --env production
```

Configure the R2 lifecycle rule for the dev bucket as well if you test remote dev share links. The Worker also rejects expired shares immediately and its hourly production scheduled task deletes expired D1 rows and R2 objects. Lifecycle deletion is a backup and may occur up to 24 hours after the configured expiry.

## Deploy and connect the site

Deploy only after provisioning the bindings above:

```sh
npm run deploy
```

Add the resulting exact Worker origin to the site `connect-src` CSP in `../index.html` and the CORS `ALLOWED_ORIGINS` value in `wrangler.toml`, then set the `linkedin-wrapped-api` meta value to that HTTPS origin. Those values are account-specific and are intentionally not guessed or checked in. Do not enable frontend requests before both allowlists match.

## Routes and privacy

- `POST /api/events/wrapped` increments the total and personality aggregates.
- `GET /api/stats` returns the public aggregate counter.
- `POST` and `GET /api/percentiles` accept coarse bucket IDs and return ranges only after 1,000 submissions for that year.
- `POST /api/share` accepts one PNG up to 1 MB, a personality ID, and year. `GET /c/:id` serves preview metadata and `GET /c/:id/image.png` serves the card. `DELETE /api/share/:id` requires the one-time `X-Delete-Token`.
- `GET /api/health` checks Worker availability.

Every write route has a Cloudflare rate-limit binding. CORS only grants the configured origin. Do not log request bodies, IPs, or raw share tokens. See [`../PRIVACY.md`](../PRIVACY.md) for retention and deletion details.

Cloudflare rate-limit counters are approximate and scoped to a Cloudflare location, so they are abuse controls rather than strict global quotas. Keep development and production bindings separate.
