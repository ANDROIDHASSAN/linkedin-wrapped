// The glue: calls every other file in order and shows errors.
// Flow (docs/ARCHITECTURE.md → section 3):
//   file → parseExport → computeStats → getPersonality + getBadges → buildCards → startPlayer

import { parseExport, ExportError } from "./parse.js";
import { computeStats } from "./stats.js";
import { getPersonality, getBadges } from "./persona.js";
import { getCaption, SITE } from "./caption.js";
import { buildCards, startPlayer } from "./cards.js";
import { cardToPng, shareCard, createShareLink, deleteShareLink, createProfile, deleteProfile, profileUrl, myPage } from "./share.js";
import { initAuth, isSignedIn, openSignIn, getToken } from "./auth.js";
import { loadLeaderboard, joinLeaderboard, leaveLeaderboard } from "./leaderboard.js";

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
// (AggregateAnalytics_<Name>_<start>_<end>.xlsx), or the workbook Title when renamed; the photo is optional and never leaves the device.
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
    const raw = await parseExport(file);
    const stats = computeStats(raw, new Date().getFullYear());
    const personality = getPersonality(stats);
    // The file's owner beats whoever is signed in: a renamed file still carries its name in the Title.
    who.name = nameFromFile(file.name) ?? nameFromFile(raw.title ?? "");
    const name = who.name ?? google.name;
    const cards = buildCards(stats, personality, getBadges(stats), {
      name,
      photo: who.photo ?? (await google.photo), // google.photo: Promise<dataURL | null> | null
    });
    startPlayer(storyScreen, cards, closeStory);
    addShareButton(cards, getCaption(stats, personality), { name, personality: personality && `${personality.name} ${personality.emoji}`, year: stats.year });
    if (isSignedIn() && name) addLeaderboardButton(name, stats);
    uploadScreen.hidden = true; // only after the player is ready, so an error stays visible
    storyScreen.hidden = false;
    storyScreen.focus();
  } catch (err) {
    closeStory();
    showError(err);
  }
}

