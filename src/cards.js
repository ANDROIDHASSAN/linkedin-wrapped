// The story cards (issue #7) and the story player (issue #6).
// Card styles live in styles.css (.card, .g-*): the same design is used on the landing page fan.
// Every card is one of a numbered set: header, body, and a spine on the right with the year and "03/12".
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

// Line icons drawn for this project (24×24, stroked in the text colour), used instead of emoji.
// pathLength=1 on every path lets the CSS draw each stroke on when the card appears.
const ICONS = {
  eye: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z", "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"],
  people: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z", "M22 21v-2a4 4 0 0 0-3-3.9", "M16 3.1a4 4 0 0 1 0 7.8"],
  chat: ["M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12Z", "M8.5 12h.01M12 12h.01M15.5 12h.01"],
  stadium: ["M3 9c0-2.2 4-4 9-4s9 1.8 9 4-4 4-9 4-9-1.8-9-4Z", "M3 9v6c0 2.2 4 4 9 4s9-1.8 9-4V9", "M7 12.4v6M12 13v6M17 12.4v6"],
  bus: ["M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2Z", "M4 11h16", "M7 17v3M17 17v3", "M8 14h.01M16 14h.01"],
  ticket: ["M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2Z", "M14 6v2M14 11v2M14 16v2"],
  flame: ["M12 22c4 0 7-2.8 7-7 0-4-2.6-6.4-4-10-2 1.5-3 3.6-3 6-1.2-.8-2.2-2-2.4-3.8C7.4 9 5 11.6 5 15c0 4.2 3 7 7 7Z", "M12 22c-1.7 0-3-1.2-3-3 0-1.6 1.2-2.8 2-4 .5 1 1 1.5 2 2 .6-.6 1-1.4 1-2.3.9 1 1 2.4 1 3.3 0 2.4-1.3 4-3 4Z"],
  magnet: ["M5 4h4v7a3 3 0 0 0 6 0V4h4v7a7 7 0 0 1-14 0Z", "M5 8h4M15 8h4"],
  rocket: ["M12 2c3 2.2 5 6 5 10l-2 4H9l-2-4c0-4 2-7.8 5-10Z", "M13.5 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z", "M8.6 15.2 5 18.5l1.5-5.4M15.4 15.2l3.6 3.3-1.5-5.4", "M10.5 19h3L12 22Z"],
  cog: ["M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z", "M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"],
  eyes: ["M11 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z", "M21 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z", "M8 12.5h.01M18 12.5h.01"],
  bricks: ["M3 5h18v14H3Z", "M3 9.7h18M3 14.3h18", "M9 5v4.7M15 9.7v4.6M9 14.3V19"],
  spark: ["M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2Z"],
  globe: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z", "M3 12h18M12 3c2.5 2.5 3.6 5.6 3.6 9s-1.1 6.5-3.6 9c-2.5-2.5-3.6-5.6-3.6-9S9.5 5.5 12 3Z"],
};
const SVG = "http://www.w3.org/2000/svg";
function icon(name, cls = "ico") {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  for (const d of ICONS[name] ?? ICONS.spark) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    p.setAttribute("pathLength", "1");
    svg.append(p);
  }
  return svg;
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
// --len lets the CSS shrink long numbers so 1,234,567 still fits on one line.
function counter(cls, value, format) {
  const node = el("p", cls, format(value));
  node.dataset.to = value;
  node.dataset.final = node.textContent;
  node.style.setProperty("--len", node.textContent.length);
  node.countFormat = format;
  return node;
}

