// The glue: calls every other file in order and shows errors.
// Flow (docs/ARCHITECTURE.md → section 3):
//   file → parseExport → computeStats → getPersonality + getBadges → buildCards → startPlayer

import { parseExport, ExportError } from "./parse.js";
import { computeStats } from "./stats.js";
import { getPersonality, getBadges } from "./persona.js";
import { getCaption } from "./caption.js";
import { buildCards, startPlayer } from "./cards.js";
import { cardToPng, shareCard, createShareLink, deleteShareLink } from "./share.js";
import { initAuth, isSignedIn, openSignIn } from "./auth.js";

const uploadScreen = document.getElementById("upload");
const storyScreen = document.getElementById("story");
const errorBox = document.getElementById("upload-error");
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");

document.documentElement.classList.add("js");

// "Made by" contribution grid: 7 rows × 24 weeks, fixed pseudo-random shades and blink delays.
const commits = document.querySelector(".commits");
const rnd = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
if (commits) commits.innerHTML = Array.from({ length: 168 }, (_, i) =>
  `<i style="--l:${[.06, .06, .18, .35, .6, .9][Math.floor(rnd(i) * 6)]};--d:${(rnd(i + 999) * 7).toFixed(1)}s"></i>`).join("");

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
    startPlayer(storyScreen, cards, closeStory);
    addShareButton(cards, getCaption(stats, personality), { personality: personality && `${personality.name} ${personality.emoji}`, year: stats.year });
    uploadScreen.hidden = true; // only after the player is ready, so an error stays visible
    storyScreen.hidden = false;
    storyScreen.focus();
  } catch (err) {
    closeStory();
    showError(err);
  }
}

// Share (#10, #11, #36): every card becomes a PNG, all of them go into one LinkedIn post, and the
// caption carries the person's own link whose preview shows their cards.
const SHARE_LABEL = "Share all cards on LinkedIn";
function addShareButton(cards, caption, meta) {
  const button = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-blue story-share", textContent: SHARE_LABEL });
  // Said before the click, so pressing Share is the consent (PRIVACY.md → Share links).
  const note = Object.assign(document.createElement("p"), {
    className: "story-note",
    textContent: "Sharing uploads one picture of your cards (never your file) to make your link. It's deleted after 30 days.",
  });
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
  let share = null; // { id, url, deleteToken }: one link per story, however many taps
  const makeLink = async (blobs) => {
    button.textContent = "Making your link…";
    share ??= await createShareLink(blobs, meta);
    return share?.url ?? null;
  };
  const deleteButton = () => {
    const del = Object.assign(document.createElement("button"), { type: "button", className: "story-delete", textContent: "Delete my link" });
    del.addEventListener("click", async () => {
      del.disabled = true;
      const ok = await deleteShareLink(share.id, share.deleteToken).catch(() => false);
      if (ok) share = null;
      tip.textContent = ok ? "Link deleted ✅" : "Couldn't delete the link. Please try again.";
    });
    return del;
  };
  button.addEventListener("click", async () => {
    button.disabled = true;
    tip.hidden = true;
    try {
      const { result, composer } = await shareCard(makePngs, caption, makeLink);
      const done = share ? "Your link is in the post ✅" : `${cards.length} images downloaded and caption copied ✅`;
      tip.replaceChildren({
        linked: `${done} LinkedIn shows your cards under it. Hit Post. `,
        downloaded: `${done} In LinkedIn, drag the images into the post and hit Post.`,
        blocked: `${done} `,
        shared: "Shared ✅ ",
        retry: "Your images are ready ✅ Tap the button once more to open LinkedIn.",
      }[result] ?? "");
      if (result === "blocked") {
        tip.append(Object.assign(document.createElement("a"), {
          href: composer, target: "_blank", rel: "noopener",
          textContent: share ? "Open LinkedIn →" : "Open LinkedIn and drag them into the post →",
        }));
      }
      if (share && result !== "retry") tip.append(" ", deleteButton());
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
  storyScreen.append(button, note, tip);
}

function closeStory() {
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
