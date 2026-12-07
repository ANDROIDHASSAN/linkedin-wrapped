// Leaderboard (api/leaderboard.js): the section on the home page, and the opt-in after a story.
// Only signed-in people who press "Join the leaderboard" are on it: name, impressions, engagements.

const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const SORTS = {
  reach: (a, b) => b.impressions - a.impressions,
  engagements: (a, b) => b.engagements - a.engagements,
};
let entries = [];

// Fills #leaderboard's table; the tabs re-sort what is already loaded.
export async function loadLeaderboard(root = document.getElementById("leaderboard")) {
  if (!root) return;
  const body = root.querySelector("tbody");
  const empty = root.querySelector(".lb-empty");
  const draw = () => {
    const sort = root.querySelector("[aria-pressed=true]")?.dataset.sort ?? "reach";
    body.replaceChildren(...[...entries].sort(SORTS[sort]).slice(0, 50).map((e, i) => {
      const tr = document.createElement("tr");
      const rate = e.impressions ? `${((e.engagements / e.impressions) * 100).toFixed(1)}%` : "–";
      // textContent only: names come from other people.
      for (const text of [i + 1, e.name, fmt.format(e.impressions), fmt.format(e.engagements), rate]) {
        tr.append(Object.assign(document.createElement("td"), { textContent: text }));
      }
      return tr;
    }));
    empty.hidden = entries.length > 0;
  };
  root.querySelectorAll("[data-sort]").forEach((tab) => {
    tab.onclick = () => {
      root.querySelectorAll("[data-sort]").forEach((t) => t.setAttribute("aria-pressed", t === tab));
      draw();
    };
  });
  try {
    const res = await fetch(`/api/leaderboard?year=${new Date().getFullYear()}`);
    entries = res.ok ? (await res.json()).entries : [];
  } catch {
    entries = [];
  }
  draw();
}

export async function joinLeaderboard(token, { name, year, impressions, engagements }) {
  if (!token) return false;
  const res = await fetch("/api/leaderboard", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ name, year, impressions, engagements }),
  }).catch(() => null);
  return Boolean(res?.ok);
}

export async function leaveLeaderboard(token, year) {
  if (!token) return false;
  const res = await fetch(`/api/leaderboard?year=${year}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  return Boolean(res?.ok);
}