// Share (#10, #11, #36): every card becomes a PNG, all of them go into one LinkedIn post, and the
// caption carries a link whose preview shows the cards. Signed in → the person's own page /u/<name>-<code>,
// same link every time (api/profile.js); otherwise a 30-day /c/:id link (api/share.js).
const SHARE_LABEL = "Share all cards on LinkedIn";
function addShareButton(cards, caption, meta) {
  const button = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-blue story-share", textContent: SHARE_LABEL });
  // Said before the click, so pressing Share is the consent (PRIVACY.md → Wrapped page / Share links).
  const note = Object.assign(document.createElement("p"), {
    className: "story-note",
    textContent: isSignedIn()
      ? "Sharing puts your cards (never your file) on your own Wrapped page, with your name. It stays up until you delete it."
      : "Sharing uploads one picture of your cards (never your file) to make your link. It's deleted after 30 days.",
  });
  const tip = Object.assign(document.createElement("p"), { className: "story-tip", hidden: true });
  tip.setAttribute("role", "status");
  // The images start rendering in the background while the story plays (nothing leaves the device),
  // so Share can open LinkedIn within the click's few seconds. One run, shared by both.
  let pngs = null, clicked = false;
  const makePngs = () => (pngs ??= (async () => {
    const out = [];
    for (const [k, card] of cards.entries()) {
      if (clicked) button.textContent = `Making image ${k + 1} of ${cards.length}…`;
      out.push(await cardToPng(card));
    }
    return out;
  })());
  // Phone: the share sheet only opens if the images are ready when the tap lands, so the button waits for them.
  if (matchMedia("(pointer: coarse)").matches) Object.assign(button, { disabled: true, textContent: "Getting your cards ready…" });
  const ready = () => { if (!clicked) Object.assign(button, { disabled: false, textContent: SHARE_LABEL }); };
  setTimeout(() => makePngs().catch(() => { pngs = null; }).finally(ready), 1500); // after the first card's entrance
  // Signed in → the person's own page link goes at the end of the caption from the first tap (nothing uploaded yet).
  let pageLink = null;
  getToken().then((t) => profileUrl(meta.name, t)).then((u) => { pageLink = u; }, () => {});
  let share = null; // { url, page } or { id, url, deleteToken }: one link per story, however many taps
  const makeLink = async (blobs) => {
    button.textContent = "Making your link…";
    if (!share) {
      // The link preview is a small thumbnail: 12 cards there can't be read, the 2 that matter most can.
      const cover = pickPoster(blobs).slice(0, 2);
      const profile = await createProfile(blobs, meta, await getToken().catch(() => null), cover);
      share = profile ? { ...profile, page: true } : await createShareLink(blobs, meta, cover);
    }
    return share?.url ?? null;
  };
  const deleteButton = () => {
    const del = Object.assign(document.createElement("button"), { type: "button", className: "story-delete", textContent: share.page ? "Delete my page" : "Delete my link" });
    del.addEventListener("click", async () => {
      del.disabled = true;
      const ok = await (share.page ? getToken().then(deleteProfile) : deleteShareLink(share.id, share.deleteToken)).catch(() => false);
      if (ok && share.page) myPageLink.hidden = true;
      if (ok) share = null;
      tip.textContent = ok ? "Deleted ✅" : "Couldn't delete it. Please try again.";
    });
    return del;
  };
  // The poster's 4 cards: the ones people read first, in this order, from whichever this year has.
  const POSTER = ["Personality", "Impressions", "Followers", "Loudest month", "Engagement", "Active days", "Top post"];
  const pickPoster = (blobs) => {
    const label = (k) => cards[k].querySelector(".who small")?.textContent;
    const ks = POSTER.map((l) => cards.findIndex((_, k) => label(k) === l)).filter((k) => k >= 0);
    for (let k = 0; ks.length < 4 && k < cards.length; k++) if (!ks.includes(k)) ks.push(k);
    return ks.slice(0, 4).map((k) => blobs[k]);
  };
  const link = (href, textContent) => Object.assign(document.createElement("a"), { href, target: "_blank", rel: "noopener", textContent });
  button.addEventListener("click", async () => {
    button.disabled = true;
    clicked = true;
    tip.hidden = true;
    try {
      const { result, composer, text } = await shareCard(makePngs, pageLink ? caption.replace(SITE, pageLink) : caption, makeLink, pickPoster);
      const addPic = "Your cards picture is downloaded: add it with the photo button in the post box, so it shows big in the feed. ";
      // Images were ready in time → the click still counts and LinkedIn opens now. Otherwise the
      // browser blocks the tab, so the post is shown first and opens from a fresh click.
      const desk = result === "linked" || result === "downloaded";
      const tab = desk ? window.open(composer, "_blank") : null;
      if (tab) tab.opener = null;
      tip.replaceChildren({
        linked: tab ? `LinkedIn is open with your post ✅ ${addPic}Then hit Post. ` : "Your post is ready ✅ ",
        downloaded: `${cards.length} images downloaded and caption copied ✅ `,
        opened: "Opening LinkedIn ✅ Your caption is copied too, in case the post box comes up empty. ",
        shared: "Shared ✅ ",
      }[result] ?? "");
      if (desk && !tab) {
        tip.append(link(composer, "Open LinkedIn →"));
        showPost(text, composer, result === "downloaded" ? cards.length : null, addPic);
      }
      if (share?.page) {
        tip.append(" ", link(share.url, "See your page →"));
        Object.assign(myPageLink, { href: share.url, hidden: false });
        loadLeaderboard(); // a joined person's card picks up the new page
      }
      if (share) tip.append(" ", deleteButton());
      tip.hidden = !tip.textContent;
    } catch (err) {
      pngs = null;
      tip.textContent = "Couldn't make the images. Please try again, or open an issue on GitHub.";
      tip.hidden = false;
      console.error(err);
    } finally {
      clicked = false;
      button.disabled = false;
      button.textContent = SHARE_LABEL;
    }
  });
  storyScreen.append(button, note, tip);
}

