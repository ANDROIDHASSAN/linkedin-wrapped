// The glue: calls every other file in order and shows errors.
// Flow (docs/ARCHITECTURE.md → section 3):
//   file → parseExport → computeStats → getPersonality + getBadges → buildCards → startPlayer

import { parseExport, ExportError } from "./parse.js";
import { computeStats, percentileBuckets } from "./stats.js";
import { getPersonality, getBadges } from "./persona.js";
import { getCaption } from "./caption.js";
import { buildCards, startPlayer } from "./cards.js";
import { cardToPng, shareCard, COMPOSER_URL } from "./share.js";
import { initAuth, isSignedIn, openSignIn } from "./auth.js";
import { apiEnabled, apiRequest } from "./api.js";

const uploadScreen = document.getElementById("upload");
const storyScreen = document.getElementById("story");
const errorBox = document.getElementById("upload-error");
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
let currentPlayer = null;

document.documentElement.classList.add("js");

if (apiEnabled) {
  apiRequest("/api/stats").then(async (response) => {
    if (!response?.ok) return;
    const { total } = await response.json();
    const counter = document.getElementById("wrapped-counter");
    counter.textContent = `Wrapped stories made: ${Number(total).toLocaleString()}`;
    counter.hidden = false;
  }).catch(() => {});
}

// Who the cards are about. The name comes from LinkedIn's file name
// (AggregateAnalytics_<Name>_<start>_<end>.xlsx); the photo is optional and never leaves the device.
const who = { name: null, photo: null };
const google = { name: null, photo: null }; // from Google sign-in; the file name and a chosen photo win
export function nameFromFile(fileName) {
  const m = /^AggregateAnalytics_(.+?)_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}/.exec(fileName);
  return m ? m[1].trim().slice(0, 40) || null : null;
}

// Square-crops and shrinks the photo to 320px JPEG on the device (also drops EXIF/location data).
async function photoToDataUrl(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = Object.assign(document.createElement("canvas"), { width: 320, height: 320 });
  canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 320, 320);
  return canvas.toDataURL("image/jpeg", 0.88);
}

const MESSAGES = {
  WRONG_TYPE: "Please upload the .xlsx file from LinkedIn Analytics.",
  NOT_LINKEDIN: "This doesn't look like a LinkedIn Analytics export. Export it from LinkedIn → Analytics → Export.",
  EMPTY: "Your LinkedIn year starts now ✨ This export has no activity yet.",
};

export async function handleFile(file) {
  errorBox.hidden = true;
  try {
    const stats = computeStats(await parseExport(file), new Date().getFullYear());
    const personality = getPersonality(stats);
    who.name = nameFromFile(file.name);
    const cards = buildCards(stats, personality, getBadges(stats), {
      name: who.name ?? google.name,
      photo: who.photo ?? (await google.photo), // google.photo: Promise<dataURL | null> | null
    });
    currentPlayer = startPlayer(storyScreen, cards, closeStory);
    const captionControls = addShareButton(cards, getCaption(stats, personality));
    if (apiEnabled) {
      addShareLinkButton(stats, personality);
      addPercentileOptIn(stats, cards);
      addAiCaptionButton(stats, personality, captionControls);
      recordWrappedEvent(stats.year, personality);
    }
    uploadScreen.hidden = true; // only after the player is ready, so an error stays visible
    storyScreen.hidden = false;
    storyScreen.focus();
  } catch (err) {
    closeStory();
    showError(err);
  }
}

