// The story cards (issue #7) and the story player (issue #6).
// Card styles live in styles.css (.card, .g-*): the same design is used on the landing page fan.
// All text goes in with textContent. The photo is a data: URL made on the device (main.js).

const fmt = (n) => n.toLocaleString(); // viewer's own format: 300,223 or 3,00,223
const pct = (r) => `${(r * 100).toFixed(1)}%`;
const STADIUM_SEATS = 33000; // Wankhede Stadium, Mumbai. More comparisons: issue #19.
const SITE = "linkedin-wrapped-nine.vercel.app";

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function initials(name) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return parts.length ? (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase() : "in";
}

// Round photo, or initials when there's no photo.
export function avatar(who, extra = "") {
  const span = el("span", `av ${extra}`.trim());
  span.setAttribute("aria-hidden", "true");
  if (who.photo) {
    const img = el("img");
    img.src = who.photo;
    img.alt = "";
    span.append(img);
  } else span.textContent = initials(who.name);
  return span;
}

// A number that counts up when its card appears. data-final keeps the finished text for the PNG.
function counter(cls, value, format) {
  const node = el("p", cls, format(value));
  node.dataset.to = value;
  node.dataset.final = node.textContent;
  node.countFormat = format;
  return node;
}

function card(gradient, who, year, body, extraClass = "") {
  const article = el("article", `card story-card ${gradient} ${extraClass}`.trim());
  const inner = el("div", "card-in");
  const top = el("header", "card-top");
  const name = el("span", "who");
  name.append(el("b", null, who.name ?? "LinkedIn Wrapped"), el("small", null, `Wrapped ${year}`));
  top.append(avatar(who), name);
  const content = el("div", "card-body");
  content.append(...body.filter(Boolean));
  inner.append(top, content, el("p", "foot", SITE));
  article.append(inner);
  return article;
}

const RARITY = { common: "⚪ Common", rare: "🔵 Rare", epic: "🟣 Epic", legendary: "🟡 Legendary" };
const RARITY_BG = { common: "g-paper", rare: "g-blue", epic: "g-violet", legendary: "g-gold" };
const BADGE_ICON = { impressions: "👁️", followers: "🤝", "engagement-rate": "💬" };

