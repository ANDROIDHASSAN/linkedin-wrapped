// Leaderboard (api/leaderboard.js): the table on leaderboard.html, and the calls the story makes.
// Everyone who makes a Wrapped while signed in, and everyone with a Wrapped page: name, impressions,
// engagements (null for pages made before the board), and a link to their Wrapped page.

const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const SORTS = {
  reach: (a, b) => (b.impressions ?? -1) - (a.impressions ?? -1),
  engagements: (a, b) => (b.engagements ?? -1) - (a.engagements ?? -1),
};
let entries = [];

// One table row per person. textContent / attributes only: every name and personality comes from other people.
function row(e, rank) {
  const td = (text, className = "") => Object.assign(document.createElement("td"), { className, textContent: text });
  const num = (n) => (n == null ? "–" : fmt.format(n));
  const rate = e.impressions && e.engagements != null ? `${((e.engagements / e.impressions) * 100).toFixed(1)}%` : "–";
  const name = td("");
  name.append(e.page
    ? Object.assign(document.createElement("a"), { href: e.page, target: "_blank", rel: "noopener", textContent: e.name })
    : e.name);
  const tr = document.createElement("tr");
  tr.append(td(String(rank)), name, td(e.personality ?? "–", "lb-hide-sm"), td(num(e.impressions)), td(num(e.engagements)), td(rate, "lb-hide-sm"));
  return tr;
}

// Fills #leaderboard; the tabs re-sort what is already loaded.
export async function loadLeaderboard(root = document.getElementById("leaderboard")) {
  if (!root) return;
  const list = root.querySelector("tbody");
  const empty = root.querySelector(".lb-empty");
  const sum = root.querySelector(".lb-sum");
  const draw = () => {
    const sort = root.querySelector("[aria-pressed=true]")?.dataset.sort ?? "reach";
    list.replaceChildren(...[...entries].sort(SORTS[sort]).map((e, i) => row(e, i + 1)));
    empty.textContent = "No one yet. Make your Wrapped and be the first.";
    empty.hidden = entries.length > 0;
    const total = entries.reduce((n, e) => n + (e.impressions ?? 0), 0);
    sum.textContent = entries.length ? `${entries.length} ${entries.length === 1 ? "person" : "people"} · ${fmt.format(total)} impressions together` : "";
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

// { ok: true } (on the board), { hidden: true } (auto send for someone who removed themselves) or null on failure.
export async function joinLeaderboard(token, { name, year, impressions, engagements, auto = false }) {
  if (!token) return null;
  const res = await fetch("/api/leaderboard", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ name, year, impressions, engagements, auto }),
  }).catch(() => null);
  return res?.ok ? res.json().catch(() => ({ ok: true })) : null;
}

export async function leaveLeaderboard(token, year) {
  if (!token) return false;
  const res = await fetch(`/api/leaderboard?year=${year}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  return Boolean(res?.ok);
}
