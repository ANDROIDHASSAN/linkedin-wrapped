// A signed-in person's own Wrapped page: one per Google account, same link every time they share.
// POST /api/profile   Authorization: Bearer <Clerk token>; form-data name, personality, year,
//                     og (1200×627 JPEG, the LinkedIn preview) and card (one JPEG per card, in order)
//                     → { url } e.g. https://…/u/hassan-kazi-3f9a1c7e20
// GET /api/profile?name=… Authorization: Bearer <Clerk token> → { url }: the same link, nothing stored.
// DELETE /api/profile Authorization: Bearer <Clerk token> → 204, everything for that person is gone.
// Stored until deleted (PRIVACY.md → Wrapped profile). Never the analytics file or raw numbers.
import { put, del, list } from "@vercel/blob";
import { json, error, sha256, rateLimited, publicOrigin } from "./_share.js";
import { userId } from "./_auth.js";
import { profilePaths, readProfile, slug, PERSONALITY } from "./_profile.js";

// 1 MB + 15 × 200 KB stays under the 4.5 MB request limit of Vercel Functions.
const MAX_OG = 1024 * 1024, MAX_CARD = 200 * 1024, MAX_CARDS = 15;
const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
// The code in the link comes from the Clerk id, so a person always gets the same link and nobody else's.
const codeFor = async (sub) => (await sha256(`lw-profile:${sub}`)).slice(0, 10);
// This text ends up on a page under our domain: printable, short, and escaped again when shown.
const cleanName = (v) => String(v ?? "").replace(/[\p{C}<>]/gu, "").trim().slice(0, 60);
const pageUrl = async (request, sub, name) => `${publicOrigin(request)}/u/${slug(cleanName(name))}${await codeFor(sub)}`;

async function jpegBytes(file, max) {
  if (!(file instanceof Blob) || file.size === 0 || file.size > max) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  return isJpeg(bytes) ? Buffer.from(bytes) : null;
}

export async function POST(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const sub = await userId(request);
  if (!sub) return error("UNAUTHORIZED", "Sign in with Google to make your page.", 401);
  let form;
  try {
    form = await request.formData();
  } catch {
    return error("BAD_REQUEST", "Send the images as form-data.");
  }
  const og = await jpegBytes(form.get("og"), MAX_OG);
  const cards = await Promise.all(form.getAll("card").slice(0, MAX_CARDS + 1).map((f) => jpegBytes(f, MAX_CARD)));
  if (!og || !cards.length || cards.length > MAX_CARDS || cards.includes(null)) {
    return error("BAD_REQUEST", `Send one preview JPEG (≤ 1 MB) and 1–${MAX_CARDS} card JPEGs (≤ 200 KB each).`);
  }
  const name = cleanName(form.get("name"));
  const raw = String(form.get("personality") ?? "");
  const personality = PERSONALITY.test(raw) ? raw : "";
  const year = /^\d{4}$/.test(form.get("year") ?? "") ? form.get("year") : "";

  const code = await codeFor(sub);
  const paths = profilePaths(code);
  const old = await readProfile(code);
  const opts = { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "image/jpeg" };
  await Promise.all([put(paths.og, og, opts), ...cards.map((c, k) => put(paths.card(k), c, opts))]);
  if (old?.cards > cards.length) {
    await del(Array.from({ length: old.cards - cards.length }, (_, i) => paths.card(cards.length + i)));
  }
  // Written last: the page only lists cards that are already there.
  const v = Date.now().toString(36); // new image URLs after every share, so no cache shows the old cards
  await put(paths.json, JSON.stringify({ name, personality, year, cards: cards.length, v }),
    { ...opts, contentType: "application/json" });
  return json({ url: await pageUrl(request, sub, name) }, 201);
}

// The page's link before anything is uploaded, so the post's caption can carry it from the first tap.
// Stores nothing; no rate limit, so it doesn't use up the 5 shares a minute.
export async function GET(request) {
  const sub = await userId(request);
  if (!sub) return error("UNAUTHORIZED", "Sign in with Google to get your link.", 401);
  return json({ url: await pageUrl(request, sub, new URL(request.url).searchParams.get("name")) });
}

export async function DELETE(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const sub = await userId(request);
  if (!sub) return error("UNAUTHORIZED", "Sign in with Google to delete your page.", 401);
  const { blobs } = await list({ prefix: profilePaths(await codeFor(sub)).prefix });
  if (blobs.length) await del(blobs.map((b) => b.pathname));
  return new Response(null, { status: 204 });
}
