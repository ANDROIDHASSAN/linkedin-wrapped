<!-- 🎁 Header -->
<div align="center">
<img src="assets/hero.svg" width="100%" alt="LinkedIn Wrapped: upload your Analytics export, swipe your story, and share it. The export stays in your browser."/>
</div>

<!-- ⌨️ Typing text -->
<div align="center">
<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=21&pause=1200&color=A78BFA&center=true&vCenter=true&width=780&lines=%F0%9F%8E%81%20Your%20LinkedIn%20year%2C%20as%20story%20cards;%F0%9F%94%92%20Optional%20basic-profile%20authorization.%20No%20scraping.;%F0%9F%9A%80%20One%20tap%20to%20post%20it%20back%20to%20LinkedIn;%F0%9F%A7%91%E2%80%8D%F0%9F%92%BB%20Built%20by%20beginners%2C%20one%20issue%20at%20a%20time" alt="Your LinkedIn year as story cards. Optional basic-profile authorization, no scraping. One tap to post it back to LinkedIn. Built by beginners, one issue at a time."/>
</div>

<!-- 🔗 Badges -->
<p align="center">
<a href="https://linkedin-wrapped-nine.vercel.app"><img src="https://img.shields.io/badge/Live-linkedin--wrapped--nine.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Live site"/></a>
<a href="https://github.com/ANDROIDHASSAN/linkedin-wrapped/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22"><img src="https://img.shields.io/github/issues/ANDROIDHASSAN/linkedin-wrapped/good%20first%20issue?style=for-the-badge&label=good%20first%20issues&color=3FB950" alt="Good first issues"/></a>
<a href="https://github.com/ANDROIDHASSAN/linkedin-wrapped/issues"><img src="https://img.shields.io/github/issues/ANDROIDHASSAN/linkedin-wrapped?style=for-the-badge&color=8957E5" alt="Open issues"/></a>
<a href="docs/ARCHITECTURE.md"><img src="https://img.shields.io/badge/Architecture-read%20me-0A66C2?style=for-the-badge" alt="Architecture"/></a>
<img src="https://img.shields.io/badge/Vanilla%20JS-no%20build-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="Vanilla JS, no build step"/>
<img src="https://img.shields.io/badge/Privacy-Analytics%20stay%20local-111827?style=for-the-badge&logo=letsencrypt&logoColor=white" alt="Analytics stay local"/>
</p>

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Wrapped%20Gift.png" width="34" alt=""/> What is this?</h2>

<p align="center">
Spotify Wrapped, but for your LinkedIn year.<br>
Optionally authorize LinkedIn to provide your basic profile name, then upload your Analytics export → swipe through
<b>story cards</b> (impressions, top post, follower growth, your <b>LinkedIn personality</b>, badges) → share a card.
</p>

<img src="assets/flow.svg" width="100%" alt="Four steps: 1. Export your analytics file. 2. Drop it on the page; it is read in your browser only. 3. Swipe 9 story cards and badges. 4. Share to your LinkedIn feed in one tap."/>

<table align="center" width="100%">
<tr>
<td width="33%" valign="top" align="center">
<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Locked.png" width="56" alt=""/>
<h3>Private by design</h3>
<p align="left">Your Analytics export is read by JavaScript <b>inside your browser</b> and is never uploaded. Optional LinkedIn authorization uses a Worker to request only your basic profile name; tokens are not stored. No scraping or tracking.</p>
</td>
<td width="33%" valign="top" align="center">
<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Video%20Game.png" width="56" alt=""/>
<h3>Made to be shared</h3>
<p align="left">A <b>LinkedIn personality</b>, badges with <b>rarity tiers</b>, cards that unlock one by one, and a ready-made caption.</p>
</td>
<td width="33%" valign="top" align="center">
<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Animals/Seedling.png" width="56" alt=""/>
<h3>Beginner friendly</h3>
<p align="left">Plain HTML, CSS and JavaScript. <b>No framework, no build step.</b> Every issue says which file to open and how to check your work.</p>
</td>
</tr>
</table>

> [!NOTE]
> Not affiliated with, endorsed by, or connected to LinkedIn. "LinkedIn" is a trademark of LinkedIn Corporation.
> The app never uses LinkedIn's logo or copies LinkedIn's interface.

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Light%20Bulb.png" width="34" alt=""/> Why build this?</h2>

