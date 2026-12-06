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
// Returns "shared", "cancelled", "retry" (share sheet needs a fresh tap) or "downloaded".
export async function shareCard(pngBlobs, caption) {
  const blobs = [].concat(pngBlobs);
  const files = blobs.map((b, k) => new File([b], `my-linkedin-wrapped-${k + 1}.png`, { type: "image/png" }));
  const phone = matchMedia("(pointer: coarse)").matches; // desktop share sheets (macOS) have no LinkedIn
  if (phone && navigator.canShare?.({ files })) {
    navigator.clipboard?.writeText(caption).catch(() => {}); // some apps drop the text when files come along
    try {
      await navigator.share({ files, text: caption });
      return "shared";
    } catch (err) {
      if (err.name === "AbortError") return "cancelled"; // user closed the share sheet: not an error
      if (err.name === "NotAllowedError") return "retry"; // rendering took longer than the tap stays valid
      throw err;
    }
  }
  files.forEach((f, k) => download(blobs[k], f.name));
  await navigator.clipboard?.writeText(caption).catch(() => {});
  window.open(COMPOSER_URL + encodeURIComponent(caption), "_blank", "noopener");
  return "downloaded";
}