// label: what the card is about, shown under the name ("Impressions").
function card(material, who, year, label, body, extraClass = "") {
  const article = el("article", `card story-card ${material} ${extraClass}`.trim());
  const inner = el("div", "card-in");
  const top = el("header", "card-top");
  const name = el("span", "who");
  name.append(el("b", null, who.name ?? "LinkedIn Wrapped"), el("small", null, label));
  top.append(avatar(who), name);
  const content = el("div", "card-body");
  content.append(...body.filter(Boolean));
  [...content.children].forEach((c, k) => c.style.setProperty("--n", k)); // stagger for the entrance
  inner.append(top, content, el("p", "foot", SITE));

  const spine = el("div", "spine");
  spine.setAttribute("aria-hidden", "true");
  const title = el("p", "spine-t");
  title.append(el("b", null, year), " Wrapped");
  spine.append(title, el("p", "spine-n")); // "03/12" is filled in once all cards exist
  article.append(inner, spine);
  // A named group, not role="img": screen readers still read the text inside (and can reach the
  // "Open on LinkedIn" link), and skip the decorative icons.
  article.setAttribute("role", "group");
  article.setAttribute("aria-label", `${who.name ?? "Your"} Wrapped ${year}: ${label}`);
  return article;
}

// "12× Wankhede Stadiums, full": a comparison that makes a big number feel real.
function chip(ico, times, what) {
  const node = el("p", "chip");
  node.append(icon(ico), el("b", null, `${fmt(times)}×`), el("span", null, what));
  return node;
}

// A foil coin with a line icon in it (personality, badges).
function coin(name, extra = "") {
  const node = el("div", `coin ${extra}`.trim());
  node.setAttribute("aria-hidden", "true");
  node.append(icon(name));
  return node;
}

// 12 bars, one per month; the loudest one is lit in the card's accent colour.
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

// 365 dots, `days` of them lit, spread evenly. The export has a count, not dates, so it's a ratio.
function yearDots(days) {
  const n = Math.min(days, 365);
  const grid = el("div", "dots");
  grid.setAttribute("aria-hidden", "true");
  for (let k = 0; k < 365; k++) {
    const dot = el("i", Math.floor(((k + 1) * n) / 365) > Math.floor((k * n) / 365) ? "on" : null);
    dot.style.setProperty("--i", k);
    grid.append(dot);
  }
  return grid;
}

const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const CINEMA_SEATS = 250; // whole venues only (Math.floor): never claim a bus or cinema that isn't full
const BUS_SEATS = 50;

const RARITY = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };
const RARITY_BG = { common: "g-silver", rare: "g-ice", epic: "g-violet", legendary: "g-gold" };
const BADGE_ICON = { impressions: "eye", followers: "people", "engagement-rate": "chat" };
const PERSONA_ICON = { "viral-villain": "flame", "engagement-magnet": "magnet", "rising-star": "rocket", "consistency-machine": "cog", "silent-lurker": "eyes", "steady-builder": "bricks",
  "aura-999": "spark", mogger: "stadium", "aura-farmer": "people", "main-character": "ticket", rizzler: "chat", "delulu-poster": "eye", "lowkey-goated": "globe" };

