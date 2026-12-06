# LinkedIn Wrapped implementation roadmap

**Status snapshot:** 2026-12-06
**Purpose:** One source of truth for the implementation sequence, scope, dependencies,
acceptance checks, and LinkedIn OAuth prerequisites. This is a plan, not evidence that an
issue is complete.

GitHub issue states are unchanged by this local work. The issue matrix records upstream status
and local implementation progress separately.

## Repository baseline at audit start

- The project is a static, vanilla HTML/CSS/JavaScript ES-module application.
- The merged PR #42 created the project skeleton and closed issue #2. PR #42 is not an issue.
- Issue #43 (contributors page) is closed; PR #45 is merged. Issue #44 remains open.
- Current issue inventory: 43 issues, 41 open and 2 closed (#2 and #43).
- At audit start, the upload panel was not wired to a file input. Core parser, statistics,
  personality, cards, caption, and sharing functions are stubs.
- The current browser test page checks module exports, sample stats, and contributor sanitization;
  it does not yet test the complete product behavior.
- There is no documented real export format, anonymized XLSX fixture, backend, OAuth flow, or
  LinkedIn API adapter.

## Product and architecture decisions

1. Keep the existing vanilla frontend and current module contracts where practical.
2. Keep XLSX/ZIP parsing in the browser. Never upload raw exports or commit real member data.
3. Make official LinkedIn connection an optional acquisition source, not a launch dependency.
   OAuth sign-in alone must not be presented as access to analytics.
4. Both acquisition paths must normalize into one internal contract. The stats and story modules
   must not depend on XLSX headers or LinkedIn response shapes.
5. Represent unavailable values as `null`; include source and field-availability information.
   Never fabricate values, comparisons, percentile claims, or API capabilities.
6. Backend features, OAuth tokens, share links, AI captions, and analytics require truthful,
   opt-in privacy explanations and security tests before launch.
7. Do not mark an issue complete until its acceptance checks have passed.

### Proposed normalized data boundary

The precise schema must be finalized against verified export samples and approved API responses.
This is a proposal, not a claim that LinkedIn provides every field:

```js
{
  source: "xlsx" | "linkedin_api" | "zip",
  year: 2026,
  posts: [{
    id: null,
    createdAt: null,
    impressions: null,
    engagements: null,
    url: null
  }],
  dailyAnalytics: [],
  followers: { start: null, end: null, gained: null },
  profileAnalytics: { profileViews: null, searchAppearances: null },
  availability: {
    posts: false,
    postAnalytics: false,
    followerHistory: false,
    connectionsList: false
  }
}
```

Keep the documented `stats` object as the consumer-facing result where possible. Add or clarify
nullable fields only with matching tests and documentation.

## Phased implementation sequence

### Phase 0 — Preserve and verify the foundation

- Retain the completed skeleton (#2) and contributor page (#43).
- Do not recreate files or mark either issue open again.

### Phase 1 — Browser-only v1 data foundation

Implement #1, #3, #4, #5, #13, and #17. #1 blocks parser correctness until actual sheet names and
headers are verified. The upload UI (#3) and export helper (#17) can proceed independently from
schema discovery.

**Execution order:** #3 (first implementation), #17, #1, #4, #5, #13. Parser/metric work must use
documented, anonymized fixtures. Do not use a real LinkedIn export as a committed fixture.

### Phase 2 — Wrapped story experience

Implement #6, #7, #8, #9, #10, #11, #12, and #14. Use sample stats until Phase 1 produces real
normalized fixture coverage. Complete card and accessibility behavior before treating the
experience as launch-ready.

### Phase 3 — Privacy, content, design, and community

Implement #15, #18–#27, and #44. Update claims to match actual network behavior. Add contributors
only with their explicit permission. Treat #19 comparisons as researched content, not generated
statistics.

### Phase 4 — Optional backend and approved LinkedIn connection

Implement #28–#41 in dependency order. OAuth is additional scope and requires the provider
prerequisites below. Implement only documented, approved endpoints and scopes. Do not represent an
OAuth shell or mocked endpoint as production LinkedIn analytics.

### Phase 5 — ZIP archive v2

Implement #16 after v1 is working and the real archive structure is documented using anonymized
fixtures. Preserve differences between export-derived and API-derived metrics.

## Issue-by-issue plan and acceptance checks

| Issue | GitHub status / local progress | Plan and acceptance check | Dependencies |
|---|---|---|---|
| #1 | Open | Document verified sheets, exact headers, date/number formats, metric availability, and create an anonymized XLSX fixture. Confirm no names, post text, or real post URLs remain. | None |
| #2 | Closed | Preserve the existing skeleton; do not recreate it. | Done by merged PR #42 |
| #3 | Open / Implemented locally; guide destination pending #17 | Add file picker, drag/drop, extension/empty-file validation, accessible loading/error feedback, and privacy/export-help text. Verify keyboard operation and rejected file types. | #2 |
| #4 | Open | Implement `parseExport(file)` against #1 documentation; test valid fixture, wrong type, non-LinkedIn workbook, empty workbook, and meaningful error codes. | #1 |
| #5 | Open | Implement the existing stats contract; test totals, best month, top post, engagement rate, followers, active days, year filtering, and unavailable values. | #4 |
| #6 | Open / Implemented locally; browser and interaction checks passed | Implement one-card-at-a-time player, progress, previous/next, keyboard, touch/swipe, and final-card behavior. | #2; sample stats can unblock |
| #7 | Open / Implemented locally; 4:5 and missing-data checks passed | Render all nine 4:5 cards; test null values, year changes, readability, and no fabricated comparisons. | #6 |
| #8 | Open / Implemented locally; threshold and incomplete-data checks passed | Implement six personality types in documented precedence; test each threshold and incomplete-data behavior. | Sample stats |
| #9 | Open / Implemented locally; boundary and null checks passed | Implement Common/Rare/Epic/Legendary badges with centralized thresholds; test exact boundaries and nulls. | Sample stats |
| #10 | Open / Implemented locally; browser export verified at 1080×1350 | Export exactly 1080×1350 PNG; verify fonts, gradients, layout bounds, and static animation state. | #7 |
| #11 | Open / Implemented locally; mocked browser paths pass; device verification pending | Implement Web Share, download/copy fallback, LinkedIn composer navigation, and friendly cancellation. Test supported and unsupported browser paths. | #10 |
| #12 | Open / Implemented locally; template, length, hashtag, and null checks passed | Add at least three captions per personality; enforce under 300 characters, at most two hashtags, null-safe metrics, and correct formatting. | #8 |
| #13 | Open | Add fixture tests for empty/new accounts, zero metrics, missing follower history, incomplete data, date formats, and unsupported languages. | #5; #24 informs mappings |
| #14 | Open | Verify screen-reader labels, keyboard controls, visible focus, contrast, reduced motion, safe areas, and 360px layouts. | #7 |
| #15 | Open | Document real data/network flows, add a suitable CSP, and verify it against hosting constraints and all loaded resources. | #2 |
| #16 | Open | Document actual ZIP contents, parse relevant CSV locally, test partial archives/deduplication/combined inputs, and avoid unsupported connection claims. | V1 shipped |
| #17 | Open / Text-only guide in place; screenshots and first-time-user validation pending | Add step-by-step export instructions and troubleshooting; ensure upload UI links to them. Current flow details are user-reported and marked unverified. | #2 |
| #18 | Open / 24 line options drafted; provisional stars, friend vote pending | Write three distinct, accurate descriptions for each of the six personality types. | Confirm #8 definitions |
| #19 | Open / Thirteen sourced comparisons posted in an issue comment; closing was denied for insufficient repository permission | Research and cite ten or more comparisons; verify units/calculations and label them as illustrative comparisons. Draft is in `docs/copy/comparisons.md`; integration into product cards is separate. | Metric definitions |
| #20 | Open / Nine 1080×1350 mockups and preview page pushed to the fork; issue comment posted. Figma/Canva project link and phone-size review remain. | Produce nine coherent card mockups and map each to the implemented card. | Card content/design |
| #21 | Open / Logo and favicon assets pushed to the fork; palette/font details posted in an issue comment. README intentionally omitted per user request. | Deliver logo/favicons and documented palette; test assets at intended sizes. | None |
| #22 | Open / 1280×640 PNG under 1 MB pushed to the fork and embedded in an issue comment; repository owner still needs to upload it in Settings → Social preview. | Create and attach a 1280×640 social preview PNG with the requested title/tagline and no LinkedIn logo. | None |
| #23 | Open | Prepare launch post/captions with accurate privacy, API access, and endorsement claims. | Product behavior stable |
| #24 | Open | Add configurable, evidence-based language/header mappings; test selection and unsupported headers. | #1, #4 |
| #25 | Open | Write a repeatable manual QA checklist for browsers, devices, accessibility, privacy, and sharing. | Features implemented |
| #26 | Open | Review beginner docs with feedback and update confusing steps; validate instructions against the repo. | Existing docs |
| #27 | Open | Add accurate FAQ for import, privacy, troubleshooting, and LinkedIn API limitations. | Actual behavior known |
| #28 | Open | Create Worker project/configuration and verify local health endpoint. | None |
| #29 | Open | Add deploy workflow using managed secrets; verify a successful deployment without exposing secrets. | #28 |
| #30 | Open | Implement router, response/error helpers, and origin allowlist; test allowed/disallowed origins and malformed requests. | #28 |
| #31 | Open | Rate-limit every write route; test limits, reset behavior, and error response. | #30 |
| #32 | Open | Add D1 schema/migrations; test clean database setup and migration behavior. | #28 |
| #33 | Open | Implement anonymous counter with minimal retention; test increment/read and failure handling. | #31, #32 |
| #34 | Open | Implement personality distribution from eligible counts; test low-volume disclosures and correct aggregation. | #33 |
| #35 | Open | Implement opt-in share-link storage, preview, expiry, and deletion; test unauthorized deletion and missing IDs. | #31, #32 |
| #36 | Open | Add consentful share-link UI; test create/error/delete flows and that no link is created without user action. | #35, #10 |
| #37 | Open | Implement opt-in metric buckets and readiness threshold; test no unsupported percentile claims below threshold. | #31, #32 |
| #38 | Open | Add optional AI caption endpoint with budget/rate limits; test provider errors, input minimization, and non-retention. | #31 |
| #39 | Open | Add automated Worker tests and CI; verify all implemented endpoints and failure paths. | #28 |
| #40 | Open | Perform privacy/security review against actual implementation, including OAuth if present; track and resolve findings. | #33, #35; OAuth adds scope |
| #41 | Open | Configure monitoring/alerts and document free-tier limits; test alert path and deployment health. | #29 |
| #43 | Closed | Preserve the contributor page and validation; no duplicate implementation. | Done by merged PR #45 |
| #44 | Open | Add only contributors who explicitly consent; validate each entry and test rendering. | Consent |

## Dependency graph

```text
#1 -> #4 -> #5 -> #13
                 └-> #8 -> #12
                 └-> #9
#2 -> #3, #6 -> #7 -> #10 -> #11
                   └-> #14
#2 -> #15, #17
#1/#4 -> #24
v1 shipped -> #16
#28 -> #29 -> #41
#28 -> #30 -> #31 -> #33 -> #34
#28 -> #32 ────────┘
#31/#32 -> #35 -> #36
#31/#32 -> #37
#31 -> #38
#28 -> #39
#33/#35 -> #40
```

## LinkedIn OAuth/API prerequisites

Before implementing a live connection:

1. Create/identify the LinkedIn Developer application and verify the organization/page requirements
   applicable to the desired API product.
2. Confirm which products, member permissions/scopes, endpoints, and fields are actually approved.
   OpenID Connect profile/email access alone is not analytics access.
3. Record the deployment domain and exact OAuth callback URL, then configure the same redirect URI
   in the LinkedIn application.
4. Select and configure the Worker environment, secure session design, CSRF/state validation,
   token expiry/revocation handling, and minimum retention policy.
5. Keep client secrets and tokens out of source, browser storage, logs, and chat; store secrets in
   the deployment secret manager.
6. Use mocked API responses only in automated tests. Mark the integration unverified until real
   authorization and approved endpoint tests succeed.

Safe information to provide for planning is the approved product/scope names, permitted endpoint
and field list, and intended callback domain/URL. Never provide a client secret, authorization
code, access/refresh token, or real LinkedIn export.

## Current execution checkpoint

Local work has implemented the upload UI (#3), six personality types and badges (#8/#9), caption
generation (#12), the nine-card story/player experience (#6/#7), PNG export (#10), the share flow
(#11), and a text-only export guide (#17). The personality-copy draft (#18) contains 24 options;
the longest is 67 characters, and its stars are provisional editor picks pending friend feedback.
`tests.html` reports 103/103 checks passing, including native-share and cancellation behavior,
desktop download/copy/composer behavior, export-guide linking and disclosure checks, keyboard
navigation, and missing-data fallbacks. The export guide is based on user-reported behavior,
explicitly marked unverified, and was checked for horizontal overflow at 360px. It still needs
screenshots and first-time-user validation. An actual browser render produced a 1080×1350 PNG
with the expected gradient. Modified JavaScript passes `node --check`, and `git diff --check` passes.

Issue #19 has thirteen sourced comparisons across small (aircraft), medium (venues), and huge
(2020 Census populations) scales, with sample sentences in `docs/copy/comparisons.md`. The copy
explicitly labels them as illustrative count comparisons, not unique reach or actual attendance;
review the linked source figures before publication.

The #19 comparison list is linked from an upstream issue comment, but the issue remains open
because this account cannot close upstream issues. Issue #20's nine card mockups and #21's logo
and favicon assets are on the fork branch `issue-20-card-mockups`; their progress and remaining
acceptance gaps are recorded in upstream comments. For #22, `assets/social-preview.png` is a
1280×640, 210 KB PNG and is embedded in an upstream issue comment. The repository owner still
needs to upload it as the repository's Social preview. No README was added for #21, per request.

The parser remains a TODO (#4), so a non-empty `.xlsx` currently reaches it and displays the
existing processing error; no fake Wrapped output is produced. The upload-help link now targets
the text-only `#how-to-export` guide. Its reported desktop/mobile availability and download timing
are labeled as user-reported, not independently verified; screenshots and friend testing are still
needed. Issue #1 remains the data-pipeline blocker until verified export metadata or an anonymized
fixture is available. GitHub issues are not closed by this local work.
