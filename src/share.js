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

// Returns "shared", "cancelled" or "downloaded" so the page can show the right tip.
export async function shareCard(pngBlob, caption) {
  const file = new File([pngBlob], "my-linkedin-wrapped.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption });
      return "shared";
    } catch (err) {
      if (err.name === "AbortError") return "cancelled"; // user closed the share sheet: not an error
      throw err;
    }
  }
  // Desktop: download the image, copy the caption, open LinkedIn's post box with the caption in it.
  download(pngBlob, file.name);
  await navigator.clipboard?.writeText(caption).catch(() => {});
  window.open(COMPOSER_URL + encodeURIComponent(caption), "_blank", "noopener");
  return "downloaded";
}
