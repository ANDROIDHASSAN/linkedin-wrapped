# 🏗️ Architecture

> **New here?** Read this page top to bottom once. It takes about 10 minutes, and after that every
> issue will make sense. You do **not** need to know any framework, just HTML, CSS and some JavaScript.

---

## 1. The whole app in one sentence

> The user optionally authorizes a basic profile name, then drops one Excel file → JavaScript in their
> browser turns it into numbers and story cards → the user shares a card on LinkedIn.

The main website is static (`.html`, `.css`, `.js`). Analytics parsing and calculations happen on the
user's device; the `.xlsx` file and its rows are never uploaded. An optional Cloudflare Worker handles
LinkedIn OpenID Connect authorization for a basic profile name. The Worker does not store the access
token and does not receive the Analytics export.

---

## 2. Big picture

```mermaid
flowchart LR
    U([👤 User]) -->|1. exports .xlsx| LI[(LinkedIn<br/>Analytics)]
    LI -->|2. file on disk| U
    U -->|3. drops file| APP

    subgraph APP ["🌐 Browser · parses and analyzes the export locally"]
        direction LR
        P[parse.js<br/>read Excel] --> S[stats.js<br/>count numbers]
        S --> G[persona.js<br/>personality + badges]
        G --> C[cards.js<br/>story cards]
        C --> SH[share.js<br/>card → PNG → share]
    end

    SH -->|4. posts image| FEED[(LinkedIn feed)]
    U -. optional OIDC .-> W[Cloudflare Worker]
    W -. name only .-> APP
```

**What lives where**

| Thing | Where it runs | Why |
|---|---|---|
| Our HTML/CSS/JS files | Static hosting | The app has no frontend build step |
| The user's Excel file | Only in the user's browser memory | Privacy: we never receive it |
| LinkedIn authorization code and access token | Optional Cloudflare Worker, transiently | The Worker calls LinkedIn userinfo and returns only the profile name |
| SheetJS, html-to-image | Loaded from a CDN | Ready-made libraries so we don't write an Excel reader |

---

## 3. What happens step by step

```mermaid
sequenceDiagram
    actor User
    participant Page as index.html + main.js
    participant Parse as parse.js
    participant Stats as stats.js
    participant Persona as persona.js
    participant Cards as cards.js
    participant Share as share.js
    participant Worker as Optional OAuth Worker
    participant LinkedIn as LinkedIn OIDC

    opt user chooses basic profile connection
        User->>Page: optionally enters profile URL (local validation only)
        User->>Worker: opens /oauth/start in a popup
        Worker->>LinkedIn: requests openid profile authorization
        LinkedIn->>Worker: redirects with authorization code
        Worker->>LinkedIn: exchanges code and requests userinfo
        Worker-->>Page: postMessage with profile name only
    end
    User->>Page: drops analytics.xlsx
    Page->>Parse: parseExport(file)
    Parse-->>Page: raw rows per sheet
    Page->>Stats: computeStats(raw, 2026)
    Stats-->>Page: stats object
    Page->>Persona: getPersonality(stats), getBadges(stats)
    Persona-->>Page: personality + badges
    Page->>Cards: buildCards(...) and startPlayer(...)
    User->>Cards: taps / swipes through cards
    User->>Share: taps "Share"
    Share->>Share: cardToPng(card)
    alt phone (Web Share API works)
        Share->>User: native share sheet → picks LinkedIn
    else desktop
        Share->>User: downloads PNG + opens LinkedIn composer
    end
```

---

## 4. Files and what each one does

