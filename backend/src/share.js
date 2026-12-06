// Share links (#35). The browser uploads ONE finished collage image (never the analytics file);
// LinkedIn reads og:image from /c/:id and shows that image as the post's preview.
// ponytail: no D1 — the delete-token hash and expiry live on the R2 object itself; add D1 when a share needs a query.
import { json, error } from "./http.js";

const MAX_BYTES = 1024 * 1024; // 1 MB, as in the API table
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (PRIVACY.md)
const ID = /^[0-9a-f]{16}$/;
const key = (id) => `shares/${id}.jpg`;

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sha256 = async (text) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");

const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

// Missing, or older than 30 days (then it's deleted on the spot; an R2 lifecycle rule is the backstop).
async function liveObject(env, id, read) {
  if (!ID.test(id)) return null;
  const obj = await (read ? env.CARDS.get(key(id)) : env.CARDS.head(key(id)));
  if (!obj) return null;
  if (Date.now() - obj.uploaded.getTime() > TTL_MS) {
    await env.CARDS.delete(key(id));
    return null;
  }
  return obj;
}

export async function createShare({ request, env }) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return error("BAD_REQUEST", "Send the image as form-data.");
  }
  const image = form.get("image");
  if (!(image instanceof File) || image.size === 0) return error("BAD_REQUEST", "No image was sent.");
  if (image.size > MAX_BYTES) return error("TOO_LARGE", "The image must be 1 MB or smaller.", 413);
  const bytes = new Uint8Array(await image.arrayBuffer());
  if (!isJpeg(bytes)) return error("BAD_REQUEST", "The image must be a JPEG.");

  const year = /^\d{4}$/.test(form.get("year") ?? "") ? form.get("year") : "";
  // Only "The <Name> <emoji>" as the app sends it: this text ends up on a page under our domain.
  const raw = String(form.get("personality") ?? "");
  const personality = /^The [A-Za-z ]{1,30}( [^\sA-Za-z0-9<>&"']{1,8})?$/u.test(raw) ? raw : "";
  const id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const deleteToken = crypto.randomUUID();
  await env.CARDS.put(key(id), bytes, {
    httpMetadata: { contentType: "image/jpeg" },
    customMetadata: { year, personality, deleteHash: await sha256(deleteToken) },
  });
  return json({ id, url: `${env.SITE}/c/${id}`, deleteToken }, 201);
}

export async function deleteShare({ request, env, params }) {
  const obj = await liveObject(env, params.id, false);
  if (!obj) return error("NOT_FOUND", "This share link doesn't exist or has expired.", 404);
  const token = request.headers.get("X-Delete-Token") ?? "";
  if ((await sha256(token)) !== obj.customMetadata.deleteHash) return error("FORBIDDEN", "Wrong delete token.", 403);
  await env.CARDS.delete(key(params.id));
  return new Response(null, { status: 204 });
}

export async function shareImage({ env, params }) {
  const obj = await liveObject(env, params.id, true);
  if (!obj) return error("NOT_FOUND", "This share link doesn't exist or has expired.", 404);
  return new Response(obj.body, {
    // Short cache, no shared-cache copy: "Delete my link" should take effect within minutes.
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=300, s-maxage=0", "x-content-type-options": "nosniff" },
  });
}

export async function sharePage({ env, params }) {
  const obj = await liveObject(env, params.id, false);
  const site = env.SITE;
  if (!obj) {
    return new Response(null, { status: 302, headers: { location: site } }); // expired: send them to make their own
  }
  const { year, personality } = obj.customMetadata;
  const title = `My LinkedIn Wrapped${year ? ` ${year}` : ""}`;
  const desc = personality
    ? `Turns out I'm ${personality}. Make your own LinkedIn Wrapped in one minute.`
    : "My LinkedIn year as story cards. Make your own in one minute.";
  const page = `${site}/c/${params.id}`;
  const img = `${page}/image.jpg`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:url" content="${escapeHtml(page)}">
<meta property="og:image" content="${escapeHtml(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="627">
<meta name="twitter:card" content="summary_large_image">
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;gap:24px;padding:24px;box-sizing:border-box;
    background:#0b1020;color:#fff;font:16px/1.4 system-ui,sans-serif;text-align:center}
  img{max-width:min(100%,960px);border-radius:16px}
  a{display:inline-block;background:#0a66c2;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<main>
  <img src="${escapeHtml(img)}" alt="${escapeHtml(title)} cards" width="1200" height="627">
  <p><a href="${escapeHtml(site)}">Make your own LinkedIn Wrapped →</a></p>
</main>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=0",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    },
  });
}
