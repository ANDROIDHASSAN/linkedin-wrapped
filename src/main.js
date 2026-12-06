// The glue: calls every other file in order and shows errors.
// Flow (docs/ARCHITECTURE.md → section 3):
//   file → parseExport → computeStats → getPersonality + getBadges → buildCards → startPlayer

import { parseExport, ExportError } from "./parse.js";
import { computeStats } from "./stats.js";
import { getPersonality, getBadges } from "./persona.js";
import { getCaption } from "./caption.js";
import { buildCards, startPlayer } from "./cards.js";
import { cardToPng, shareCard } from "./share.js";

const uploadScreen = document.getElementById("upload");
const storyScreen = document.getElementById("story");
const errorBox = document.getElementById("upload-error");
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");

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
    const cards = buildCards(stats, personality, getBadges(stats));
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