```mermaid
flowchart TD
    HTML[index.html] --> MAIN[src/main.js<br/>the glue]
    MAIN --> PARSE[src/parse.js]
    MAIN --> STATS[src/stats.js]
    MAIN --> PERSONA[src/persona.js]
    MAIN --> CAPTION[src/caption.js]
    MAIN --> CARDS[src/cards.js]
    MAIN --> SHARE[src/share.js]
    PARSE -.uses.-> XLSX{{SheetJS · CDN}}
    SHARE -.uses.-> H2I{{html-to-image · CDN}}

    classDef logic fill:#e8f5e9,stroke:#2e7d32
    classDef ui fill:#e3f2fd,stroke:#1565c0
    classDef lib fill:#fff3e0,stroke:#ef6c00
    class PARSE,STATS,PERSONA,CAPTION logic
    class CARDS,SHARE,HTML,MAIN ui
    class XLSX,H2I lib
```

🟩 green = **pure logic**: no HTML, easy to test, good for people who like JavaScript puzzles.
🟦 blue = **UI**: touches the page, good for people who like HTML/CSS.
🟧 orange = **libraries** we load, we don't write them.

| File | Job, in plain words | Input → Output |
|---|---|---|
| `index.html` | The page skeleton: upload screen + an empty box for cards | — |
| `styles.css` | All the looks | — |
| `src/main.js` | Calls the other files in the right order. Shows errors. | — |
| `src/parse.js` | Opens the Excel file and gives back its rows | `File` → `{ sheetName: rows[] }` |
| `src/stats.js` | Adds up the rows into a few big numbers | rows → `stats` |
| `src/persona.js` | Decides your "LinkedIn personality" and badges | `stats` → `personality`, `badges[]` |
| `src/caption.js` | Writes the text that goes with your LinkedIn post | `stats`, `personality` → `string` |
| `src/cards.js` | Builds the cards and lets you tap/swipe through them | data → cards on screen |
| `src/share.js` | Turns a card into a PNG and opens sharing | card element → shared image |

All files are **ES modules** (`<script type="module">`, `import` / `export`). That is why you must run
a tiny local server instead of double-clicking `index.html` (see README → *Run it locally*).

---

## 5. The contracts (how files talk to each other)

These function names and shapes are fixed, so people can work on different files at the same time
without waiting for each other. **Don't change them without saying so in the issue first.**

```js
// src/parse.js
export async function parseExport(file)          // → { "ENGAGEMENT": [ [cell, cell, ...], ... ], ... }  rows as arrays, cells cleaned (layouts: fixtures/sample-export.js)
export class ExportError extends Error { code }  // code: "WRONG_TYPE" | "NOT_LINKEDIN" | "EMPTY"

// src/stats.js
export function computeStats(raw, year)          // → stats (shape below)

// src/persona.js
export function getPersonality(stats)            // → { id, name, emoji, line }
export function getBadges(stats)                 // → [ { id, label, value, rarity } ]

// src/caption.js
export function getCaption(stats, personality)   // → "Turns out I'm The Rising Star 🚀 ..."

// src/cards.js
export function buildCards(stats, personality, badges, who = {})  // → HTMLElement[]
export function startPlayer(container, cards, onClose)  // onClose: ✕ button or Esc → { current() }: the card on screen

// src/share.js
export async function cardToPng(cardElement)     // → Blob (image/png, 1080×1350)
export async function shareCard(pngBlob, caption)
```

### The `stats` object

This is the most important shape in the project. **UI people: you can start right now** by copying
this sample into your code. You don't need to wait for the parser.

```js
// Sample stats: fake numbers, use it for building cards
const SAMPLE_STATS = {
  year: 2026,
  impressions: 123456,
  engagements: 4567,
  engagementRate: 0.037,                     // engagements ÷ impressions
  bestMonth: { month: "Mar", impressions: 34000 },
  byMonth: [4000, 9000, 34000, 12000, 8000, 6000, 7000, 9000, 11000, 8000, 6456, 9000], // impressions per month, Jan..Dec
  topPost: { url: "https://example.com/post/1", date: "2026-03-14", impressions: 41000, engagements: 1200 },
  followers: { start: 800, end: 2100, gained: 1300 },
  activeDays: 140                            // days with at least 1 impression
};
```

