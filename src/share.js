// Card → PNG (issue #10) and the share flow (issue #11). Logic: docs/ARCHITECTURE.md → section 7.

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

// All cards in one post. LinkedIn's web links can't carry images, so:
// phone → share sheet with every card attached (pick LinkedIn, the app opens the post with them in);
// laptop → download every card, copy the caption, open LinkedIn's post box to drop them in.
// makePngs: async () => Blob[]. Returns "shared", "cancelled", "retry" (share sheet needs a fresh tap),
// "downloaded", or "blocked" (downloaded, but the browser stopped the LinkedIn tab: show a link).
export async function shareCard(makePngs, caption) {
  // Copy now, while the click still counts: after the images are made the browser may refuse.
  navigator.clipboard?.writeText(caption).catch(() => {});
  const blobs = [].concat(await makePngs());
  const files = blobs.map((b, k) => new File([b], `my-linkedin-wrapped-${k + 1}.png`, { type: "image/png" }));
  const phone = matchMedia("(pointer: coarse)").matches; // desktop share sheets (macOS) have no LinkedIn
  if (phone && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text: caption }); // some apps drop the text: it's on the clipboard too
      return "shared";
    } catch (err) {
      if (err.name === "AbortError") return "cancelled"; // user closed the share sheet: not an error
      if (err.name === "NotAllowedError") return "retry"; // images took longer than the tap stays valid
      throw err;
    }
  }
  files.forEach((f, k) => download(blobs[k], f.name));
  const tab = window.open(COMPOSER_URL + encodeURIComponent(caption), "_blank");
  if (!tab) return "blocked"; // Safari allows a popup only ~1s after the click
  tab.opener = null;
  return "downloaded";
}
