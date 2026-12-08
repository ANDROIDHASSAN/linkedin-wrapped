// leaderboard.html: the table, plus "Remove me" for whoever is signed in (no file needed).
import { loadLeaderboard, leaveLeaderboard } from "./leaderboard.js";
import { initAuth, getToken } from "./auth.js";

document.documentElement.classList.add("js");
loadLeaderboard();

initAuth({ buttons: document.querySelectorAll("[data-sign-in]"), slot: document.getElementById("user-slot"), onUser: () => {} });

const remove = document.getElementById("lb-remove");
const status = document.getElementById("lb-remove-status");
remove.addEventListener("click", async () => {
  remove.disabled = true;
  const ok = await leaveLeaderboard(await getToken().catch(() => null), new Date().getFullYear());
  remove.disabled = false;
  status.textContent = ok
    ? "Removed ✅ You leave the board within a minute. Making your Wrapped again won't add you back."
    : "Couldn't remove you. Please try again.";
  if (ok) setTimeout(loadLeaderboard, 60_000);
});
