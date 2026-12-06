// GET /u/:handle          → the person's Wrapped page: name, personality, every card, "Make your own".
//                           Open Graph tags point at og.jpg, so a LinkedIn post with this link shows the cards.
// GET /u/:handle/og.jpg   → the 1200×627 preview.  GET /u/:handle/<k>.jpg → card k.
// All rewrites in vercel.json onto this function. :handle is "<name>-<code>"; only the code counts.
import { get } from "@vercel/blob";
import { error } from "./_share.js";
import { codeOf, profilePaths, readProfile, slug } from "./_profile.js";

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Image URLs carry ?v=<version>, so they can be cached long; the page itself stays short.
const PAGE_CACHE = "public, max-age=60, s-maxage=0";
const IMG_CACHE = "public, max-age=86400, s-maxage=0";

export async function GET(request) {
  const url = new URL(request.url);
  const code = codeOf(url.searchParams.get("h"));
  // "og.jpg" or "<card number>.jpg"
  const img = url.searchParams.has("img") ? /^(og|\d{1,2})\.jpg$/.exec(url.searchParams.get("img"))?.[1] ?? "bad" : null;
  // ponytail: each picture streams through this function; serve public blob URLs if traffic grows.
  if (img) {
    const meta = img === "bad" ? null : await readProfile(code); // deleted page → its pictures stop too
    const path = !meta ? null : img === "og" ? profilePaths(code).og
      : +img < meta.cards ? profilePaths(code).card(+img) : null;
    const res = path ? await get(path, { access: "private" }).catch(() => null) : null;
    if (res?.statusCode !== 200) return error("NOT_FOUND", "This picture doesn't exist.", 404);
    return new Response(res.stream, {
      headers: { "content-type": "image/jpeg", "cache-control": IMG_CACHE, "x-content-type-options": "nosniff" },
    });
  }

  const meta = await readProfile(code);
  const site = url.origin;
  if (!meta) return Response.redirect(site, 302); // deleted or never made: send them to make their own
  const page = `${site}/u/${slug(meta.name)}${code}`;
  const title = `${meta.name ? `${meta.name}'s` : "My"} LinkedIn Wrapped${meta.year ? ` ${meta.year}` : ""}`;
  const desc = meta.personality
    ? `${meta.name || "They"} turned out to be ${meta.personality}. Make your own LinkedIn Wrapped in one minute.`
    : "A LinkedIn year as story cards. Make your own in one minute.";
  const pic = (k) => `${page}/${k}.jpg?v=${encodeURIComponent(meta.v ?? "")}`;
  const cards = Array.from({ length: meta.cards }, (_, k) =>
    `<img src="${escapeHtml(pic(k))}" alt="Card ${k + 1} of ${meta.cards}" width="540" height="675" loading="${k < 3 ? "eager" : "lazy"}">`).join("\n    ");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="canonical" href="${escapeHtml(page)}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:url" content="${escapeHtml(page)}">
<meta property="og:image" content="${escapeHtml(pic("og"))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="627">
<meta name="twitter:card" content="summary_large_image">
<style>
  body{margin:0;background:#0b1020;color:#fff;font:16px/1.45 system-ui,sans-serif;padding:32px 16px 48px}
  header,main,footer{max-width:1100px;margin:0 auto}
  header{text-align:center;margin-bottom:28px}
  h1{font-size:clamp(28px,5vw,44px);margin:0 0 6px;letter-spacing:-.02em}
  header p{margin:0;color:rgba(255,255,255,.75);font-size:18px}
  main{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
  main img{width:100%;height:auto;border-radius:14px;background:#151c38}
  footer{text-align:center;margin-top:32px}
  a{display:inline-block;background:#0a66c2;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<header>
  <h1>${escapeHtml(`${meta.name ? `${meta.name}'s` : "My"} ${meta.year || "year"} on LinkedIn`)}</h1>
  ${meta.personality ? `<p>${escapeHtml(meta.personality)}</p>` : ""}
</header>
<main>
    ${cards}
</main>
<footer><a href="/">Make your own LinkedIn Wrapped →</a></footer>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": PAGE_CACHE,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    },
  });
}