- LinkedIn's own *Year in Review* shows days active and new connections, **not your posts, impressions or growth**.
- Other tools are either **dashboards** (charts, not stories) or fetch profile pages from a link (scraping).
- Wrapped-style recaps get shared every December. **The shareable card is the whole product.**

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Triangular%20Ruler.png" width="34" alt=""/> How it works</h2>

```mermaid
flowchart LR
    U([👤 You]) -->|export .xlsx| LI[(LinkedIn<br/>Analytics)]
    LI --> U
    U -->|drop file| APP

    subgraph APP ["🌐 Browser · parses and analyzes the export locally"]
        direction LR
        P[parse.js<br/>read Excel] --> S[stats.js<br/>count numbers]
        S --> G[persona.js<br/>personality + badges]
        G --> C[cards.js<br/>story cards]
        C --> SH[share.js<br/>card → PNG]
    end

    SH -->|one tap| FEED[(Your LinkedIn feed)]
```

| Step | File | In plain words |
|:--|:--|:--|
| 1 | `parse.js` | Opens the Excel file with [SheetJS](https://sheetjs.com) and gives back its rows |
| 2 | `stats.js` | Adds rows up into big numbers: total impressions, best month, top post… |
| 3 | `persona.js` | Picks your personality (*The Rising Star* 🚀) and badges (⚪🔵🟣🟡) |
| 4 | `cards.js` | Shows 9 cards you tap/swipe through, like Instagram stories |
| 5 | `share.js` | Turns a card into a PNG and opens the share sheet → LinkedIn |

📐 **Full architecture, with every diagram, contract and decision:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Party%20Popper.png" width="34" alt=""/> The 9 cards</h2>

<table align="center">
<tr>
<td align="center">1️⃣<br><b>Intro</b><br><sub>"Your 2026 on LinkedIn"</sub></td>
<td align="center">2️⃣<br><b>Impressions</b><br><sub>"≈ 4 cricket stadiums"</sub></td>
<td align="center">3️⃣<br><b>Best month</b><br><sub>when you peaked</sub></td>
</tr>
<tr>
<td align="center">4️⃣<br><b>Top post</b><br><sub>your biggest hit</sub></td>
<td align="center">5️⃣<br><b>Follower growth</b><br><sub>start → end</sub></td>
<td align="center">6️⃣<br><b>Engagement rate</b><br><sub>do people react?</sub></td>
</tr>
<tr>
<td align="center">7️⃣<br><b>Your personality</b><br><sub>the shareable one</sub></td>
<td align="center">8️⃣<br><b>Badges unlocked</b><br><sub>with rarity</sub></td>
<td align="center">9️⃣<br><b>Outro</b><br><sub>share + tag 3 friends</sub></td>
</tr>
</table>

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Trophy.png" width="34" alt=""/> Gamification</h2>

<table width="100%">
<tr>
<td width="50%" valign="top">

**🎭 Personalities** (first match wins)

| | Personality | When |
|:--:|:--|:--|
| 🦹 | The Viral Villain | top post ≥ 40% of all impressions |
| 🧲 | The Engagement Magnet | engagement rate ≥ 5% |
| 🚀 | The Rising Star | followers grew ≥ 50% |
| ⚙️ | The Consistency Machine | active on ≥ 200 days |
| 👀 | The Silent Lurker | < 1,000 impressions |
| 🧱 | The Steady Builder | everyone else |

</td>
<td width="50%" valign="top">

**🏅 Badge rarity** (fixed numbers, never fake "top 5%")

| Badge | ⚪ | 🔵 | 🟣 | 🟡 |
|:--|:--|:--|:--|:--|
| Impressions | <5k | 5k+ | 50k+ | 500k+ |
| Followers gained | <100 | 100+ | 1k+ | 10k+ |
| Engagement rate | <2% | 2%+ | 4%+ | 8%+ |

⚪ Common · 🔵 Rare · 🟣 Epic · 🟡 Legendary

</td>
</tr>
</table>

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Mobile%20Phone.png" width="34" alt=""/> Sharing</h2>

| Device | What happens |
|:--|:--|
| 📱 **Phone** | The share sheet opens with your card attached (Web Share API) → pick LinkedIn → post |
| 💻 **Desktop** | The PNG downloads, the caption is copied, and LinkedIn's post box opens → attach and post |

Cards are **1080 × 1350** (4:5), the size that fills the LinkedIn feed on a phone.

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Symbols/No%20Entry.png" width="34" alt=""/> What we will NOT build</h2>

| ❌ Not doing | Why |
|:--|:--|
| Fetching a profile from its URL | Scraping is unreliable and may violate LinkedIn's terms |
| Using profile sign-in as analytics | Basic OpenID Connect provides identity claims, not post or audience analytics |
| Sending the Analytics export to a backend | The export stays in the browser; an optional Worker handles only the profile authorization flow |
| "You're in the top 5%" | We can't see other users' data. A made-up percentile is a lie |

### Optional LinkedIn profile connection

The optional connection requests only the OpenID Connect `openid profile` scopes. LinkedIn redirects through the Cloudflare Worker, which exchanges the authorization code server-side and returns only the account name to the browser. The access token is not returned to the page or persisted. This does **not** retrieve posts, impressions, followers, or analytics; upload the `.xlsx` export for those cards. The profile URL field is validated locally and is never fetched or sent to the Worker. The app does not verify that the URL or export belongs to the account you authorize.

To enable the button on a deployment:

1. Register the Worker callback URL (`https://<worker-host>/oauth/callback`) as the authorized redirect URL in your LinkedIn app, with the OpenID Connect sign-in product enabled.
2. Set `APP_ORIGIN` and `LINKEDIN_REDIRECT_URI` in the Worker environment. Store `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET` as Worker secrets; never put the secret in the static site.
3. Set the `linkedin-oauth-worker` meta tag in `index.html` to the HTTPS Worker origin. Leave it empty to keep the optional connection disabled.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ANDROIDHASSAN/ANDROIDHASSAN/main/assets/divider-dark.svg">
  <img alt="" src="https://raw.githubusercontent.com/ANDROIDHASSAN/ANDROIDHASSAN/main/assets/divider-light.svg" width="100%">
</picture>

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Clipboard.png" width="34" alt=""/> Tasks: pick one!</h2>

<p align="center">
Every issue tells you <b>what it is</b>, <b>which file to open</b>, <b>step-by-step what to do</b>, and <b>how to check it works</b>.<br>
New to Git or pull requests? Start with <a href="CONTRIBUTING.md"><b>CONTRIBUTING.md</b></a>, a 9-step guide to your first PR.<br>
📄 Prefer one printable page? <a href="docs/v1-tasks.pdf"><b>Download the v1 task list (PDF)</b></a><br>
🌱 Never coded before? <a href="docs/zero-to-first-contribution.pdf"><b>Zero to your first contribution (PDF)</b></a>: no-code tasks, AI editors (Antigravity, Kiro), Hindi + English videos and every tool link
</p>

**🧭 Which task fits you?**

| If you like… | Start with |
|:--|:--|
| 🎨 HTML & CSS, making things pretty | [#3](../../issues/3) upload screen · [#17](../../issues/17) export helper · [#7](../../issues/7) card designs · [#14](../../issues/14) mobile + a11y |
| 🧩 JavaScript logic & puzzles | [#8](../../issues/8) personality · [#9](../../issues/9) badges · [#12](../../issues/12) captions · [#5](../../issues/5) stats |
| 📊 Data & spreadsheets | [#1](../../issues/1) export format · [#4](../../issues/4) parser · [#13](../../issues/13) edge cases |
| 📱 Browser APIs | [#6](../../issues/6) story player · [#10](../../issues/10) PNG export · [#11](../../issues/11) share flow |
| ⚙️ Setup & deploy | [#2](../../issues/2) skeleton · [#15](../../issues/15) privacy |
| ✍️ Writing, design, research, **no coding at all** | see **No-code tasks** below 👇 |
| ☁️ Backend, APIs, databases (v2) | [#28](../../issues/28) Worker setup · [#32](../../issues/32) D1 schema · [#35](../../issues/35) share links · see **v2 backend tasks** below 👇 |

**📋 All tasks**

| # | Task | Level | Wait for |
|:--:|:--|:--:|:--:|
| [#1](../../issues/1) | Write down what's inside the LinkedIn export + make a fake sample | 🟢 easy | — |
| [#2](../../issues/2) | Project skeleton + put it online | 🟢 easy | — |
| [#3](../../issues/3) | Upload screen (drag & drop, errors, privacy line) | 🟢 easy | #2 |
| [#17](../../issues/17) | "How to export your data" helper | 🟢 easy | #2 |
| [#4](../../issues/4) | Parser: Excel file → rows | 🟡 medium | #1 |
| [#5](../../issues/5) | Stats: rows → big numbers | 🟡 medium | #4 |
| [#6](../../issues/6) | Story player (tap / swipe / progress bar) | 🟡 medium | #2 |
| [#7](../../issues/7) | Design the 9 cards | 🟡 medium | #6 |
| [#8](../../issues/8) | Personality picker | 🟢 easy | sample stats |
| [#9](../../issues/9) | Badges with rarity | 🟢 easy | sample stats |
| [#10](../../issues/10) | Card → PNG image | 🟡 medium | #7 |
| [#11](../../issues/11) | Share button (phone + desktop) | 🟡 medium | #10 |
| [#12](../../issues/12) | Caption writer + "tag 3 friends" card | 🟢 easy | #8 |
| [#13](../../issues/13) | Weird data: empty, new account, other languages | 🟡 medium | #5 |
| [#14](../../issues/14) | Works great on phones + screen readers | 🟢 easy | #7 |
| [#15](../../issues/15) | Privacy lock-down (CSP, no trackers) | 🟢 easy | #2 |
| [#16](../../issues/16) | v2: full data ZIP → connections cards | 🔴 hard | v1 shipped |

**✍️ No-code tasks** (writing, design, research, testing: zero programming)

| # | Task | Type | Level |
|:--:|:--|:--:|:--:|
| [#1](../../issues/1) | Write down what's inside the LinkedIn export + make a fake sample | 📊 research | 🟢 easy |
| [#17](../../issues/17) | "How to export your data" guide with screenshots | 📝 docs | 🟢 easy |
| [#18](../../issues/18) | Personality one-liners (3 per personality) | ✍️ writing | 🟢 easy |
| [#19](../../issues/19) | Fun real-world comparisons ("≈ 4 cricket stadiums") | 🔎 research | 🟢 easy |
| [#20](../../issues/20) | Design mockups for the 9 cards (Figma / Canva) | 🎨 design | 🟡 medium |
| [#21](../../issues/21) | Logo + brand colours | 🎨 design | 🟡 medium |
| [#22](../../issues/22) | Repo social preview image | 🎨 design | 🟢 easy |
| [#23](../../issues/23) | Launch kit: LinkedIn launch post + captions | 📣 marketing | 🟢 easy |
| [#24](../../issues/24) | Export sheet/column names in other languages | 🌍 research | 🟢 easy |
| [#25](../../issues/25) | Manual test checklist (QA) | 🧪 testing | 🟢 easy |
| [#26](../../issues/26) | Beginner review of our docs | 👀 review | 🟢 easy |
| [#27](../../issues/27) | FAQ: privacy, how it works, troubleshooting | 📝 docs | 🟢 easy |

All of these are open to start **today**. Filter by the [`no-code`](../../issues?q=is%3Aissue+is%3Aopen+label%3Ano-code) label.

**☁️ Additional backend tasks** (Cloudflare Workers, JavaScript, serverless)

The optional Worker currently supports basic-profile authorization only. Future tasks add a live counter, shareable links with a card preview, honest "top X%" stats and AI captions.
**Your LinkedIn file still never leaves your browser**: future backend features must receive only the documented opt-in data.
Design, API and database: [`docs/ARCHITECTURE.md` → section 11](docs/ARCHITECTURE.md#11-v2-the-backend-optional-extras).

| # | Task | Level | Wait for |
|:--:|:--|:--:|:--:|
| [#28](../../issues/28) | Set up the Cloudflare Worker project | 🟡 medium | — |
| [#29](../../issues/29) | Auto-deploy with GitHub Actions | 🟡 medium | #28 |
| [#30](../../issues/30) | Router, JSON helpers, error format, CORS | 🟡 medium | #28 |
| [#31](../../issues/31) | Rate limiting on every write endpoint | 🟡 medium | #30 |
| [#32](../../issues/32) | D1 database schema + migrations | 🟡 medium | #28 |
| [#33](../../issues/33) | Live "X people got their Wrapped" counter | 🟡 medium | #31, #32 |
| [#34](../../issues/34) | "You're one of 12% Viral Villains" stats | 🟡 medium | #33 |
| [#35](../../issues/35) | Shareable links with card preview (`/c/:id`) | 🔴 hard | #31, #32 |
| [#36](../../issues/36) | "Create share link" button (opt-in) | 🟡 medium | #35, #10 |
| [#37](../../issues/37) | Honest "Top X%" percentiles (opt-in) | 🔴 hard | #31, #32 |
| [#38](../../issues/38) | ✨ AI caption endpoint with budget cap | 🔴 hard | #31 |
| [#39](../../issues/39) | Backend tests (Vitest) + CI | 🟡 medium | #28 |
| [#40](../../issues/40) | Privacy & security review for v2 | 🟡 medium | #33, #35 |
| [#41](../../issues/41) | Monitoring, alerts, free-tier limits | 🟢 easy | #29 |
| [#16](../../issues/16) | Full data ZIP → connections cards (frontend) | 🔴 hard | v1 shipped |

Filter by the [`backend`](../../issues?q=is%3Aissue+is%3Aopen+label%3Abackend) label.

> [!TIP]
> "Wait for" doesn't always mean wait. Tasks #6–#9 can start **today** using the `SAMPLE_STATS` object in
> [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#the-stats-object).

**🏁 v1 is done when** a stranger can export their file, see all 9 cards on a phone, and post a card to LinkedIn in **under 2 minutes**.

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Toolbox.png" width="34" alt=""/> Tech stack</h2>

<p align="center">
<img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5"/>
<img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3"/>
<img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript"/>
<img src="https://img.shields.io/badge/SheetJS-xlsx-217346?style=for-the-badge" alt="SheetJS"/>
<img src="https://img.shields.io/badge/html--to--image-PNG-ff7ab6?style=for-the-badge" alt="html-to-image"/>
<img src="https://img.shields.io/badge/GitHub%20Pages-222222?style=for-the-badge&logo=githubpages&logoColor=white" alt="GitHub Pages"/>
</p>

```
linkedin-wrapped/
├── index.html          upload screen + card player
├── styles.css          all the looks
├── tests.html          open in browser → runs every check
├── src/
│   ├── main.js         glue: calls everything in order
│   ├── parse.js        Excel → rows
│   ├── stats.js        rows → stats
│   ├── persona.js      stats → personality + badges
│   ├── caption.js      stats → post caption
│   ├── cards.js        the 9 cards + story player
│   └── share.js        card → PNG → share
├── fixtures/           FAKE sample exports only, never real data
├── assets/             images for this README
└── docs/ARCHITECTURE.md
```

**v2 backend:** <img src="https://img.shields.io/badge/Cloudflare%20Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white" alt="Cloudflare Workers"/> <img src="https://img.shields.io/badge/D1-database-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="D1"/> <img src="https://img.shields.io/badge/R2-storage-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="R2"/> in `backend/`, plain JavaScript, no framework.

Adding any other library needs a reason in the PR.

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Travel%20and%20places/Rocket.png" width="34" alt=""/> Run it locally</h2>

```bash
git clone https://github.com/ANDROIDHASSAN/linkedin-wrapped.git
cd linkedin-wrapped
python3 -m http.server 8000      # then open http://localhost:8000
```

No `npm install`. That's it.

<h2 align="center"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Hand%20gestures/Handshake.png" width="34" alt=""/> Contributing in 4 lines</h2>

1. Pick an issue → comment **"I'll take this"** (3 days quiet = free again).
2. Branch name: `<issue-number>-short-name`, e.g. `4-xlsx-parser`.
3. One issue per PR, with `Closes #N` in the description.
4. **Never commit a real person's LinkedIn export.**

Full walkthrough for first-timers → [**CONTRIBUTING.md**](CONTRIBUTING.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ANDROIDHASSAN/ANDROIDHASSAN/main/assets/divider-dark.svg">
  <img alt="" src="https://raw.githubusercontent.com/ANDROIDHASSAN/ANDROIDHASSAN/main/assets/divider-light.svg" width="100%">
</picture>

<p align="center">
Made with 💜 by <a href="https://github.com/ANDROIDHASSAN">Hassan Kazi</a> and every contributor who picks up an issue.<br>
<sub>If this helped you, ⭐ the repo. It helps more beginners find it.</sub>
</p>
