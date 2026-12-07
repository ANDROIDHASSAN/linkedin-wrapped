// Card → PNG (issue #10) and the share flow (issue #11). Logic: docs/ARCHITECTURE.md → section 7.

import { SITE } from "./caption.js";

// LinkedIn's post box with the text filled in. Checked Dec 2026: opens the composer, posts nothing by itself.
export const COMPOSER_URL = "https://www.linkedin.com/feed/?shareActive=true&text=";

export async function cardToPng(cardElement) {
  await document.fonts.ready; // otherwise the PNG can use a fallback font
  // Capture the final numbers, never a frame of the count-up (#7).
  for (const node of cardElement.querySelectorAll("[data-final]")) node.textContent = node.dataset.final;
  const { width, height } = cardElement.getBoundingClientRect();
  cardElement.classList.add("exporting"); // every child jumps to its finished state (bars fully grown, emojis in)
  try {
    return await globalThis.htmlToImage.toBlob(cardElement, {
      width, height,
      canvasWidth: 1080, canvasHeight: 1350, // LinkedIn portrait (4:5)
      pixelRatio: 1,
      filter: (node) => !node.classList?.contains("post-open"), // a link can't be clicked in an image
      style: { visibility: "visible", borderRadius: "0", animation: "none", transform: "none", opacity: "1" },
    });
  } finally {
    cardElement.classList.remove("exporting");
  }
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A link preview shows one 1.91:1 image, so the cards it gets go side by side on one 1200×627 picture.
const W = 1200, H = 627, GAP = 8;
export async function collage(blobs) {
  const rows = blobs.length > 6 ? 2 : 1, cols = Math.ceil(blobs.length / rows);
  const h = Math.min((H - GAP * (rows + 1)) / rows, ((W - GAP * (cols + 1)) / cols) * 1.25); // cards are 4:5
  const w = h * 0.8;
  const x0 = (W - cols * w - (cols - 1) * GAP) / 2, y0 = (H - rows * h - (rows - 1) * GAP) / 2;
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, W, H);
  const imgs = await Promise.all(blobs.map((b) => createImageBitmap(b)));
  imgs.forEach((img, k) => ctx.drawImage(img, x0 + (k % cols) * (w + GAP), y0 + Math.floor(k / cols) * (h + GAP), w, h));
  return new Promise((ok) => canvas.toBlob(ok, "image/jpeg", 0.85)); // JPEG keeps it well under the 1 MB limit
}

// LinkedIn shows a link's preview as a small thumbnail in normal posts (since 2024); only a picture
// put in the post itself shows full width. So on a laptop the best cards go on one 4:5 poster
// (1080×1350, 2×2, the biggest shape the feed shows), downloaded to add with the post box's photo button.
// (Not the clipboard: LinkedIn's post box doesn't reliably take a pasted image.)
export async function poster(blobs) {
  const W = 1080, H = 1350, G = 24, w = (W - 3 * G) / 2, h = w * 1.25;
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, W, H);
  const y0 = (H - 2 * h - G) / 2;
  const imgs = await Promise.all(blobs.slice(0, 4).map((b) => createImageBitmap(b)));
  imgs.forEach((img, k) => {
    const x = G + (k % 2) * (w + G), y = y0 + Math.floor(k / 2) * (h + G);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 22);
    ctx.clip();
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
  });
  return new Promise((ok) => canvas.toBlob(ok, "image/png"));
}

// Share link (#36): uploads the collage (never the analytics file), gets back /c/:id.
// Same-origin Vercel function: api/share.js. Returns { id, url, deleteToken } or null.
export async function createShareLink(blobs, { personality, year }, cover = blobs) {
  try {
    const form = new FormData();
    form.append("image", await collage(cover), "wrapped.jpg");
    form.append("personality", personality ?? "");
    form.append("year", String(year ?? ""));
    const res = await fetch("/api/share", { method: "POST", body: form });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // offline, local dev without the functions, rate limited: fall back to downloads
  }
}

