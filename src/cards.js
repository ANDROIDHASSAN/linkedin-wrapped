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

// art: a background illustration in assets/art/ (by Pranaya Harshini Kandagadla).
function card(art, who, year, body, extraClass = "") {
  const article = el("article", `card story-card g-art ${extraClass}`.trim());
  article.style.setProperty("--art", `url("assets/art/${art}.jpg")`);
  const inner = el("div", "card-in");
  const top = el("header", "card-top");
  const name = el("span", "who");
  name.append(el("b", null, who.name ?? "LinkedIn Wrapped"), el("small", null, `Wrapped ${year}`));
  top.append(avatar(who), name);
  const content = el("div", "card-body");
  content.append(...body.filter(Boolean));
  inner.append(top, content, el("p", "foot", SITE));
  article.append(inner);
  // A named group, not role="img": screen readers still read the text inside (and can reach the
  // "Open on LinkedIn" link), and skip the aria-hidden emoji rows instead of reading every 🏟️.
  article.setAttribute("role", "group");
  const title = body.find((n) => n?.classList?.contains("k") || n?.classList?.contains("tier"));
  article.setAttribute("aria-label", `${who.name ?? "Your"} Wrapped ${year}${title ? `: ${title.textContent}` : ""}`);
  return article;
}

// "That's N full cinemas 🍿": a row of emojis that pop in one by one (max 10, then "+").
function emojiRow(emoji, count) {
  const row = el("p", "emoji-row");
  row.setAttribute("aria-hidden", "true");
  const shown = Math.min(count, 10);
  for (let k = 0; k < shown; k++) {
    const e = el("span", null, emoji);
    e.style.setProperty("--i", k);
    row.append(e);
  }
  if (count > shown) row.append(el("b", null, "+"));
  return row;
}

// 12 bars, one per month; the loudest one is highlighted with a 🔥.
function monthBars(byMonth) {
  const max = Math.max(...byMonth);
  const chart = el("div", "months");
  chart.setAttribute("aria-hidden", "true");
  byMonth.forEach((v, k) => {
    const bar = el("i", v === max ? "peak" : null);
    bar.style.setProperty("--h", max ? v / max : 0);
    bar.style.setProperty("--i", k);
    bar.dataset.m = "JFMAMJJASOND"[k];
    chart.append(bar);
  });
  return chart;
}

// Reactions floating around the photo on the first card.
function orbit(who) {
  const ring = el("div", "orbit");
  ring.setAttribute("aria-hidden", "true");
  ring.append(avatar(who, "av-xl"), ...["👍", "💬", "🔁", "❤️", "💡", "👏"].map((e, k) => {
    const s = el("span", null, e);
    s.style.setProperty("--a", `${k * 60}deg`);
    return s;
  }));
  return ring;
}

const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const CINEMA_SEATS = 250; // whole venues only (Math.floor): never claim a bus or cinema that isn't full
const BUS_SEATS = 50;

const RARITY = { common: "⚪ Common", rare: "🔵 Rare", epic: "🟣 Epic", legendary: "🟡 Legendary" };
const BADGE_ICON = { impressions: "👁️", followers: "🤝", "engagement-rate": "💬" };

// who: { name, photo } — both optional.
export function buildCards(stats, personality, badges, who = {}) {
  const y = stats.year;
  const first = who.name?.split(/\s+/)[0];
  const cards = [];

  const hello = card("city", who, y, [
    orbit(who),
    el("p", "k", "LinkedIn Wrapped"),
    el("p", "mid", first ? `${first}'s ${y} on LinkedIn` : `Your ${y} on LinkedIn`),
    el("p", "s", "Tap or swipe to see your year."),
  ], "hello");
  cards.push(hello);

  if (stats.impressions) {
    const stadiums = Math.round(stats.impressions / STADIUM_SEATS);
    cards.push(card("stadium", who, y, [
      el("p", "k", `Impressions in ${y}`),
      counter("big", stats.impressions, fmt),
      stadiums >= 1 && emojiRow("🏟️", stadiums),
      el("p", "s", stadiums >= 1 ? `About ${fmt(stadiums)} full Wankhede Stadium${stadiums > 1 ? "s" : ""} reading your posts.` : "Every big account started here."),
    ]));
  }
  if (stats.bestMonth) {
    cards.push(card("peak", who, y, [
      el("p", "k", "Your loudest month 🔥"),
      el("p", "big", stats.bestMonth.month),
      stats.byMonth && monthBars(stats.byMonth),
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
    cards.push(card("skyline", who, y, body));
  }
  if (stats.followers?.gained) {
    const f = stats.followers;
    cards.push(card("bridge", who, y, [
      el("p", "k", "Followers gained"),
      counter("big", f.gained, (n) => `+${fmt(n)}`),
      f.gained >= BUS_SEATS && emojiRow("🚌", Math.floor(f.gained / BUS_SEATS)),
      el("p", "s", [
        f.gained >= BUS_SEATS ? `${plural(Math.floor(f.gained / BUS_SEATS), "full bus", "full buses")} of new people.` : "New people chose to hear from you.",
        f.end != null ? `You're at ${fmt(f.end)} now.` : "",
      ].join(" ").trim()),
    ]));
  }
  if (stats.engagementRate != null) {
    cards.push(card("crowd", who, y, [
      el("p", "k", "Engagement rate"),
      counter("big", stats.engagementRate, pct),
      stats.engagements >= CINEMA_SEATS && emojiRow("🍿", Math.floor(stats.engagements / CINEMA_SEATS)),
      el("p", "s", stats.engagements >= CINEMA_SEATS
        ? `${fmt(stats.engagements)} likes, comments and shares. That fills ${plural(Math.floor(stats.engagements / CINEMA_SEATS), "cinema", "cinemas")}.`
        : `${fmt(stats.engagements)} likes, comments and shares.`),
    ]));
  }
  if (stats.activeDays) {
    cards.push(card("city", who, y, [
      el("p", "k", "Days people saw your posts"),
      counter("big", stats.activeDays, fmt),
      el("p", "s", "Out of 365. Consistency shows."),
    ]));
  }
  if (personality) {
    const burst = el("div", "burst");
    burst.setAttribute("aria-hidden", "true");
    burst.append(...["✨", "🎉", "⭐", "✨", "🎊", "💫"].map((e, k) => {
      const s = el("span", null, e);
      s.style.setProperty("--a", `${k * 60 + 20}deg`);
      return s;
    }));
    cards.push(card("bridge", who, y, [
      burst,
      el("span", "tier", "Your LinkedIn personality"),
      el("p", "persona-emoji", personality.emoji),
      el("p", "mid", personality.name),
      el("p", "s", personality.line),
    ]));
  }
  for (const b of badges ?? []) {
    const medal = el("div", `medal ${b.rarity}`, BADGE_ICON[b.id] ?? "🏅");
    medal.setAttribute("aria-hidden", "true");
    const badgeCard = card("skyline", who, y, [
      medal,
      el("span", "tier", `${RARITY[b.rarity]} badge`),
      el("p", "k", b.label),
      counter("big", b.value, b.id === "engagement-rate" ? pct : fmt),
    ]);
    badgeCard.dataset.badgeId = b.id;
    cards.push(badgeCard);
  }
  cards.push(card("crowd", who, y, [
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
