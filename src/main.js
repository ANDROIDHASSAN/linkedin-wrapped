// The glue: calls every other file in order and shows errors.
// Flow (docs/ARCHITECTURE.md → section 3):
//   file → parseExport → computeStats → getPersonality + getBadges → buildCards → startPlayer
// Issue #3 wires the upload screen to handleFile().

import { parseExport, ExportError } from "./parse.js";
import { computeStats } from "./stats.js";
import { getPersonality, getBadges } from "./persona.js";
import { buildCards, startPlayer } from "./cards.js";

const uploadScreen = document.getElementById("upload");
const storyScreen = document.getElementById("story");
const errorBox = document.getElementById("upload-error");

const MESSAGES = {
  WRONG_TYPE: "Please upload the .xlsx file from LinkedIn Analytics.",
  NOT_LINKEDIN: "This doesn't look like a LinkedIn export. Here's how to get the right one →",
  EMPTY: "Your LinkedIn year starts now ✨",
};

export async function handleFile(file) {
  errorBox.hidden = true;
  try {
    const raw = await parseExport(file);
    const stats = computeStats(raw, new Date().getFullYear());
    const personality = getPersonality(stats);
    const badges = getBadges(stats);
    const cards = buildCards(stats, personality, badges);
    uploadScreen.hidden = true;
    storyScreen.hidden = false;
    startPlayer(storyScreen, cards);
  } catch (err) {
    showError(err);
  }
}

function showError(err) {
  // Never put file contents in the message (privacy).
  errorBox.textContent = err instanceof ExportError
    ? MESSAGES[err.code]
    : "Something broke. Please open an issue on GitHub.";
  errorBox.hidden = false;
  console.error(err);
}