// who: { name, photo } — both optional.
export function buildCards(stats, personality, badges, who = {}) {
  const y = stats.year;
  const first = who.name?.split(/\s+/)[0];
  const cards = [];

  // The first card is the pack itself: foil, crimped at both ends, "#1–12" on the bottom line.
  const meta = el("p", "pack-meta");
  meta.append(el("span", null, "Story card pack"), el("span", "pack-n"));
  cards.push(card("g-blush", who, y, "LinkedIn Wrapped", [
    icon("spark", "ico pack-spark"),
    el("p", "mid title", first ? `${first}'s ${y} on LinkedIn` : `Your ${y} on LinkedIn`),
    el("p", "s", "Tap or swipe to open your cards."),
    meta,
  ], "hello pack"));

  if (stats.impressions) {
    const stadiums = Math.floor(stats.impressions / STADIUM_SEATS);
    cards.push(card("g-night", who, y, "Impressions", [
      el("p", "k", "People saw your posts"),
      counter("big", stats.impressions, fmt),
      stadiums >= 1 && chip("stadium", stadiums, `Wankhede Stadium${stadiums > 1 ? "s" : ""}, full`),
      el("p", "s", stadiums >= 1 ? `Times your posts were seen in ${y}.` : "Every big account started here."),
    ]));
  }
  if (stats.bestMonth) {
    cards.push(card("g-sun", who, y, "Loudest month", [
      el("p", "k", "Your loudest month was"),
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
    const when = el("span");
    const small = el("small", null, `${date} · `);
    small.append(icon("globe", "ico ico-inline"));
    when.append(el("b", null, who.name ?? "You"), small);
    head.append(avatar(who), when);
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
    post.append(head, lines, stats2, el("span", "sticker", "#1"));
    const body = [el("p", "k", "The post that travelled furthest"), post];
    if (/^https:\/\/www\.linkedin\.com\//.test(p.url)) {
      const open = el("a", "post-open", "Open on LinkedIn ↗");
      open.href = p.url;
      open.target = "_blank";
      open.rel = "noopener";
      open.addEventListener("pointerup", (e) => e.stopPropagation()); // a tap on the link isn't "next card"
      body.push(open);
    }
    cards.push(card("g-paper", who, y, "Top post", body));
  }
  if (stats.followers?.gained) {
    const f = stats.followers;
    const buses = Math.floor(f.gained / BUS_SEATS);
    cards.push(card("g-blue", who, y, "Followers", [
      el("p", "k", "New people chose to hear from you"),
      counter("big", f.gained, (n) => `+${fmt(n)}`),
      buses >= 1 && chip("bus", buses, `full bus${buses > 1 ? "es" : ""} of them`),
      f.end != null && el("p", "s", `You're at ${fmt(f.end)} followers now.`),
    ]));
  }
  if (stats.engagementRate != null) {
    const cinemas = Math.floor(stats.engagements / CINEMA_SEATS);
    cards.push(card("g-pink", who, y, "Engagement", [
      el("p", "k", "Your engagement rate"),
      counter("big", stats.engagementRate, pct),
      cinemas >= 1 && chip("ticket", cinemas, `cinema${cinemas > 1 ? "s" : ""} full of reactions`),
      el("p", "s", `${plural(stats.engagements, "like, comment or share", "likes, comments and shares")}.`),
    ]));
  }
  if (stats.activeDays) {
    const row = el("div", "big-row");
    row.append(counter("big", stats.activeDays, fmt), el("span", "of", "/365"));
    cards.push(card("g-lilac", who, y, "Active days", [
      el("p", "k", "Days people saw your posts"),
      row,
      yearDots(stats.activeDays),
      el("p", "s", "Consistency shows."),
    ]));
  }
  if (personality) {
    cards.push(card("g-ice", who, y, "Personality", [
      coin(PERSONA_ICON[personality.id], "persona-coin"),
      el("span", "tier", "Your LinkedIn personality"),
      el("p", "mid", personality.name),
      el("p", "s", personality.line),
    ]));
  }
  for (const b of badges ?? []) {
    cards.push(card(RARITY_BG[b.rarity] ?? "g-silver", who, y, `${RARITY[b.rarity]} badge`, [
      coin(BADGE_ICON[b.id], `medal ${b.rarity}`),
      el("span", "tier", `${RARITY[b.rarity]} badge`),
      el("p", "k", b.label),
      counter("big", b.value, b.id === "engagement-rate" ? pct : fmt),
    ]));
  }
  cards.push(card("g-night", who, y, "The end", [
    el("p", "k", `That was your ${y}`),
    el("p", "mid", "Tag 3 people whose Wrapped you want to see."),
    el("p", "s", "Tap Share to post your favourite card."),
  ], "outro"));

  const total = String(cards.length).padStart(2, "0");
  cards.forEach((c, k) => { c.querySelector(".spine-n").textContent = `${String(k + 1).padStart(2, "0")}/${total}`; });
  cards[0].querySelector(".pack-n").textContent = `#1–${cards.length}`;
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
  // Foil cards catch the light where the pointer is (--mx/--my, 0..1), like tilting a real card.
  stage.addEventListener("pointermove", (e) => {
    const { left, top, width, height } = stage.getBoundingClientRect();
    cards[i].style.setProperty("--mx", ((e.clientX - left) / width).toFixed(3));
    cards[i].style.setProperty("--my", ((e.clientY - top) / height).toFixed(3));
  });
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
