// Leaderboard: everyone who makes a Wrapped while signed in, and everyone who has a Wrapped page.
// GET    /api/leaderboard?year=2026 → { year, entries: [{ name, impressions, engagements, page, image, personality }] },
//        most reach first. impressions/engagements are null for people with a page but no numbers (pages made
//        before the board existed). page/image/personality only when the person has a Wrapped page (api/profile.js),
//        read fresh each time, so a deleted page drops off the board too.
// POST   /api/leaderboard  Authorization: Bearer <Clerk token>; JSON { name, year, impressions, engagements, auto }
//        → 201. The app sends it with auto: true after every story; auto never overrides "Remove me".
// DELETE /api/leaderboard?year=2026  Authorization: Bearer <Clerk token> → 204: hidden from the board, numbers erased.
// Storage: private Vercel Blob, leaderboard/<year>/<code>.json, one per Google account per year (PRIVACY.md →
// Leaderboard). Only these two totals and the name; never the file or any other number.
// ponytail: the numbers come from the browser (the file is read there), so they are trusted as sent within
// sane bounds; a signed-in person could post fake ones. Add a report/hide list if that shows up.
import { put, list, get } from "@vercel/blob";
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
const OPTS = { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" };
const path = (year, code) => `leaderboard/${year}/${code}.json`;

const readJson = async (pathname) => {
  const res = await get(pathname, { access: "private", useCache: false }).catch(() => null);
  return res?.statusCode === 200 ? JSON.parse(await new Response(res.stream).text()) : null;
};

// Every blob under a prefix, past the 1000-per-call limit.
async function listAll(prefix) {
  const out = [];
  for (let cursor; ;) {
    const page = await list({ prefix, cursor, limit: 1000 });
    out.push(...page.blobs);
    if (!page.hasMore) return out;
    cursor = page.cursor;
  }
}

// One person's card: their numbers (if any) and their Wrapped page (if any), or null when they are hidden or have neither.
async function card(year, code) {
  const [entry, profile] = await Promise.all([readJson(path(year, code)), readProfile(code)]);
  if (entry?.hidden) return null;
  // A page from another year isn't this year's Wrapped.
  const pageCounts = profile && (!profile.year || profile.year === year);
  if (!entry && !pageCounts) return null;
  const page = pageCounts ? `/u/${slug(profile.name)}${code}` : null;
  return {
    name: entry?.name || profile.name || "Someone",
    impressions: entry?.impressions ?? null,
    engagements: entry?.engagements ?? null,
    page,
    image: page && `${page}/og.jpg?v=${encodeURIComponent(profile.v ?? "")}`,
    personality: (pageCounts && profile.personality) || null,
  };
}

export async function GET(request) {
  const year = yearOf(new URL(request.url).searchParams.get("year"));
  if (!year) return error("BAD_REQUEST", "Only this year's or last year's board.");
  // Only cache misses reach here; a burst of cache-busting query strings gets throttled per visitor.
  const limited = rateLimited(request, 30);
  if (limited) return limited;
  // ponytail: lists every profile blob and reads two small files per person on each cache miss (once a minute
  // at most); move to a database or a prebuilt board file past a few thousand people.
  const [boards, profiles] = await Promise.all([listAll(`leaderboard/${year}/`), listAll("profiles/")]);
  const codes = new Set([...boards, ...profiles].map((b) => /^(?:leaderboard\/\d{4}|profiles)\/([0-9a-f]{10})\.json$/.exec(b.pathname)?.[1]).filter(Boolean));
  const entries = (await Promise.all([...codes].map((code) => card(year, code)))).filter(Boolean)
    .sort((a, b) => (b.impressions ?? -1) - (a.impressions ?? -1));
  return new Response(JSON.stringify({ year, entries }), {
    // Someone who removes themselves leaves the board within a minute.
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
  const at = path(year, await codeFor(sub));
  // The automatic send after a story never brings back someone who pressed "Remove me"; pressing Join again does.
  if (body.auto === true && (await readJson(at))?.hidden) return json({ hidden: true });
  await put(at, JSON.stringify({ name, impressions, engagements }), OPTS);
  return json({ ok: true }, 201);
}

export async function DELETE(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const sub = await userId(request);
  if (!sub) return error("UNAUTHORIZED", "Sign in with Google to leave the leaderboard.", 401);
  const year = yearOf(new URL(request.url).searchParams.get("year"));
  if (!year) return error("BAD_REQUEST", "Only this year's or last year's entry.");
  // A marker, not a delete: their Wrapped page alone would otherwise put them back on the board.
  await put(path(year, await codeFor(sub)), JSON.stringify({ hidden: true }), OPTS);
  return new Response(null, { status: 204 });
}