**Rule:** any field can be `null` when the export does not contain it. Cards must handle `null`
(skip the card, or show a friendly fallback). Never invent a number.

---

## 6. Gamification logic

```mermaid
flowchart TD
    A[stats] --> B{top post ≥ 40%<br/>of all impressions?}
    B -- yes --> V[🦹 The Viral Villain]
    B -- no --> C{engagement rate ≥ 5%?}
    C -- yes --> M[🧲 The Engagement Magnet]
    C -- no --> D{followers grew ≥ 50%?}
    D -- yes --> R[🚀 The Rising Star]
    D -- no --> E{active ≥ 200 days?}
    E -- yes --> CM[⚙️ The Consistency Machine]
    E -- no --> F{"impressions under 1,000?"}
    F -- yes --> L[👀 The Silent Lurker]
    F -- no --> SB[🧱 The Steady Builder]
```

Rules are checked **top to bottom; the first "yes" wins.** If a field is `null`, treat that question as "no".

"Followers grew ≥ 50%" means `gained ≥ 0.5 × start`. The export has no start count (no unfollow data),
so `start` is estimated as `end − gained`. Unfollows can only make the real start bigger, so the
estimate never makes the rule easier to pass.

**Badge rarity uses fixed numbers, never "top X%"**, because we have no data about other users.

| Badge | ⚪ Common | 🔵 Rare | 🟣 Epic | 🟡 Legendary |
|---|---|---|---|---|
| Impressions | < 5k | 5k–50k | 50k–500k | 500k+ |
| Followers gained | < 100 | 100–1k | 1k–10k | 10k+ |
| Engagement rate | < 2% | 2–4% | 4–8% | 8%+ |

A value exactly on a boundary goes **up** (5,000 impressions = Rare).

---

## 7. Sharing logic

```mermaid
flowchart TD
    S[User taps Share] --> P[cardToPng → PNG 1080×1350]
    P --> Q{navigator.canShare<br/>with files?}
    Q -- yes, most phones --> N[navigator.share files + caption<br/>user picks LinkedIn app]
    Q -- no, most desktops --> D1[download PNG]
    D1 --> D2[copy caption to clipboard]
    D2 --> D3[open LinkedIn post composer in new tab]
    D3 --> D4[show tip: paste caption, attach image]
```

---

## 8. Error handling

| What went wrong | Who notices | What the user sees |
|---|---|---|
| Not an `.xlsx` | `parse.js` → `ExportError("WRONG_TYPE")` | "Please upload the .xlsx file from LinkedIn Analytics" |
| Excel, but not a LinkedIn export | `parse.js` → `ExportError("NOT_LINKEDIN")` | "This doesn't look like a LinkedIn export. Here's how to get the right one →" |
| Export with no data | `parse.js` → `ExportError("EMPTY")` | "Your year starts now ✨" (friendly, no crash) |
| Anything else | `main.js` catch-all | "Something broke. Please open an issue" + no file contents in the message |

---

## 9. Task order (who waits for whom)

```mermaid
flowchart LR
    T1["#1 Export format"] --> T4["#4 Parser"] --> T5["#5 Stats"]
    T5 --> T8["#8 Personality"] --> T12["#12 Caption"]
    T5 --> T9["#9 Badges"]
    T5 --> T13["#13 Edge cases"]
    T2["#2 Skeleton"] --> T3["#3 Upload screen"]
    T2 --> T17["#17 Export helper"]
    T2 --> T15["#15 Privacy"]
    T2 --> T6["#6 Story player"] --> T7["#7 Card designs"]
    T7 --> T10["#10 PNG export"] --> T11["#11 Share flow"]
    T7 --> T14["#14 Mobile + a11y"]
    T11 --> T16["#16 v2 ZIP"]
```

