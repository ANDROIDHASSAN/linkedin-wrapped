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

// A link preview shows one 1.91:1 image, so every card goes side by side on one 1200×627 picture.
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

// Share link (#36): uploads the collage (never the analytics file), gets back /c/:id.
// Called on the Worker's own host (not through Vercel) so its rate limit sees each visitor's IP,
// not Vercel's. Returns { id, url, deleteToken } or null.
const API = "https://linkedin-wrapped-api.CHANGE-ME.workers.dev";
export async function createShareLink(blobs, { personality, year }) {
  try {
    const form = new FormData();
    form.append("image", await collage(blobs), "wrapped.jpg");
    form.append("personality", personality ?? "");
    form.append("year", String(year ?? ""));
    const res = await fetch(`${API}/api/share`, { method: "POST", body: form });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // offline, local dev without the Worker, rate limited: fall back to downloads
  }
}

export const deleteShareLink = (id, deleteToken) =>
  fetch(`${API}/api/share/${encodeURIComponent(id)}`, { method: "DELETE", headers: { "X-Delete-Token": deleteToken } }).then((r) => r.ok);

// All cards in one post. LinkedIn's web links can't carry images, but they unfurl a link's og:image, so:
// phone → share sheet with every card attached (pick LinkedIn, the app opens the post with them in);
// laptop → the caption carries the person's own /c/:id link, LinkedIn's post box opens with it, and
// the preview shows all their cards. No link (Worker down) → download every card like before.
// makePngs: async () => Blob[]; makeLink: async (blobs) => url | null.
// Returns { result, composer }: result is "shared", "cancelled", "retry" (share sheet needs a fresh tap),
// "linked", "downloaded", or "blocked" (the browser stopped the LinkedIn tab: show composer as a link).
export async function shareCard(makePngs, caption, makeLink = async () => null) {
  // Copy now, while the click still counts: after the images are made the browser may refuse.
  // (The LinkedIn tab can't be opened early either: html-to-image waits on requestAnimationFrame,
  // which stops in a background tab, so the images would never finish.)
  navigator.clipboard?.writeText(caption).catch(() => {});
  const blobs = [].concat(await makePngs());
  const url = await makeLink(blobs);
  const text = url ? caption.replace(SITE, url) : caption;
  const composer = COMPOSER_URL + encodeURIComponent(text);
  const files = blobs.map((b, k) => new File([b], `my-linkedin-wrapped-${k + 1}.png`, { type: "image/png" }));
  const phone = matchMedia("(pointer: coarse)").matches; // desktop share sheets (macOS) have no LinkedIn
  if (phone && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text }); // some apps drop the text: the caption is on the clipboard too
      return { result: "shared", composer };
    } catch (err) {
      if (err.name === "AbortError") return { result: "cancelled", composer }; // closed the sheet: not an error
      if (err.name === "NotAllowedError") return { result: "retry", composer }; // images outlived the tap
      throw err;
    }
  }
  if (!url) files.forEach((f, k) => download(blobs[k], f.name));
  const tab = window.open(composer, "_blank");
  if (!tab) return { result: "blocked", composer }; // the click expired while the images were made
  tab.opener = null;
  return { result: url ? "linked" : "downloaded", composer };
}
