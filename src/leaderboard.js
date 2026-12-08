// Leaderboard (api/leaderboard.js): the section on the home page, and the opt-in after a story.
// Everyone who makes a Wrapped while signed in, and everyone with a Wrapped page: name, impressions,
// engagements (null for pages made before the board), and a link to their Wrapped page.

const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const SORTS = {
  reach: (a, b) => (b.impressions ?? -1) - (a.impressions ?? -1),
  engagements: (a, b) => (b.engagements ?? -1) - (a.engagements ?? -1),
};
let entries = [];

const initials = (name) => (name.match(/\p{L}+/gu) ?? ["?"]).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

// One card per person: rank, their Wrapped preview (or initials), name, personality, numbers.
// Built with textContent / attributes only: every name and personality comes from other people.
function card(e, rank) {
  const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, ...(text != null && { textContent: text }) });
  const li = el("li", `lb-card${rank <= 3 ? " lb-top" : ""}`);
  const box = e.page ? Object.assign(el("a", "lb-link"), { href: e.page, target: "_blank", rel: "noopener" }) : el("div", "lb-link");
  const pic = el("div", "lb-pic");
  if (e.image) pic.append(Object.assign(document.createElement("img"), { src: e.image, alt: "", loading: "lazy", width: 1200, height: 627 }));
  else pic.append(el("span", "lb-initials", initials(e.name)));
  pic.append(el("span", "lb-rank", `#${rank}`));
  const num = (n) => (n == null ? "–" : fmt.format(n));
  const rate = e.impressions && e.engagements != null ? `${((e.engagements / e.impressions) * 100).toFixed(1)}%` : "–";
  const nums = el("dl", "lb-nums");
  for (const [k, v] of [["Impressions", num(e.impressions)], ["Engagements", num(e.engagements)], ["Rate", rate]]) {
    const row = el("div", "");
    row.append(el("dt", "", k), el("dd", "", v));
    nums.append(row);
  }
  box.append(pic, el("b", "lb-name", e.name), el("span", "lb-persona", e.personality ?? "No Wrapped page yet"), nums);
  if (e.page) box.append(el("span", "lb-open", "See their Wrapped →"));
  li.append(box);
  return li;
}

// Fills #leaderboard; the tabs re-sort what is already loaded.
export async function loadLeaderboard(root = document.getElementById("leaderboard")) {
  if (!root) return;
  const list = root.querySelector(".lb-grid");
  const empty = root.querySelector(".lb-empty");
  const sum = root.querySelector(".lb-sum");
  const draw = () => {
    const sort = root.querySelector("[aria-pressed=true]")?.dataset.sort ?? "reach";
    list.replaceChildren(...[...entries].sort(SORTS[sort]).slice(0, 50).map((e, i) => card(e, i + 1)));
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
