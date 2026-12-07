// Opt-in leaderboard: signed-in people who press "Join the leaderboard" after their story.
// GET    /api/leaderboard?year=2026 → { year, entries: [{ name, impressions, engagements, page, image, personality }] },
//        most reach first. page/image/personality only when that person also has a Wrapped page (api/profile.js),
//        read fresh each time, so a deleted page drops off the board too.
// POST   /api/leaderboard  Authorization: Bearer <Clerk token>; JSON { name, year, impressions, engagements } → 201
// DELETE /api/leaderboard?year=2026  Authorization: Bearer <Clerk token> → 204, the entry is gone.
// Storage: private Vercel Blob, leaderboard/<year>/<code>.json, one per Google account per year, until removed
// (PRIVACY.md → Leaderboard). Only these two totals and the name; never the file or any other number.
// ponytail: the numbers come from the browser (the file is read there), so they are trusted as sent within
// sane bounds; a signed-in person could post fake ones. Add a report/hide list if that shows up.
import { put, del, list, get } from "@vercel/blob";
import { json, error, rateLimited } from "./_share.js";
import { userId } from "./_auth.js";
import { codeFor, cleanName, readProfile, slug } from "./_profile.js";

const MAX = 1e10; // far above any real yearly impressions
const count = (v) => (Number.isSafeInteger(v) && v >= 0 && v <= MAX ? v : null);
// Only this year or last year (a January Wrapped is still about last year); anything else is null.
// Also keeps the GET cache to two keys per year, so made-up years can't force fresh Blob reads.
const yearOf = (v) => {
  const now = new Date().getUTCFullYear();
  return [String(now), String(now - 1)].includes(String(v ?? now)) ? String(v ?? now) : null;
};
const path = (year, code) => `leaderboard/${year}/${code}.json`;

async function readEntry(pathname) {
  const res = await get(pathname, { access: "private", useCache: false }).catch(() => null);
  if (res?.statusCode !== 200) return null;
  const { name, impressions, engagements } = JSON.parse(await new Response(res.stream).text());
  const code = /([0-9a-f]{10})\.json$/.exec(pathname)?.[1];
  const profile = await readProfile(code);
  if (!profile) return { name, impressions, engagements, page: null, image: null, personality: null };
  const page = `/u/${slug(profile.name)}${code}`;
  return { name, impressions, engagements, page, image: `${page}/og.jpg?v=${encodeURIComponent(profile.v ?? "")}`, personality: profile.personality || null };
}

export async function GET(request) {
  const year = yearOf(new URL(request.url).searchParams.get("year"));
  if (!year) return error("BAD_REQUEST", "Only this year's or last year's board.");
  // Only cache misses reach here; a burst of cache-busting query strings gets throttled per visitor.
  const limited = rateLimited(request, 30);
  if (limited) return limited;
  // ponytail: two Blob reads per entry (entry + page) and only the first 1000 entries; move to a database past that.
  const { blobs } = await list({ prefix: `leaderboard/${year}/`, limit: 1000 });
  const entries = (await Promise.all(blobs.map((b) => readEntry(b.pathname)))).filter(Boolean)
    .sort((a, b) => b.impressions - a.impressions);
  return new Response(JSON.stringify({ year, entries }), {
    // A removed entry leaves the board within a minute.
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=60" },
  });
}

export async function POST(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const sub = await userId(request);
  if (!sub) return error("UNAUTHORIZED", "Sign in with Google to join the leaderboard.", 401);
  const body = await request.json().catch(() => ({}));
  const name = cleanName(body.name);
  const impressions = count(body.impressions), engagements = count(body.engagements);
  const year = yearOf(body.year);
  if (!name || !year || impressions === null || engagements === null || engagements > impressions) {
    return error("BAD_REQUEST", "Send a name, this or last year, and whole-number impressions ≥ engagements.");
  }
  await put(path(year, await codeFor(sub)), JSON.stringify({ name, impressions, engagements }), {
    access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json",
  });
  return json({ ok: true }, 201);
}

export async function DELETE(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const sub = await userId(request);
  if (!sub) return error("UNAUTHORIZED", "Sign in with Google to leave the leaderboard.", 401);
  const year = yearOf(new URL(request.url).searchParams.get("year"));
  if (!year) return error("BAD_REQUEST", "Only this year's or last year's entry.");
  await del(path(year, await codeFor(sub)));
  return new Response(null, { status: 204 });
}