function recordWrappedEvent(year, personality) {
  const key = `lw-wrapped-event:${year}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "1");
  apiRequest("/api/events/wrapped", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ personality, year }),
  }).catch(() => {});
}

function addShareLinkButton(stats, personality) {
  const button = Object.assign(document.createElement("button"), {
    type: "button", className: "btn btn-line story-share", textContent: "Create a share link for this card",
  });
  const status = Object.assign(document.createElement("p"), { className: "story-tip", hidden: true });
  status.setAttribute("role", "status");
  button.addEventListener("click", async () => {
    if (!window.confirm("Create a public link to the card currently on screen? The card image, personality, and year will be uploaded and kept for up to 30 days.")) return;
    button.disabled = true;
    status.hidden = true;
    try {
      const image = await cardToPng(currentPlayer.current());
      const form = new FormData();
      form.append("image", image, "wrapped-card.png");
      form.append("personality", personality.id);
      form.append("year", String(stats.year));
      const response = await apiRequest("/api/share", { method: "POST", body: form });
      if (!response?.ok) throw new Error("Share creation failed");
      const share = await response.json();
      localStorage.setItem(`lw-share:${share.id}`, share.deleteToken);
      status.textContent = `Link ready: ${share.url} `;
      const copy = Object.assign(document.createElement("button"), { type: "button", textContent: "Copy link" });
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(share.url); copy.textContent = "Copied"; }
        catch { copy.textContent = "Copy unavailable"; }
      });
      const remove = Object.assign(document.createElement("button"), { type: "button", textContent: "Delete link" });
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          const deleted = await apiRequest(`/api/share/${encodeURIComponent(share.id)}`, { method: "DELETE", headers: { "X-Delete-Token": share.deleteToken } });
          if (deleted?.ok) { localStorage.removeItem(`lw-share:${share.id}`); status.textContent = "Share link deleted."; }
          else remove.disabled = false;
        } catch { remove.disabled = false; }
      });
      const linkedin = Object.assign(document.createElement("a"), { href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(share.url)}`, target: "_blank", rel: "noopener", textContent: "Share on LinkedIn" });
      const open = Object.assign(document.createElement("a"), { href: share.url, target: "_blank", rel: "noopener", textContent: "Open link" });
      status.append(copy, remove, linkedin, open);
      status.hidden = false;
    } catch {
      status.textContent = "Could not create the share link. Please try again later.";
      status.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  storyScreen.append(button, status);
}

function addPercentileOptIn(stats, cards) {
  const label = document.createElement("label");
  label.className = "story-tip";
  const checkbox = Object.assign(document.createElement("input"), { type: "checkbox" });
  label.append(checkbox, " Help compare my year (optional). Only broad metric ranges are sent; contributions are aggregated and cannot be removed individually.");
  const status = Object.assign(document.createElement("p"), { className: "story-tip", hidden: true });
  status.setAttribute("role", "status");
  checkbox.addEventListener("change", async () => {
    if (!checkbox.checked) return;
    checkbox.disabled = true;
    const key = `lw-percentiles:${stats.year}`;
    try {
      if (!localStorage.getItem(key)) {
        const buckets = percentileBuckets(stats);
        const response = await apiRequest(`/api/percentiles?year=${stats.year}`, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ buckets }),
        });
        if (!response?.ok) throw new Error("Opt-in failed");
        localStorage.setItem(key, JSON.stringify(buckets));
      }
      const response = await apiRequest(`/api/percentiles?year=${stats.year}`);
      if (!response?.ok) throw new Error("Percentiles unavailable");
      const result = await response.json();
      if (!result.ready) {
        status.textContent = "Comparisons appear once at least 1,000 people opt in.";
        status.hidden = false;
        return;
      }
      let submittedBuckets = null;
      try { submittedBuckets = JSON.parse(localStorage.getItem(key)); } catch { /* older flag has no saved categories */ }
      const shown = showPercentileRanges(cards, result, submittedBuckets);
      status.textContent = shown ? "Comparison ranges are shown on your badge cards." : "No badge range has enough opted-in comparisons yet.";
      status.hidden = false;
    } catch {
      status.textContent = "Could not load comparisons. You can try again later.";
      status.hidden = false;
      checkbox.disabled = false;
    }
  });
  storyScreen.append(label, status);
}