Tasks on the **left** have no dependencies, so start there. UI tasks (#6, #7) can start **before** the
parser exists, using `SAMPLE_STATS` above.

---

## 10. Decisions we already made (and why)

| Decision | Why | Not doing instead |
|---|---|---|
| Analytics file upload | The file provides the analytics unavailable from basic OIDC; it stays local | Scraping APIs |
| Optional basic-profile OAuth | Allows LinkedIn to provide a name without scraping; it does not provide analytics | Profile-page scraping |
| No general-purpose backend in v1 | Only a small optional Worker is needed for OAuth | Node/Python server |
| Vanilla JS, no framework | Beginners can contribute on day one; nothing to build | React / Next.js |
| Fixed badge thresholds in v1 | We can't see other users' data; fake percentiles = lying | "Top 5%" |
| v2 backend = Cloudflare Workers | JavaScript, serverless, free tier, database (D1) + file storage (R2) in one place; frontend stays on GitHub Pages | Express server on a VPS |

---

## 11. v2: the backend (optional extras)

The analytics experience works without a backend. The optional Worker currently handles LinkedIn OIDC;
future backend features may add a live counter, shareable links with a preview image, honest percentiles,
and AI captions.

### LinkedIn profile authorization

The static page reads the Worker origin from the `linkedin-oauth-worker` meta tag. When configured, the
browser opens `/oauth/start` in a popup and accepts messages only from that popup and the configured
Worker origin. The Worker requests only `openid profile`; its callback exchanges the code, calls
`https://api.linkedin.com/v2/userinfo`, and posts only the normalized name to the opener. It does not
request email or analytics scopes, store tokens, or receive the user's `.xlsx` file. The profile URL is
validated locally for a LinkedIn `/in/` URL but is not fetched, transmitted, or matched to the OAuth
account or Analytics export. Profile authorization alone cannot build the analytics story; the user
must upload the export.

Configure `APP_ORIGIN` and `LINKEDIN_REDIRECT_URI` as Worker variables and
`LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` as secrets. Register the HTTPS callback in the LinkedIn
Developer Portal, then set the static site's Worker-origin meta tag. Leave the tag empty to disable
the connection.

### 🔒 The backend's data rules (non-negotiable)

1. **The LinkedIn export file and its rows never reach the backend.** Ever. Only the small things listed below.
2. Everything except the anonymous counter is **opt-in**: the user clicks a button that says exactly what gets sent.
3. Analytics/statistics endpoints never receive names, post links, post text, or emails. The separate
   profile-authorization flow is the documented exception: LinkedIn returns a basic profile name, which
   the Worker forwards to the browser without storing it.
4. **IP addresses are never stored** (not in the database, not in our logs). They're only used in memory for rate limiting.
5. Everything stored has an **expiry** and a way to **delete** it.

| What the browser sends | When | Stored? |
|---|---|---|
| `{ personality, year }` | every time a Wrapped is generated | only as +1 to a counter |
| card PNG + `{ personality, year }` | user clicks **Create share link** | yes, 30 days, deletable |
| number **buckets** (e.g. impressions `"50k-500k"`) | user ticks **Compare me with others** | only as +1 to a bucket count |
| the numbers in `stats` + personality | user clicks **✨ AI caption** | no, sent to the AI model and forgotten |

### Big picture

```mermaid
flowchart LR
    subgraph B ["🌐 Browser · GitHub Pages"]
        APP[our app]
    end

    subgraph CF ["☁️ Cloudflare Worker · backend/"]
        API[router + CORS + rate limit]
        OAUTH["/oauth/start + /oauth/callback"]
        API --> EV["/api/events + /api/stats<br/>counters"]
        API --> SH["/api/share + /c/:id<br/>share links"]
        API --> PC["/api/percentiles<br/>honest top X%"]
        API --> AI["/api/caption<br/>AI captions"]
    end

    APP -->|tiny JSON, never the file| API
    APP -->|authorization popup| OAUTH
    OAUTH <-->|openid profile only| LI
    OAUTH -->|name only| APP
    EV --> D1[(D1 database)]
    PC --> D1
    SH --> D1
    SH --> R2[(R2 storage<br/>card PNGs)]
    AI --> LLM{{"LLM API<br/>key is a secret"}}
    LI[(LinkedIn)] -->|reads og:image| SH
```

### Share link flow

```mermaid
sequenceDiagram
    actor User
    participant App as Browser app
    participant W as Worker
    participant R2
    participant DB as D1
    participant LI as LinkedIn

    User->>App: clicks "Create share link" (opt-in)
    App->>W: POST /api/share (card PNG + personality + year)
    W->>R2: store PNG as shares/{id}.png
    W->>DB: insert share row (id, hashed delete token, expires_at)
    W-->>App: { id, url, deleteToken }
    User->>LI: posts the link
    LI->>W: GET /c/{id}
    W-->>LI: HTML with og:image = /c/{id}/image.png
    Note over LI: LinkedIn shows the card as the link preview
```

### API

| Method | Path | Body / params | Returns |
|---|---|---|---|
| GET | `/api/health` | — | `{ ok: true }` |
| POST | `/api/events/wrapped` | `{ personality, year }` | `204` |
| GET | `/api/stats` | — | `{ total, personalities: { "rising-star": 123, ... } }` |
| POST | `/api/share` | form-data: `image` (PNG ≤ 1 MB), `personality`, `year` | `{ id, url, deleteToken }` |
| GET | `/c/:id` | — | HTML page with Open Graph tags + "Get your own Wrapped" button |
| GET | `/c/:id/image.png` | — | the PNG |
| DELETE | `/api/share/:id` | header `X-Delete-Token` | `204` |
| POST | `/api/percentiles` | `{ buckets: { impressions: "50k-500k", ... } }` | `204` |
| GET | `/api/percentiles` | — | counts per bucket, or `{ ready: false }` if fewer than 1,000 entries |
| POST | `/api/caption` | `{ stats, personality }` (numbers only) | `{ caption }` |

Errors always look like `{ "error": { "code": "RATE_LIMITED", "message": "..." } }`.

### Database (D1)

```sql
CREATE TABLE counters           (name TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
CREATE TABLE personality_counts (id   TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
CREATE TABLE bucket_counts      (metric TEXT, bucket TEXT, n INTEGER NOT NULL DEFAULT 0,
                                 PRIMARY KEY (metric, bucket));
CREATE TABLE shares             (id TEXT PRIMARY KEY, delete_token_hash TEXT NOT NULL,
                                 personality TEXT, year INTEGER,
                                 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
```

### Folder layout

```
backend/
├── wrangler.toml        Worker config: D1 + R2 + rate-limit bindings, dev/prod envs
├── migrations/          D1 SQL migrations (0001_init.sql, ...)
├── src/
│   ├── index.js         router: matches the path → calls a handler
│   ├── http.js          JSON helpers, error format, CORS
│   ├── events.js        /api/events, /api/stats
│   ├── share.js         /api/share, /c/:id
│   ├── percentiles.js   /api/percentiles
│   └── caption.js       /api/caption
└── test/                Vitest tests
```

### v2 task order

```mermaid
flowchart LR
    T28["#28 Worker setup"] --> T29["#29 Deploy pipeline"] --> T41["#41 Monitoring"]
    T28 --> T30["#30 Router + CORS"] --> T31["#31 Rate limiting"]
    T28 --> T32["#32 D1 schema"]
    T28 --> T39["#39 Backend tests"]
    T31 --> T33["#33 Live counter"]
    T32 --> T33 --> T34["#34 Personality %"]
    T31 --> T35["#35 Share links API"]
    T32 --> T35 --> T36["#36 Share link button"]
    T31 --> T37["#37 Honest percentiles"]
    T32 --> T37
    T31 --> T38["#38 AI captions"]
    T33 --> T40["#40 Privacy review"]
    T35 --> T40
```
