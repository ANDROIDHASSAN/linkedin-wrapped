# Privacy

This page describes what the current app and backend do. The LinkedIn analytics export is processed in your browser; it is not uploaded to the Worker.

## Current data flows

| Feature | Sent | Stored and for how long | How to delete |
| --- | --- | --- | --- |
| LinkedIn analytics export | The file: nothing. JavaScript reads it in the browser. Two calculated totals (impressions, engagements) go to the leaderboard, see below. | The file and the other calculated values stay in the open page; the app does not persist them. | Close or reload the page. |
| Optional photo | Nothing. The browser reads the selected image and embeds a resized copy in the card. | In page memory for the current session. | Close or reload the page. |
| Google sign-in | Sign-in and account information are processed by Clerk and Google. The app receives a display name and optional photo URL and downloads the photo for the card; it does not send the analytics file or LinkedIn password. | The app stores only a `lw-signed-in` flag in browser local storage. Clerk account/session retention is managed by the project’s Clerk account and is not configured in this repository. | Sign out using the account menu; this clears the local flag. For deletion of the Clerk account record, contact the maintainer privately. |
| Wrapped page (pressing **Share all cards on LinkedIn** while signed in with Google) | Your display name, personality name, year, one JPEG of each finished card (540×675) and one 1200×627 preview, plus your Clerk session token so the server knows the page is yours. Never the analytics file or the raw numbers. | A private Vercel Blob store, **until you delete it**. The page at `/u/<name>-<code>` is public: anyone with the link sees your name and cards. The code comes from your account id, so sharing again updates the same page. | Press **Delete my page** under the Share button: the name, cards and preview are deleted at once and the link goes to the home page. LinkedIn may keep showing a preview it already cached in old posts. |
| Leaderboard (automatic for everyone signed in with Google: when your story is made, and for anyone with a Wrapped page) | Your display name, the year, and two totals from your file: impressions and engagements. Plus your Clerk session token so the server knows the entry is yours. Never the file or any other number. Wrapped pages made before the leaderboard existed are listed with their name, personality and preview, without numbers. | A private Vercel Blob store, one entry per account per year. The leaderboard on the home page is public: anyone sees your name and those two totals, and, if you have a Wrapped page, its preview, personality and a link to it. | Press **Remove me from the leaderboard** under your story: your numbers are erased and you are hidden within a minute, including your Wrapped page's card. Making your Wrapped again does not put you back; **Put me back on the leaderboard** does. |
| Share link (pressing **Share all cards on LinkedIn** while signed out) | One JPEG collage of your finished cards (1200×627, ≤ 1 MB), your personality name and the year. Never the analytics file or the raw numbers. | A private Vercel Blob store, for 30 days: after that the link stops working and the picture is deleted. | Press **Delete my link** under the Share button (same session), or wait 30 days. |
| Worker health check | No personal or analytics data. `GET /api/health` returns `{ "ok": true }`. | No database or request-body logs are configured. Cloudflare operates the Worker infrastructure under its own terms. | Nothing to delete. |
| Rate limiting | For future write routes, the Worker uses Cloudflare's `CF-Connecting-IP` value only as the key to a per-route rate-limit binding. | The app does not write the IP to a database or logs. Cloudflare's configured 60-second rate-limit counters are approximate and scoped to a Cloudflare location. There are no write routes enabled yet on the Worker; share links run as Vercel Functions instead. | No app record exists to delete. |

## Optional backend features

The following features are described in the architecture plan but are not implemented or enabled in the current Worker. No data for them is currently sent or stored, so retention and deletion are not applicable yet.

| Planned feature | Planned data | Current status |
| --- | --- | --- |
| Anonymous Wrapped counter | Personality and year, counted as an increment; no per-user record planned | Not live; aggregate retention/reset schedule still needs a decision |
| Percentile comparisons | User-selected metric buckets, counted in aggregate; no per-user record planned | Not live; aggregate retention/reset schedule still needs a decision |
| AI captions | Numeric stats and personality sent to a selected model | Not live; no model or API key is configured; the plan is not to store prompts or responses |

Share links run as Vercel Functions on the site's own domain (`api/share.js`, `api/c.js`), so `connect-src 'self'` covers them. The rate limit uses the visitor IP that Vercel supplies, only as an in-memory counter for 60 seconds. The current CSP permits the Clerk sign-in host and its [documented security resources](https://clerk.com/docs/guides/secure/best-practices/csp-headers), plus the pinned page libraries; it does not permit an unknown Worker host.

The app does not configure a separate analytics or advertising SDK. Clerk loads its sign-in and security resources when needed. The page also loads the pinned spreadsheet and image-export libraries from the CDNs named in `index.html`, and contributor avatars are loaded from GitHub when the Contributors page is opened; those services receive normal connection metadata such as the visitor's IP address and browser information.
