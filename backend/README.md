# Backend

This folder contains the optional Cloudflare Worker API. Routes: `GET /api/health`, and share links (#35): `POST /api/share`, `DELETE /api/share/:id`, `GET /c/:id`, `GET /c/:id/image.jpg`. Share links store one card collage in R2 for 30 days; no LinkedIn file or analytics data is sent to the Worker.

## Requirements

- Node.js 20 or later
- A Cloudflare account only if you want to deploy

## Install and run locally

```sh
npm install
npm run dev
```

Wrangler starts the `dev` environment at `http://localhost:8787`. Check `http://localhost:8787/api/health` for `{"ok":true}`. The dev CORS allowlist includes `http://localhost:8000` and the production site.

## Deploy

First time only, create the R2 buckets and a 30-day expiry rule (the Worker also refuses objects older than 30 days):

```sh
npx wrangler r2 bucket create linkedin-wrapped-cards
npx wrangler r2 bucket create linkedin-wrapped-cards-dev
npx wrangler r2 bucket lifecycle add linkedin-wrapped-cards expire-shares shares/ --expire-days 30
```

After the first deploy, replace `CHANGE-ME` with the Worker's `*.workers.dev` subdomain in `/vercel.json`, `src/share.js` (`API`) and the `connect-src` of `index.html`.

Log in to Cloudflare, then deploy the production environment:

```sh
npx wrangler login
npm run deploy
```

The production Worker uses the `linkedin-wrapped-api` name and allows the Vercel site origin. Deploying requires a Cloudflare account; this repository setup does not deploy anything automatically.

## Routes, errors, CORS, and rate limits

Add routes to the table in `src/index.js`. `src/http.js` provides JSON and error helpers, parameter matching (`:id`), the common 404/500 format, an origin allowlist, and the `rateLimit()` helper. Every `POST`, `PUT`, `PATCH`, or `DELETE` route must declare a rate-limit binding or router creation fails. Use only the route's rate-limit key and the Cloudflare-supplied client IP; never store or log that IP.

The bindings in `wrangler.toml` set per-minute limits for events (10), shares (5), percentiles (3), and captions (5). [Cloudflare's rate-limit counters](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) are approximate and scoped to a Cloudflare location, so they are abuse controls rather than strict global quotas. Update the bindings in both `dev` and `production` when changing a limit.

## Local secrets

Do not commit secrets. Put development-only values in `backend/.dev.vars`; `.dev.vars`, Wrangler state, and `node_modules` are ignored by Git. Use `wrangler secret put NAME --env production` for production secrets.
