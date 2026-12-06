# Privacy

This page describes the current site and its Vercel share-link functions. Your LinkedIn analytics
export is read in your browser and is never uploaded.

## Current data flows

| Feature | Sent | Stored and for how long | How to delete |
| --- | --- | --- | --- |
| LinkedIn analytics export | Nothing. JavaScript reads the `.xlsx` file in the browser. | The file and calculated values stay in page memory for the session. | Close or reload the page. |
| Optional photo | Nothing. The browser reads it and embeds a resized copy in the cards. | In page memory for the session. | Close or reload the page. |
| Google sign-in | Clerk and Google process sign-in details. The app receives a display name and optional photo URL; the export and LinkedIn password are not part of the sign-in request. | The app stores a `lw-signed-in` flag in local storage. Clerk controls account/session retention. | Sign out to clear the local flag. Contact the maintainer about deleting the Clerk account record. |
| Share link (pressing **Share all cards on LinkedIn**) | A JPEG collage of the finished cards (1200 × 627, ≤ 1 MB), including the names, photos, and metrics visible on those cards, plus personality and year. The workbook itself is never sent. | Private Vercel Blob storage holds the collage and metadata for up to 30 days. Metadata contains a hash of the delete token, not the token itself. | Press **Delete my link** under the Share button in the same session, or wait for the 30-day expiry. |
| Share API rate limiting | The Vercel Function uses Vercel's `x-real-ip` header as an in-memory rate-limit key (five requests per minute). | The app does not persist or log the IP. The in-memory counter is per function instance and can be approximate across instances. | No persistent IP record exists in the app. |

## Planned features

These items are in the original backend plan but are not implemented in the current Vercel app.
The app does not currently send or store data for them.

| Planned feature | Planned data | Current status |
| --- | --- | --- |
| Anonymous Wrapped counter | Personality and year, counted as an increment | Not live. |
| Percentile comparisons | User-selected metric buckets, counted in aggregate | Not live. |
| AI captions | Numeric stats and personality sent to a selected model | Not live. No provider or API key is configured. |

Share links run as Vercel Functions on the site's own domain (`api/share.js`, `api/c.js`), so
`connect-src 'self'` covers them. The current CSP permits the Clerk sign-in host and its
[documented security resources](https://clerk.com/docs/guides/secure/best-practices/csp-headers),
along with the page's pinned libraries.

The app does not configure an analytics or advertising SDK. Clerk loads its sign-in and security
resources when needed. The page loads pinned spreadsheet and image-export libraries from the CDNs
listed in `index.html`; contributor avatars load from GitHub on the Contributors page. Those
services receive normal connection metadata such as IP address and browser information.