export const deleteShareLink = (id, deleteToken) =>
  fetch(`/api/share?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: { "X-Delete-Token": deleteToken } }).then((r) => r.ok);

// Card PNG (1080×1350) → 540×675 JPEG for the profile page: about 60–120 KB, under the API's 200 KB cap.
async function cardJpeg(png) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 540, height: 675 });
  canvas.getContext("2d").drawImage(await createImageBitmap(png), 0, 0, 540, 675);
  return new Promise((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
}

// Signed-in share (#profile): the person's own page /u/<name>-<code>, same link every time, kept until
// they delete it. api/profile.js. Returns { url } or null (no token, offline, rate limited).
export async function createProfile(blobs, { name, personality, year }, token, cover = blobs) {
  if (!token) return null;
  try {
    const form = new FormData();
    form.append("og", await collage(cover), "og.jpg");
    for (const [k, jpg] of (await Promise.all(blobs.map(cardJpeg))).entries()) form.append("card", jpg, `${k}.jpg`);
    form.append("name", name ?? "");
    form.append("personality", personality ?? "");
    form.append("year", String(year ?? ""));
    const res = await fetch("/api/profile", { method: "POST", body: form, headers: { Authorization: `Bearer ${token}` } });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

// The page link before anything is uploaded (GET /api/profile stores nothing), so the caption has it on the first tap.
export async function profileUrl(name, token) {
  if (!token) return null;
  try {
    const res = await fetch(`/api/profile?name=${encodeURIComponent(name ?? "")}`, { headers: { Authorization: `Bearer ${token}` } });
    return res.ok ? (await res.json()).url : null;
  } catch {
    return null;
  }
}

// { url, exists } for the signed-in person's own page (the nav's "My Wrapped"), or null.
export async function myPage(token) {
  if (!token) return null;
  const res = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  return res?.ok ? res.json() : null;
}

export const deleteProfile = (token) =>
  fetch("/api/profile", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).then((r) => r.ok);

// All cards in one post. LinkedIn's web links can't carry images, but they unfurl a link's og:image, so:
// phone → share sheet with the caption and the 4-card poster (pick LinkedIn, the app's post box opens with both);
// laptop → the caption carries the person's own /c/:id link, LinkedIn's post box opens with it, and
// the preview shows all their cards. No link (Worker down) → download every card like before.
// makePngs: async () => Blob[]; makeLink: async (blobs) => url | null; pickPoster: (blobs) => Blob[] (4 cards).
// Returns { result, composer, text }. result is "shared" / "cancelled" (phone share sheet), "opened" (phone, no sheet: LinkedIn web),
// "linked" (link in the caption + poster downloaded) or "downloaded" (no link: every card downloaded). On a laptop nothing opens here: making the images outlives the click, so
// Chrome would block the tab. The page shows the post first and opens LinkedIn from a fresh click.
export async function shareCard(makePngs, caption, makeLink = async () => null, pickPoster = (b) => b) {
  // Copy now, while the click still counts: after the images are made the browser may refuse.
  // (The LinkedIn tab can't be opened early either: html-to-image waits on requestAnimationFrame,
  // which stops in a background tab, so the images would never finish.)
  navigator.clipboard?.writeText(caption).catch(() => {});
  const phone = matchMedia("(pointer: coarse)").matches;
  const blobs = [].concat(await makePngs());
  if (phone) {
    // The LinkedIn app ignores the composer link's text (checked on Android, Dec 2026); the share sheet hands it
    // over. A link preview only ever shows as a small thumbnail in the feed, so the 4-card poster (4:5, the
    // biggest shape the feed shows) goes in the post itself: pick LinkedIn, the post box opens with both.
    // The cards upload (makeLink) carries on behind it; the caption already has the page link (profileUrl).
    makeLink(blobs);
    const composer = COMPOSER_URL + encodeURIComponent(caption), text = caption;
    const pic = [new File([await poster(pickPoster(blobs))], "my-linkedin-wrapped.png", { type: "image/png" })];
    try {
      await navigator.share(navigator.canShare?.({ files: pic }) ? { files: pic, text } : { text });
      return { result: "shared", composer, text };
    } catch (err) {
      if (err.name === "AbortError") return { result: "cancelled", composer, text }; // closed the sheet: not an error
    }
    location.href = composer; // no share sheet: LinkedIn on the web fills in the text
    return { result: "opened", composer, text };
  }
  const files = blobs.map((b, k) => new File([b], `my-linkedin-wrapped-${k + 1}.png`, { type: "image/png" }));
  const url = await makeLink(blobs);
  const text = url ? caption.replace(SITE, url) : caption;
  const composer = COMPOSER_URL + encodeURIComponent(text);
  if (url) download(await poster(pickPoster(blobs)), "my-linkedin-wrapped.png");
  else files.forEach((f, k) => download(blobs[k], f.name));
  return { result: url ? "linked" : "downloaded", composer, text };
}