function showPercentileRanges(cards, result, submittedBuckets) {
  const specs = { impressions: "impressions", followers: "followers", engagementRate: "engagement-rate" };
  let shown = 0;
  for (const [id, badgeId] of Object.entries(specs)) {
    const bucketNames = id === "impressions" ? ["under-5k", "5k-50k", "50k-500k", "500k-plus"]
      : id === "followers" ? ["under-100", "100-1k", "1k-10k", "10k-plus"] : ["under-2pct", "2-4pct", "4-8pct", "8pct-plus"];
    const bucket = submittedBuckets?.[id];
    const index = bucketNames.indexOf(bucket);
    if (index < 0) continue;
    const data = result.metrics[id];
    if (!data || data.total < 1000 || !data.buckets[bucket]) continue;
    const below = bucketNames.slice(index + 1).reduce((sum, name) => sum + (data.buckets[name] ?? 0), 0);
    const through = below + data.buckets[bucket];
    const low = Math.floor((below / data.total * 100) / 5) * 5;
    const high = Math.min(100, Math.ceil((through / data.total * 100) / 5) * 5);
    const card = cards.find((item) => item.dataset.badgeId === badgeId);
    if (!card) continue;
    const note = document.createElement("p");
    note.className = "s percentile-range";
    note.textContent = `Estimated top ${low}–${high}% of opted-in members`;
    card.querySelector(".card-body")?.append(note);
    shown++;
  }
  return shown;
}

function addAiCaptionButton(stats, personality, captionControls) {
  const button = Object.assign(document.createElement("button"), {
    type: "button", className: "btn btn-line story-share", textContent: "✨ Write my caption with AI",
  });
  const status = Object.assign(document.createElement("p"), { className: "story-tip", hidden: true });
  status.setAttribute("role", "status");
  const payloadStats = {
    year: stats.year,
    impressions: stats.impressions,
    engagements: stats.engagements,
    engagementRate: stats.engagementRate,
    activeDays: stats.activeDays,
  };
  if (stats.followers?.gained != null) payloadStats.followers = { gained: stats.followers.gained };

  button.addEventListener("click", async () => {
    button.disabled = true;
    status.hidden = true;
    try {
      const response = await apiRequest("/api/caption", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stats: payloadStats, personality: personality.id }),
      });
      if (!response?.ok) throw new Error("AI caption unavailable");
      const result = await response.json();
      if (typeof result.caption !== "string" || result.caption.length > 300) throw new Error("Invalid caption");
      captionControls.setCaption(result.caption);
      status.textContent = `AI caption ready: ${result.caption}`;
    } catch {
      captionControls.setCaption(captionControls.fallback);
      status.textContent = "AI caption unavailable. Your template caption is ready to share.";
    } finally {
      status.hidden = false;
      button.disabled = false;
    }
  });
  storyScreen.append(button, status);
}

// Share (#10, #11): every card becomes a PNG, and all of them go into one LinkedIn post.
const SHARE_LABEL = "Share all cards on LinkedIn";
function addShareButton(cards, caption) {
  let activeCaption = caption;
  const button = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-blue story-share", textContent: SHARE_LABEL });
  const tip = Object.assign(document.createElement("p"), { className: "story-tip", hidden: true });
  tip.setAttribute("role", "status");
  let pngs = null; // made once; a second tap shares straight away
  const makePngs = async () => {
    if (pngs) return pngs;
    const out = [];
    for (const [k, card] of cards.entries()) {
      button.textContent = `Making image ${k + 1} of ${cards.length}…`;
      out.push(await cardToPng(card));
    }
    return (pngs = out);
  };
  button.addEventListener("click", async () => {
    button.disabled = true;
    tip.hidden = true;
    try {
      const result = await shareCard(makePngs, activeCaption);
      const done = `${cards.length} images downloaded and caption copied ✅`;
      tip.replaceChildren({
        downloaded: `${done} In LinkedIn, drag the images into the post and hit Post.`,
        blocked: `${done} `,
        shared: "Shared ✅",
        retry: "Your images are ready ✅ Tap the button once more to open LinkedIn.",
      }[result] ?? "");
      if (result === "blocked") {
        tip.append(Object.assign(document.createElement("a"), {
          href: COMPOSER_URL + encodeURIComponent(activeCaption), target: "_blank", rel: "noopener",
          textContent: "Open LinkedIn and drag them into the post →",
        }));
      }
      tip.hidden = !tip.textContent;
    } catch (err) {
      pngs = null;
      tip.textContent = "Couldn't make the images. Please try again, or open an issue on GitHub.";
      tip.hidden = false;
      console.error(err);
    } finally {
      button.disabled = false;
      button.textContent = SHARE_LABEL;
    }
  });
  storyScreen.append(button, tip);
  return { fallback: caption, setCaption: (value) => { activeCaption = value; } };
}

