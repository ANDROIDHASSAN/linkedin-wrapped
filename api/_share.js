// Shared bits of the share-link functions (#35). Files starting with "_" are not routes on Vercel.
// Storage: a private Vercel Blob store. Per link, two blobs that expire on their own after 30 days:
// shares/<id>.jpg (the collage) and shares/<id>.json ({ year, personality, deleteHash }).
import { get } from "@vercel/blob";

// Where a share link points. A preview deployment sits behind Vercel's login, so a link to it shows
// LinkedIn the login page; previews share production's Blob store, so the production domain works.
export const publicOrigin = (request) =>
  process.env.VERCEL_ENV === "preview" && process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : new URL(request.url).origin;

export const ID = /^[0-9a-f]{16}$/;
export const TTL_DAYS = 30; // PRIVACY.md
export const paths = (id) => ({ jpg: `shares/${id}.jpg`, json: `shares/${id}.json` });

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });
export const error = (code, message, status = 400) => json({ error: { code, message } }, status);

export const sha256 = async (text) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");

// null when the link doesn't exist or has expired.
export async function readMeta(id) {
  if (!ID.test(id)) return null;
  const res = await get(paths(id).json, { access: "private", useCache: false }).catch(() => null);
  if (res?.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text());
}

// 5 requests a minute per visitor. Vercel sets x-real-ip itself, so it can't be faked by the client.
// ponytail: memory of one function instance, so a busy spike spread over instances allows more;
// move to a shared store (Upstash, Edge Config) if abuse shows up.
const hits = new Map();
export function rateLimited(request, max = 5) {
  const ip = request.headers.get("x-real-ip") ?? "local";
  const now = Date.now();
  if (hits.size > 10_000) hits.clear(); // bounded memory
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max ? error("RATE_LIMITED", "Slow down a little 🙂", 429) : null;
}
