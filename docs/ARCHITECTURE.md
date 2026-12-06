# 🏗️ Architecture

> **New here?** Read this page top to bottom once. It takes about 10 minutes, and after that every
> issue will make sense. You do **not** need to know any framework, just HTML, CSS and some JavaScript.

---

## 1. The whole app in one sentence

> The user drops one Excel file → JavaScript in their browser reads it → turns it into numbers →
> turns the numbers into fun cards → the user shares a card on LinkedIn.

The core app is a static site. The LinkedIn export is parsed and calculated in the user's browser
and is never uploaded. The optional share-link feature uses same-origin Vercel Functions and Vercel
Blob to store a finished card collage after the user chooses to share it. See [`../PRIVACY.md`](../PRIVACY.md)
for the exact data sent and retention period.

---

## 2. Big picture

```mermaid
flowchart LR
    U([👤 User]) -->|1. exports .xlsx| LI[(LinkedIn<br/>Analytics)]
    LI -->|2. file on disk| U
    U -->|3. drops file| APP

    subgraph APP ["🌐 Browser app · export processed locally"]
        direction LR
        P[parse.js<br/>read Excel] --> S[stats.js<br/>count numbers]
        S --> G[persona.js<br/>personality + badges]
        G --> C[cards.js<br/>story cards]
        C --> SH[share.js<br/>card → PNG → share]
    end

    SH -->|4. posts image| FEED[(LinkedIn feed)]
    SH -. optional collage upload for link preview .-> API[Vercel Function + Blob]
```

**What lives where**

| Thing | Where it runs | Why |
|---|---|---|
| Our HTML/CSS/JS files | Vercel (static frontend) | The browser app has no build step |
| Optional share-link API | Vercel Functions and Vercel Blob | Stores only the user-selected card collage, personality and year |
| The user's Excel file | Only in the user's browser memory | Privacy: we never receive it |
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
export function buildCards(stats, personality, badges)  // → HTMLElement[]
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
| File upload, not "paste profile link" | Scraping breaks LinkedIn's terms, costs money, breaks often | Scraping APIs |
| No login | "Sign in with LinkedIn" only gives name/photo/email, no post data | OAuth |
| No backend **in v1** | Nothing to host, pay for, or leak | Node/Python server |
| Vanilla JS, no framework | Beginners can contribute on day one; nothing to build | React / Next.js |
| Fixed badge thresholds in v1 | We can't see other users' data; fake percentiles = lying | "Top 5%" |
| v2 share links = Vercel Functions + Blob | Uses the current Vercel deployment; the LinkedIn export stays in the browser | An unconfigured Cloudflare Worker/D1/R2 plan |

---

## 11. Optional share links on Vercel

The browser app reads and calculates from the LinkedIn export locally. The optional share-link feature
uses Vercel Functions and Vercel Blob. The current product does not implement the planned live
counter, percentiles, or AI caption endpoint.

### Data sent by the share-link feature

1. The .xlsx export and its parsed rows never leave the browser.
2. When a user chooses **Share all cards on LinkedIn**, the browser creates one JPEG collage from the
   finished cards and sends it with the personality and year to **POST /api/share**.
3. The collage can contain the names, photos, and metrics visible on the cards. It does not send the
   workbook or a separate raw stats object.
4. Vercel Blob stores the collage and JSON metadata (including a SHA-256 hash of the delete token)
   for up to 30 days. The delete token is returned to the browser and is not stored in plaintext.
5. The share functions use Vercel's **x-real-ip** header only for an in-memory, per-function-instance
   rate limit. The app does not persist or log the IP.

See **PRIVACY.md** for the complete current data-flow table.

### Big picture

~~~mermaid
flowchart LR
    LI[(LinkedIn Analytics)] -->|export .xlsx| USER[User device]
    USER -->|select file| APP[Browser app]
    APP -->|parse, calculate, render| APP
    APP -->|normal image share| FEED[LinkedIn feed]
    APP -. optional: JPEG collage + personality + year .-> FN[Vercel Function]
    FN -->|store privately, expire after 30 days| BLOB[Vercel Blob]
    LI -->|fetch Open Graph preview| FN
~~~

### Share-link flow

~~~mermaid
sequenceDiagram
    actor User
    participant App as Browser app
    participant Fn as Vercel Function
    participant Blob as Private Vercel Blob
    participant LinkedIn

    User->>App: chooses Share all cards
    App->>App: renders cards and makes one JPEG collage
    App->>Fn: POST /api/share (image + personality + year)
    Fn->>Blob: store collage and metadata (30-day TTL)
    Fn-->>App: { id, url, deleteToken }
    User->>LinkedIn: posts the link
    LinkedIn->>Fn: GET /c/:id
    Fn-->>LinkedIn: HTML with Open Graph image URL
    User->>Fn: DELETE /api/share?id=:id + X-Delete-Token
    Fn->>Blob: delete collage and metadata
~~~

### Current routes

| Method | Path | Body / parameters | Result |
|---|---|---|---|
| POST | **/api/share** | Form data: image (JPEG ≤ 1 MB), personality, year | Share ID, URL and one-time delete token |
| DELETE | **/api/share?id=:id** | X-Delete-Token header | Deletes the private blobs |
| GET | **/c/:id** | Rewritten to /api/c?id=:id | HTML with Open Graph metadata |
| GET | **/c/:id/image.jpg** | Rewritten to /api/c?id=:id&img=1 | The collage JPEG |

The handlers live in **api/share.js** and **api/c.js**; rewrites are in **vercel.json**.
**api/_share.js** contains shared Blob, hash, and rate-limit helpers.

### Original backend issues

Issues #28–#41 were written for a Cloudflare Worker with D1 and R2. That plan is not the current
share-link implementation. Check with a maintainer before starting those issues; the live routes
and deployment in this section are the source of truth for the current app.\n