function closeStory() {
  currentPlayer = null;
  storyScreen.hidden = true;
  storyScreen.replaceChildren();
  uploadScreen.hidden = false;
  fileInput.value = ""; // choosing the same file again still fires "change"
}

function showError(err) {
  // Never put file contents in the message (privacy).
  errorBox.textContent = err instanceof ExportError
    ? MESSAGES[err.code]
    : "Something broke. Please open an issue on GitHub.";
  errorBox.hidden = false;
  console.error(err);
}

// Upload screen (issue #3): the button and drag & drop both end in handleFile().
document.getElementById("choose-file").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => fileInput.files[0] && handleFile(fileInput.files[0]));
for (const type of ["dragenter", "dragover"]) {
  dropZone.addEventListener(type, (e) => { e.preventDefault(); dropZone.classList.add("over"); });
}
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("over"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("over");
  if (!isSignedIn()) return openSignIn(); // Google sign-in comes first
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});

// Optional photo for the cards.
const photoInput = document.getElementById("photo-input");
const photoButton = document.getElementById("add-photo");
photoButton.addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;
  try {
    who.photo = await photoToDataUrl(file);
    const img = Object.assign(document.createElement("img"), { src: who.photo, alt: "" });
    photoButton.replaceChildren(img, "Photo added");
  } catch (err) {
    errorBox.textContent = "Couldn't read that photo. Try a JPG or PNG.";
    errorBox.hidden = false;
    console.error(err);
  }
});

// Export guide (#17): the recording drives which step is lit; clicking a step jumps the video there.
const guide = document.querySelector(".guide");
if (guide) {
  const video = guide.querySelector(".mock-video");
  const starts = [0, 1.5, 8, 9.5, 13.5]; // seconds where steps 1..5 begin in assets/export-guide.mp4
  const stepAt = (t) => starts.filter((s) => t >= s).length; // starts is sorted; works on old Safari (no findLastIndex)
  const sync = () => { guide.dataset.s = stepAt(video.currentTime); };
  video.addEventListener("timeupdate", sync);
  sync();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.play().catch(() => {}); // blocked autoplay just leaves the poster
  guide.querySelectorAll("[data-step]").forEach((li) => {
    li.tabIndex = 0; // keyboard users can pick a step too (Enter / Space)
    li.setAttribute("role", "button");
    const pick = () => {
      video.currentTime = starts[li.dataset.step - 1];
      sync();
    };
    li.addEventListener("click", pick);
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); }
    });
  });
}

// Google sign-in (unlocks the upload box) also fills the name and photo on the cards.
let googlePhotoUrl = null;
initAuth({
  buttons: document.querySelectorAll("[data-sign-in]"),
  slot: document.getElementById("user-slot"),
  onUser: (user) => {
    google.name = user?.name || null;
    const url = user?.photoUrl ?? null;
    if (url === googlePhotoUrl) return; // Clerk calls this on every change; fetch each photo once
    googlePhotoUrl = url;
    // A promise, so an upload right after sign-in waits for it (handleFile awaits it).
    // Same 320px on-device copy as an uploaded photo, so the PNG export can draw it.
    google.photo = url
      ? fetch(url).then((r) => r.blob()).then(photoToDataUrl).catch((err) => { console.error(err); return null; }) // no photo → initials
      : null;
  },
});

// Sections fade in as they scroll into view.
const io = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); }
}, { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll("[data-reveal]").forEach((node) => io.observe(node));
