// Leaderboard (api/leaderboard.js): the podium and table on leaderboard.html, and the calls the story makes.
// Everyone who makes a Wrapped while signed in, and everyone with a Wrapped page: name, impressions,
// engagements (null for pages made before the board), and a link to their Wrapped page.

const fmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const SORTS = {
  reach: (a, b) => (b.impressions ?? -1) - (a.impressions ?? -1),
  engagements: (a, b) => (b.engagements ?? -1) - (a.engagements ?? -1),
};
let entries = [];

const el = (tag, className = "", text) => Object.assign(document.createElement(tag), { className, ...(text != null && { textContent: text }) });
const num = (n) => (n == null ? "–" : fmt.format(n));
const rateOf = (e) => (e.impressions && e.engagements != null ? `${((e.engagements / e.impressions) * 100).toFixed(1)}%` : "–");
const initials = (name) => (name.match(/\p{L}+/gu) ?? ["?"]).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const metricOf = (sort) => (sort === "engagements" ? "engagements" : "impressions");
// Name links to their Wrapped page when they have one. textContent / attributes only: names come from other people.
const nameNode = (e, className) => (e.page
  ? Object.assign(el("a", className, e.name), { href: e.page, target: "_blank", rel: "noopener" })
  : el("span", className, e.name));

const PODIUM = [
  { medal: "🥇", title: "Algorithm ka Baap" },
  { medal: "🥈", title: "Feed ka Shehzada" },
  { medal: "🥉", title: "Viral-ish Legend" },
];

// Top 3 with numbers: picture (their Wrapped preview, or initials), medal, title, name, the big number.
function podiumCard(e, rank, sort) {
  const { medal, title } = PODIUM[rank - 1];
  const card = el("li", `lbp-pod lbp-pod-${rank}`);
  const pic = el("div", "lbp-pod-pic");
  if (e.image) pic.append(Object.assign(el("img"), { src: e.image, alt: "", loading: "lazy", width: 1200, height: 627 }));
  else pic.append(el("span", "lbp-initials", initials(e.name)));
  if (rank === 1) pic.append(el("span", "lbp-crown", "👑"), el("span", "lbp-spark lbp-spark-a", "✨"), el("span", "lbp-spark lbp-spark-b", "✨"), el("span", "lbp-spark lbp-spark-c", "✨"));
  const m = metricOf(sort);
  const big = el("b", "lbp-big", num(e[m]));
  big.dataset.to = String(e[m]); // counted up after drawing
  card.append(
    pic,
    el("span", "lbp-medal", medal),
    el("span", "lbp-title", title),
    nameNode(e, "lbp-pod-name"),
    el("span", "lbp-persona", e.personality ?? ""),
    big,
    el("span", "lbp-big-label", m === "impressions" ? "impressions" : "engagements"),
    el("div", "lbp-step", `#${rank}`),
  );
  return card;
}

// Everyone else: rank, name + personality, a bar against the leader, the numbers.
function row(e, rank, sort, top) {
  const m = metricOf(sort);
  const tr = el("tr", e[m] == null ? "lbp-locked" : "");
  tr.style.setProperty("--i", String(Math.min(rank, 20)));
  const who = el("td", "lbp-who");
  who.append(nameNode(e, "lbp-name"), el("span", "lbp-chip", e.personality ?? (e[m] == null ? "Numbers locked 🔒" : "Mystery poster 🕵️")));
  const bar = el("td", "lbp-bar-cell lb-hide-sm");
  const fill = el("i", "lbp-bar");
  fill.style.setProperty("--w", e[m] == null || !top ? "0" : String(Math.max(0.03, e[m] / top)));
  bar.append(fill);
  tr.append(el("td", "lbp-rank", String(rank)), who, bar, el("td", "lbp-num", num(e.impressions)), el("td", "lbp-num", num(e.engagements)), el("td", "lbp-num lb-hide-sm", rateOf(e)));
  return tr;
}

// Counts a stat up from 0 (or sets it straight away when motion is reduced).
function countUp(node, to) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !to) return void (node.textContent = fmt.format(to));
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 900);
    node.textContent = fmt.format(Math.round(to * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// A one-off burst of confetti over the page (skipped when motion is reduced).
function confetti(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = el("div", "lbp-confetti");
  box.setAttribute("aria-hidden", "true");
  const colors = ["#0a66c2", "#ff5c8d", "#ffd34d", "#7c3aed", "#22c55e", "#ffffff"];
  for (let i = 0; i < 70; i++) {
    const bit = el("i");
    bit.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};--d:${(Math.random() * 1.2).toFixed(2)}s;--t:${(2.4 + Math.random() * 1.8).toFixed(2)}s;--x:${Math.round(Math.random() * 160 - 80)}px;--r:${Math.round(Math.random() * 720)}deg`;
    box.append(bit);
  }
  root.append(box);
  setTimeout(() => box.remove(), 5000);
}

// Fills #leaderboard; the tabs re-sort what is already loaded.
export async function loadLeaderboard(root = document.getElementById("leaderboard")) {
  if (!root) return;
  const podium = root.querySelector(".lbp-podium");
  const list = root.querySelector("tbody");
  const empty = root.querySelector(".lb-empty");
  const stats = root.querySelectorAll("[data-stat]");
  const draw = () => {
    const sort = root.querySelector("[aria-pressed=true]")?.dataset.sort ?? "reach";
    const m = metricOf(sort);
    const sorted = [...entries].sort(SORTS[sort]);
    // Only people with numbers stand on the podium; podium order on screen is 2-1-3 (CSS), rank stays 1-2-3.
    const top3 = sorted.slice(0, 3).filter((e) => e[m] != null);
    podium.replaceChildren(...top3.map((e, i) => podiumCard(e, i + 1, sort)));
    podium.hidden = !top3.length;
    const rest = sorted.slice(top3.length);
    list.replaceChildren(...rest.map((e, i) => row(e, top3.length + i + 1, sort, sorted[0]?.[m] ?? 0)));
    list.closest(".lbp-table-wrap").hidden = !rest.length;
    empty.hidden = entries.length > 0;
    podium.querySelectorAll(".lbp-big").forEach((b) => countUp(b, Number(b.dataset.to)));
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
  const totals = {
    people: entries.length,
    impressions: entries.reduce((n, e) => n + (e.impressions ?? 0), 0),
    engagements: entries.reduce((n, e) => n + (e.engagements ?? 0), 0),
  };
  stats.forEach((node) => countUp(node, totals[node.dataset.stat]));
  empty.textContent = "Abhi koi nahi. Be the first one on the board 👀";
  draw();
  if (entries.length) confetti(root);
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
