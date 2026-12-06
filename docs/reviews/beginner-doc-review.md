# Beginner documentation review

Reviewed the README, CONTRIBUTING guide, zero-to-first-contribution PDF, and issue #40 on 7 December
2026. These points could confuse a beginner; the first five have been corrected in this PR:

1. **The README described the whole app as “100% in your browser.”** The workbook is local, but a
   chosen share link uploads a collage. The privacy badge and explanation now distinguish these.
2. **The README named GitHub Pages as the host.** The current app and share functions use Vercel.
   The hosting badge now matches that.
3. **The architecture said “There is no server” and showed the full app as browser-only.** The
   current share flow uses a Vercel Function and Blob. The overview now shows the optional request.
4. **The backend section described D1, R2, Worker routes, counters, percentiles and AI as current.**
   Only share links are implemented in the current Vercel app. The architecture now describes those
   routes and marks the original Cloudflare issue plan as historical pending maintainer review.
5. **The privacy table called the shared collage free of raw numbers and described Cloudflare IP
   handling.** The collage includes visible card metrics; the current rate limit is an in-memory
   Vercel Function counter. The privacy table now matches the code.

The beginner PDF is a setup and learning guide, not a source of current feature status. It directs
readers to check issue prerequisites before choosing a task, which remains important because the
backend plan changed.