// who: { name, photo } — both optional.
export function buildCards(stats, personality, badges, who = {}) {
  const y = stats.year;
  const first = who.name?.split(/\s+/)[0];
  const cards = [];

  const hello = card("g-blue", who, y, [
    avatar(who, "av-xl"),
    el("p", "k", "LinkedIn Wrapped"),
    el("p", "mid", first ? `${first}'s ${y} on LinkedIn` : `Your ${y} on LinkedIn`),
    el("p", "s", "Tap or swipe to see your year."),
  ], "hello");
  cards.push(hello);

  if (stats.impressions) {
    const stadiums = Math.round(stats.impressions / STADIUM_SEATS);
    cards.push(card("g-night", who, y, [
      el("p", "k", `Impressions in ${y}`),
      counter("big", stats.impressions, fmt),
      el("p", "s", stadiums >= 1 ? `About ${fmt(stadiums)} full Wankhede Stadium${stadiums > 1 ? "s" : ""} reading your posts.` : "Every big account started here."),
    ]));
  }
  if (stats.bestMonth) {
    cards.push(card("g-pink", who, y, [
      el("p", "k", "Your loudest month"),
      el("p", "big", stats.bestMonth.month),
      el("p", "s", `${fmt(stats.bestMonth.impressions)} impressions in one month.`),
    ]));
  }
  if (stats.topPost) {
    const p = stats.topPost;
    const date = new Date(p.date + "T00:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "long", timeZone: "UTC" });
    const post = el("div", "post");
    const head = el("div", "post-top");
    const meta = el("span");
    meta.append(el("b", null, who.name ?? "You"), el("small", null, `${date} · 🌐`));
    head.append(avatar(who), meta);
    const lines = el("div", "post-lines");
    lines.append(el("i"), el("i"), el("i"));
    const stats2 = el("div", "post-meta");
    const left = el("span");
    left.append(el("b", null, fmt(p.impressions)), " impressions");
    stats2.append(left);
    if (p.engagements != null) {
      const right = el("span");
      right.append(el("b", null, fmt(p.engagements)), " engagements");
      stats2.append(right);
    }
    post.append(head, lines, stats2);
    const body = [el("p", "k", "Your top post"), post];
    if (/^https:\/\/www\.linkedin\.com\//.test(p.url)) {
      const open = el("a", "post-open", "Open on LinkedIn ↗");
      open.href = p.url;
      open.target = "_blank";
      open.rel = "noopener";
      open.addEventListener("pointerup", (e) => e.stopPropagation()); // a tap on the link isn't "next card"
      body.push(open);
    }
    cards.push(card("g-paper", who, y, body));
  }
  if (stats.followers?.gained) {
    const f = stats.followers;
    cards.push(card("g-blue", who, y, [
      el("p", "k", "Followers gained"),
      counter("big", f.gained, (n) => `+${fmt(n)}`),
      el("p", "s", f.end != null ? `You're at ${fmt(f.end)} followers now.` : "New people chose to hear from you."),
    ]));
  }
  if (stats.engagementRate != null) {
    cards.push(card("g-blush", who, y, [
      el("p", "k", "Engagement rate"),
      counter("big", stats.engagementRate, pct),
      el("p", "s", `${fmt(stats.engagements)} likes, comments and shares.`),
    ]));
  }
  if (stats.activeDays) {
    cards.push(card("g-pink", who, y, [
      el("p", "k", "Days people saw your posts"),
      counter("big", stats.activeDays, fmt),
      el("p", "s", "Out of 365. Consistency shows."),
    ]));
  }
  if (personality) {
    cards.push(card("g-blush", who, y, [
      el("span", "tier", "Your LinkedIn personality"),
      el("p", "persona-emoji", personality.emoji),
      el("p", "mid", personality.name),
      el("p", "s", personality.line),
    ]));
  }
  for (const b of badges ?? []) {
    const medal = el("div", `medal ${b.rarity}`, BADGE_ICON[b.id] ?? "🏅");
    medal.setAttribute("aria-hidden", "true");
    cards.push(card(RARITY_BG[b.rarity] ?? "g-night", who, y, [
      medal,
      el("span", "tier", `${RARITY[b.rarity]} badge`),
      el("p", "k", b.label),
      counter("big", b.value, b.id === "engagement-rate" ? pct : fmt),
    ]));
  }
  cards.push(card("g-night", who, y, [
    el("p", "k", `That was your ${y}`),
    el("p", "mid", "Tag 3 people whose Wrapped you want to see."),
    el("p", "s", "Tap Share to post your favourite card."),
  ]));
  return cards;
}

// Counts every number on a card up from 0 (skipped when the user prefers less motion).
function countUp(cardEl) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const node of cardEl.querySelectorAll("[data-to]")) {
    const to = Number(node.dataset.to);
    if (reduce || !node.countFormat) { node.textContent = node.dataset.final; continue; }
    const start = performance.now();
    const isInt = Number.isInteger(to);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1100);
      const v = to * (1 - (1 - t) ** 3); // ease-out
      node.textContent = t < 1 ? node.countFormat(isInt ? Math.round(v) : v) : node.dataset.final;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

// Full-screen player: tap right 2/3 = next, left 1/3 = back, arrow keys, swipe, Esc closes.
export function startPlayer(container, cards, onClose = () => {}) {
  let i = 0;
  const bars = el("div", "bars story-bars");
  bars.setAttribute("aria-hidden", "true");
  bars.append(...cards.map(() => el("i")));

  const close = el("button", "story-close", "✕");
  close.type = "button";
  close.setAttribute("aria-label", "Close story");

  const stage = el("div", "story-stage");
  stage.append(...cards);
  container.replaceChildren(stage, bars, close); // the page can append more controls (Share) after this
  container.tabIndex = -1;
  container.focus();

  const show = (n) => {
    const next = Math.max(0, Math.min(cards.length - 1, n)); // no looping past the last card
    const changed = next !== i || !cards[next].classList.contains("active");
    i = next;
    cards.forEach((c, k) => c.classList.toggle("active", k === i));
    [...bars.children].forEach((b, k) => b.classList.toggle("on", k <= i));
    container.setAttribute("aria-label", `Card ${i + 1} of ${cards.length}`);
    if (changed) countUp(cards[i]);
  };

  let downX = null;
  stage.addEventListener("pointerdown", (e) => { downX = e.clientX; });
  stage.addEventListener("pointerup", (e) => {
    if (downX == null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) > 40) return show(i + (dx < 0 ? 1 : -1)); // swipe
    const { left, width } = stage.getBoundingClientRect();
    show(e.clientX - left < width / 3 ? i - 1 : i + 1); // tap
  });
  container.onkeydown = (e) => {
    if (e.key === "ArrowRight") show(i + 1);
    else if (e.key === "ArrowLeft") show(i - 1);
    else if (e.key === "Escape") onClose();
  };
  close.addEventListener("click", onClose);
  show(0);
  return { current: () => cards[i] };
}