// Everyone signed in goes on the leaderboard as soon as their story is made (PRIVACY.md → Leaderboard);
// the upload box says so before the file is chosen. This button takes them off, or puts them back.
function addLeaderboardButton(name, { year, impressions, engagements }) {
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const toggle = el("button", { type: "button", className: "story-delete", hidden: true });
  const note = el("p", { className: "story-note" });
  note.setAttribute("role", "status");
  const show = (on, text) => {
    toggle.dataset.on = on ? "1" : "";
    toggle.textContent = on ? "Remove me from the leaderboard" : "Put me back on the leaderboard";
    toggle.hidden = false;
    note.textContent = text;
    loadLeaderboard();
  };
  const send = (auto) => getToken().catch(() => null).then((t) => joinLeaderboard(t, { name, year, impressions, engagements, auto }));
  send(true).then((res) => {
    if (!res) return void (note.textContent = "Couldn't reach the leaderboard right now.");
    show(!res.hidden, res.hidden ? "You're hidden from the public leaderboard." : `You're on the public leaderboard as "${name}" with your impressions and engagements.`);
  });
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    const on = toggle.dataset.on === "1";
    const ok = on ? await leaveLeaderboard(await getToken().catch(() => null), year) : Boolean(await send(false));
    toggle.disabled = false;
    if (!ok) return void (note.textContent = "Couldn't reach the leaderboard. Please try again.");
    show(!on, on ? "Removed ✅ You leave the board within a minute, and your numbers are erased." : "You're back on the leaderboard ✅");
  });
  storyScreen.append(toggle, note);
}

// Says what will happen before LinkedIn opens. The link is a fresh click, so the browser lets the tab open.
// downloaded: number of card images saved (no share link), or null when the link carries them.
// addPic: how to add the downloaded cards picture when there's a link.
function showPost(text, composer, downloaded, addPic = "") {
  const dialog = Object.assign(document.createElement("dialog"), { className: "post-dialog" });
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const open = el("a", { className: "btn btn-blue", href: composer, target: "_blank", rel: "noopener", textContent: "Open LinkedIn" });
  const later = el("button", { type: "button", className: "post-later", textContent: "Not now" });
  open.addEventListener("click", () => dialog.close());
  later.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());
  dialog.append(
    el("h2", { textContent: "Your LinkedIn post is ready" }),
    el("p", { textContent: "LinkedIn opens in a new tab with this already written in the post box:" }),
    el("pre", { textContent: text }),
    el("p", {
      textContent: downloaded
        ? `Your ${downloaded} card images are downloaded: drag them into the post, then press Post.`
        : `${addPic}Nothing is posted until you press Post on LinkedIn.`,
    }),
    el("div", { className: "post-actions" }),
  );
  dialog.lastChild.append(open, later);
  storyScreen.append(dialog);
  dialog.showModal();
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

// Nav "My Wrapped": the signed-in person's own page, once they have shared one. Shown next to the avatar.
const myPageLink = document.getElementById("my-page");
let myPageChecked = false;
function showMyPage(user) {
  if (!user) return void (myPageChecked = false, myPageLink.hidden = true);
  if (myPageChecked) return; // Clerk calls onUser on every change
  myPageChecked = true;
  getToken().then(myPage).then((page) => {
    if (page?.exists) Object.assign(myPageLink, { href: page.url, hidden: false });
  }, () => { myPageChecked = false; });
}

// Google sign-in (unlocks the upload box) also fills the name and photo on the cards.
let googlePhotoUrl = null;
initAuth({
  buttons: document.querySelectorAll("[data-sign-in]"),
  slot: document.getElementById("user-slot"),
  onUser: (user) => {
    google.name = user?.name || null;
    showMyPage(user);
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

loadLeaderboard();

// Sections fade in as they scroll into view.
const io = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); }
}, { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll("[data-reveal]").forEach((node) => io.observe(node));
