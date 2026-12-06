# Backend

Optional Cloudflare Worker API for the Wrapped counter, aggregate percentile ranges, AI captions, and expiring share links. The analytics export and raw calculated statistics stay in the browser. Frontend requests are disabled while the `linkedin-wrapped-api` meta value in the site HTML is blank.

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

## AI provider and secrets

The default provider is Groq with model `openai/gpt-oss-20b`. The provider and model are Worker variables, so switching providers does not require frontend changes. To use OpenRouter, change `AI_PROVIDER` to `openrouter`, `AI_MODEL` to `openrouter/free` (or another compatible model ID), and set `AI_DAILY_LIMIT` to `50` to stay within its currently documented free-model daily limit; then configure its key. OpenRouter's free catalog and limits can change. Groq publishes per-token prices for supported models, so check the selected account/model terms before enabling it. See [Groq model availability and rates](https://console.groq.com/docs/models), [Groq data retention](https://console.groq.com/docs/your-data), [OpenRouter free models and limits](https://openrouter.ai/collections/free-models/), and [OpenRouter privacy](https://openrouter.ai/privacy).

Never put either key in the site, source code, or `wrangler.toml`. For local development, put only the selected key in the ignored `backend/.dev.vars`, for example `GROQ_API_KEY=...` or `OPENROUTER_API_KEY=...`. For production, set the matching Cloudflare Worker secret:

```sh
npx wrangler secret put GROQ_API_KEY --env production
# or
npx wrangler secret put OPENROUTER_API_KEY --env production
```

`AI_DAILY_LIMIT` defaults to 100 caption attempts per UTC day and is configurable per Worker environment. D1 reserves each call atomically before contacting the provider; failed attempts also consume the cap. The route also has a per-IP rate limit. The endpoint sends only validated numeric measures and personality ID, does not log request bodies, and rejects generated output with digits, over 300 characters, or more than two hashtags. The frontend keeps the template caption ready if the Worker or provider fails.

## Routes and privacy

- `POST /api/events/wrapped` increments the total and personality aggregates.
- `GET /api/stats` returns the public aggregate counter.
- `POST` and `GET /api/percentiles` accept coarse bucket IDs and return ranges only after 1,000 submissions for that year.
- `POST /api/caption` validates numeric stats and a known personality, enforces the daily D1 call budget, and returns a short generated caption.
- `POST /api/share` accepts one PNG up to 1 MB, a personality ID, and year. `GET /c/:id` serves preview metadata and `GET /c/:id/image.png` serves the card. `DELETE /api/share/:id` requires the one-time `X-Delete-Token`.
- `GET /api/health` checks Worker availability.

Every write route has a Cloudflare rate-limit binding. CORS only grants the configured origin. Do not log request bodies, IPs, or raw share tokens. See [`../PRIVACY.md`](../PRIVACY.md) for retention and deletion details.

Cloudflare rate-limit counters are approximate and scoped to a Cloudflare location, so they are abuse controls rather than strict global quotas. Keep development and production bindings separate.
