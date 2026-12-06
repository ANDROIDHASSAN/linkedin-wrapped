// The glue: calls every other file in order and shows errors.
// Flow (docs/ARCHITECTURE.md → section 3):
//   file → parseExport → computeStats → getPersonality + getBadges → buildCards → startPlayer

import { parseExport, ExportError } from "./parse.js";
import { computeStats } from "./stats.js";
import { getPersonality, getBadges } from "./persona.js";
import { getCaption } from "./caption.js";
import { buildCards, startPlayer } from "./cards.js";
import { cardToPng, shareCard } from "./share.js";
import { normalizeLinkedInProfileUrl, normalizeOAuthWorkerOrigin } from "./linkedin.js";

const uploadScreen = document.getElementById("upload");
const storyScreen = document.getElementById("story");
const errorBox = document.getElementById("upload-error");
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const profileUrlInput = document.getElementById("profile-url");
const connectButton = document.getElementById("connect-linkedin");
const profileStatus = document.getElementById("profile-status");
const oauthWorkerOrigin = normalizeOAuthWorkerOrigin(
  document.querySelector('meta[name="linkedin-oauth-worker"]')?.content ?? "",
);

document.documentElement.classList.add("js");

// The name comes from optional LinkedIn authorization or the export filename; the photo stays on-device.
const who = { name: null, photo: null };
let connectedProfileName = null;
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
    who.name = connectedProfileName || nameFromFile(file.name);
    const cards = buildCards(stats, personality, getBadges(stats), who);
    const player = startPlayer(storyScreen, cards, closeStory);
    addShareButton(player, getCaption(stats, personality));
    uploadScreen.hidden = true; // only after the player is ready, so an error stays visible
    storyScreen.hidden = false;
    storyScreen.focus();
  } catch (err) {
    closeStory();
    showError(err);
  }
}

if (oauthWorkerOrigin) {
  connectButton.disabled = false;
  profileStatus.textContent = "Optional connection is ready. Your profile URL is not sent to LinkedIn Wrapped.";
} else if (document.querySelector('meta[name="linkedin-oauth-worker"]')?.content.trim()) {
  profileStatus.textContent = "Profile connection is unavailable because its Worker URL is invalid. You can still use your Analytics export.";
}

let oauthPopup = null;
let oauthPopupWatcher = null;
connectButton.addEventListener("click", () => {
  if (!oauthWorkerOrigin) return;
  const suppliedProfileUrl = profileUrlInput.value.trim();
  if (suppliedProfileUrl && !normalizeLinkedInProfileUrl(suppliedProfileUrl)) {
    profileStatus.textContent = "Enter a valid LinkedIn profile URL, such as linkedin.com/in/your-profile.";
    profileUrlInput.focus();
    return;
  }

  const popup = window.open(
    `${oauthWorkerOrigin}/oauth/start`,
    "linkedin-oauth",
    "popup,width=520,height=680",
  );
  if (!popup) {
    profileStatus.textContent = "Your browser blocked the LinkedIn window. Allow pop-ups for this site and try again.";
    return;
  }

  oauthPopup = popup;
  connectButton.disabled = true;
  profileStatus.textContent = "Finish authorizing in the LinkedIn window. Only your basic profile name is requested.";
  clearInterval(oauthPopupWatcher);
  oauthPopupWatcher = setInterval(() => {
    if (oauthPopup?.closed) {
      clearInterval(oauthPopupWatcher);
      oauthPopupWatcher = null;
      oauthPopup = null;
      connectButton.disabled = false;
      if (profileStatus.textContent.startsWith("Finish authorizing")) {
        profileStatus.textContent = "LinkedIn connection closed before completion. You can try again or continue with your Analytics export.";
      }
    }
  }, 500);
});

window.addEventListener("message", (event) => {
  if (!oauthPopup || event.source !== oauthPopup || event.origin !== oauthWorkerOrigin) return;
  const message = event.data;
  clearInterval(oauthPopupWatcher);
  oauthPopupWatcher = null;
  oauthPopup = null;
  connectButton.disabled = false;

  if (message?.type === "linkedin-oauth-success" && typeof message.profile?.name === "string") {
    connectedProfileName = message.profile.name.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!connectedProfileName) {
      profileStatus.textContent = "LinkedIn did not return a usable name. You can still continue with your Analytics export.";
      return;
    }
    profileStatus.textContent = `Connected as ${connectedProfileName}. Upload your Analytics export to generate the story cards.`;
    return;
  }

  if (message?.type === "linkedin-oauth-error") {
    profileStatus.textContent = message.code === "ACCESS_DENIED"
      ? "LinkedIn authorization was cancelled. You can try again or continue with your Analytics export."
      : "LinkedIn connection failed. Please try again later or continue with your Analytics export.";
    return;
  }

  profileStatus.textContent = "LinkedIn returned an unexpected response. Please try again or continue with your Analytics export.";
});

// Share (#10, #11): turns the card on screen into a PNG and shares it with the caption.
function addShareButton(player, caption) {
  const button = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-blue story-share", textContent: "Share this card" });
  const tip = Object.assign(document.createElement("p"), { className: "story-tip", hidden: true });
  tip.setAttribute("role", "status");
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Making your image…";
    try {
      const result = await shareCard(await cardToPng(player.current()), caption);
      tip.textContent = result === "downloaded"
        ? "Image downloaded and caption copied ✅ In LinkedIn, attach the image and post."
        : result === "shared" ? "Shared ✅" : "";
      tip.hidden = !tip.textContent;
    } catch (err) {
      tip.textContent = "Couldn't make the image. Please try again, or open an issue on GitHub.";
      tip.hidden = false;
      console.error(err);
    } finally {
      button.disabled = false;
      button.textContent = "Share this card";
    }
  });
  storyScreen.append(button, tip);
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

// Export guide (#17): steps through the mock-up; clicking a step jumps to it.
const guide = document.querySelector(".guide");
if (guide) {
  const cursor = guide.querySelector(".cursor");
  const show = (step) => {
    guide.dataset.s = step;
    cursor.classList.remove("click");
    setTimeout(() => cursor.classList.add("click"), 900); // "click" once the cursor arrives
  };
  let step = 1;
  show(step);
  let timer = matchMedia("(prefers-reduced-motion: reduce)").matches ? null : setInterval(() => show(step = step % 5 + 1), 2600);
  guide.querySelectorAll("[data-step]").forEach((li) => {
    li.tabIndex = 0; // keyboard users can pick a step too (Enter / Space)
    li.setAttribute("role", "button");
    const pick = () => {
      clearInterval(timer); // the reader took over
      timer = null;
      show(step = Number(li.dataset.step));
    };
    li.addEventListener("click", pick);
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); }
    });
  });
}

// Sections fade in as they scroll into view.
const io = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); }
}, { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll("[data-reveal]").forEach((node) => io.observe(node));
