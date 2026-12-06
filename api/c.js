// GET /c/:id            → page with Open Graph tags; LinkedIn shows og:image as the post preview.
// GET /c/:id/image.jpg  → the collage. Both are rewrites in vercel.json onto this function.
import { get } from "@vercel/blob";
import { paths, error, readMeta } from "./_share.js";

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Short cache with no shared copy: "Delete my link" takes effect within minutes.
const CACHE = "public, max-age=300, s-maxage=0";

export async function GET(request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  if (url.searchParams.has("img")) {
    // The JSON is read uncached first: Blob's CDN can keep serving a deleted image for a while,
    // so "Delete my link" only holds if the image follows the JSON.
    const live = await readMeta(id);
    const res = live ? await get(paths(id).jpg, { access: "private" }).catch(() => null) : null;
    if (res?.statusCode !== 200) return error("NOT_FOUND", "This share link doesn't exist or has expired.", 404);
    return new Response(res.stream, {
      headers: { "content-type": "image/jpeg", "cache-control": CACHE, "x-content-type-options": "nosniff" },
    });
  }

  const meta = await readMeta(id);
  const site = url.origin;
  if (!meta) return Response.redirect(site, 302); // expired or unknown: send them to make their own
  const title = `My LinkedIn Wrapped${meta.year ? ` ${meta.year}` : ""}`;
  const desc = meta.personality
    ? `Turns out I'm ${meta.personality}. Make your own LinkedIn Wrapped in one minute.`
    : "My LinkedIn year as story cards. Make your own in one minute.";
  const page = `${site}/c/${id}`;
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
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;
    background:#0b1020;color:#fff;font:16px/1.4 system-ui,sans-serif;text-align:center}
  img{max-width:min(100%,960px);height:auto;border-radius:16px}
  a{display:inline-block;margin-top:24px;background:#0a66c2;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<main>
  <img src="${escapeHtml(img)}" alt="${escapeHtml(title)} cards" width="1200" height="627">
  <p><a href="/">Make your own LinkedIn Wrapped →</a></p>
</main>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": CACHE,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    },
  });
}
