import { error, json } from "./http.js";
import { PERSONALITIES, PERSONALITY_NAMES, validYear } from "./domain.js";

const DAY = 24 * 60 * 60 * 1000;
const MAX_IMAGE_BYTES = 1024 * 1024;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function bytesToHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return bytesToHex(new Uint8Array(digest));
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function sameSecret(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function htmlResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

function notFoundPage(appOrigin) {
  return htmlResponse(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Wrapped link unavailable</title><body><main><h1>This Wrapped link has expired or was deleted.</h1><a href="${appOrigin}">Make your own LinkedIn Wrapped</a></main></body></html>`, 404);
}

async function findActiveShare(id, env) {
  const row = await env.DB.prepare(`
    SELECT id, personality, year, expires_at FROM shares WHERE id = ?
  `).bind(id).first();
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    await deleteShareData(id, env);
    return null;
  }
  return row;
}

async function deleteShareData(id, env) {
  await env.SHARES.delete(`shares/${id}.png`);
  await env.DB.prepare("DELETE FROM shares WHERE id = ?").bind(id).run();
}

export async function createShare({ request, env }) {
  const length = Number(request.headers.get("content-length"));
  if (!Number.isFinite(length) || length > MAX_IMAGE_BYTES + 64 * 1024) {
    return error("IMAGE_TOO_LARGE", "The card image must be 1 MB or smaller.", 413);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return error("INVALID_FORM", "Send a PNG card image and its card details.", 400);
  }
  const allowedFields = new Set(["image", "personality", "year"]);
  if ([...form.keys()].some((key) => !allowedFields.has(key))
    || form.getAll("image").length !== 1
    || form.getAll("personality").length !== 1
    || form.getAll("year").length !== 1) {
    return error("INVALID_FORM", "Send only an image, personality, and year.", 400);
  }

  const image = form.get("image");
  const personality = form.get("personality");
  const year = Number(form.get("year"));
  if (!(image instanceof File) || image.type !== "image/png" || image.size > MAX_IMAGE_BYTES) {
    return error("INVALID_IMAGE", "The card must be a PNG no larger than 1 MB.", 400);
  }
  if (typeof personality !== "string" || !PERSONALITIES.includes(personality) || !validYear(year)) {
    return error("INVALID_SHARE", "The card details are invalid.", 400);
  }

  const imageBytes = new Uint8Array(await image.arrayBuffer());
  if (!PNG_SIGNATURE.every((byte, index) => imageBytes[index] === byte)) {
    return error("INVALID_IMAGE", "The uploaded file is not a valid PNG.", 400);
  }

  const id = crypto.randomUUID().replaceAll("-", "");
  const deleteToken = randomToken();
  const deleteTokenHash = await hashToken(deleteToken);
  const now = Date.now();
  const expiresAt = now + 30 * DAY;
  const key = `shares/${id}.png`;

  try {
    await env.SHARES.put(key, imageBytes, {
      httpMetadata: { contentType: "image/png", cacheControl: "public, max-age=300, must-revalidate" },
    });
    await env.DB.prepare(`
      INSERT INTO shares (id, delete_token_hash, personality, year, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(id, deleteTokenHash, personality, year, now, expiresAt).run();
  } catch {
    await env.SHARES.delete(key).catch(() => {});
    return error("SHARE_UNAVAILABLE", "The share link could not be created. Please try again.", 503);
  }

  const url = new URL(`/c/${id}`, request.url).toString();
  return json({ id, url, deleteToken }, 201, { "cache-control": "no-store" });
}

export async function readSharePage({ request, env, params }) {
  const appOrigin = env.APP_ORIGIN || "https://linkedin-wrapped-nine.vercel.app";
  const share = await findActiveShare(params.id, env);
  if (!share) return notFoundPage(appOrigin);

  const url = new URL(`/c/${share.id}`, request.url).toString();
  const imageUrl = `${url}/image.png`;
  const title = `${PERSONALITY_NAMES[share.personality]} · LinkedIn Wrapped ${share.year}`;
  const description = "A year on LinkedIn, wrapped as a story card.";
  return htmlResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><meta name="description" content="${description}"><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:image" content="${imageUrl}"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary_large_image"><style>body{font:18px/1.5 system-ui,sans-serif;margin:0;background:#f7f7f5;color:#0b0b10}main{max-width:720px;margin:5vh auto;padding:24px;text-align:center}img{display:block;width:min(100%,432px);height:auto;margin:24px auto;border-radius:18px}a{display:inline-block;padding:12px 20px;border-radius:99px;background:#0b0b10;color:white;text-decoration:none}</style></head><body><main><h1>${title}</h1><img src="/c/${share.id}/image.png" alt="A LinkedIn Wrapped card"><a href="${appOrigin}">Get your own Wrapped</a></main></body></html>`);
}

export async function readShareImage({ request, env, params }) {
  const share = await findActiveShare(params.id, env);
  if (!share) return error("NOT_FOUND", "This share link has expired or was deleted.", 404);
  const object = await env.SHARES.get(`shares/${share.id}.png`);
  if (!object) return error("NOT_FOUND", "This share link has expired or was deleted.", 404);

  const headers = new Headers({
    "content-type": "image/png",
    "cache-control": "public, max-age=300, must-revalidate",
    "x-content-type-options": "nosniff",
  });
  object.writeHttpMetadata(headers);
  headers.set("content-type", "image/png");
  headers.set("cache-control", "public, max-age=300, must-revalidate");
  headers.set("etag", object.httpEtag);
  return new Response(object.body, { headers });
}

export async function deleteShare({ request, env, params }) {
  const token = request.headers.get("X-Delete-Token") ?? "";
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) {
    return error("FORBIDDEN", "The delete token is invalid.", 403);
  }
  const row = await env.DB.prepare(`
    SELECT delete_token_hash, expires_at FROM shares WHERE id = ?
  `).bind(params.id).first();
  if (!row) return error("NOT_FOUND", "The share link was not found.", 404);
  if (row.expires_at <= Date.now()) {
    await deleteShareData(params.id, env);
    return error("NOT_FOUND", "The share link has expired.", 404);
  }

  const candidateHash = await hashToken(token);
  if (!sameSecret(row.delete_token_hash, candidateHash)) {
    return error("FORBIDDEN", "The delete token is invalid.", 403);
  }
  await deleteShareData(params.id, env);
  return new Response(null, { status: 204 });
}

export async function pruneExpiredShares(env, now = Date.now()) {
  let removed = 0;
  while (true) {
    const { results = [] } = await env.DB.prepare(`
      SELECT id FROM shares WHERE expires_at <= ? ORDER BY expires_at LIMIT 100
    `).bind(now).all();
    if (!results.length) break;
    await Promise.all(results.map(({ id }) => env.SHARES.delete(`shares/${id}.png`)));
    await env.DB.batch(results.map(({ id }) => env.DB.prepare(
      "DELETE FROM shares WHERE id = ? AND expires_at <= ?",
    ).bind(id, now)));
    removed += results.length;
    if (results.length < 100) break;
  }
  return removed;
}
