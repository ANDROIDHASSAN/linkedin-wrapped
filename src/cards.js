// The story cards (issue #7) and the story player (issue #6).
// Cards reuse the landing page's card colours (.card .c-blue / .c-pink / ...) at full size.

const fmt = (n) => n.toLocaleString(); // viewer's own format: 300,223 or 3,00,223
const STADIUM_SEATS = 33000; // Wankhede Stadium, Mumbai. More comparisons: issue #19.

// One card: colour class + optional tag, kicker, big text, small line. Text only via textContent.
function card(colour, { tag, kicker, big, mid, small }) {
  const el = document.createElement("article");
  el.className = `card story-card ${colour}`;
  const add = (cls, text, tagName = "p") => {
    if (text == null) return;
    const node = document.createElement(tagName);
    node.className = cls;
    node.textContent = text;
    el.append(node);
  };
  add("tier", tag, "span");
  add("k", kicker);
  add("big", big);
  add("mid", mid);
  add("s", small);
  add("foot", "linkedin-wrapped-nine.vercel.app"); // shows on the shared PNG too (#10)
  return el;
}

const RARITY = { common: "⚪ Common", rare: "🔵 Rare", epic: "🟣 Epic", legendary: "🟡 Legendary" };
const RARITY_COLOUR = { common: "c-white", rare: "c-blue", epic: "c-night", legendary: "c-pink" };
const badgeValue = (b) => (b.id === "engagement-rate" ? `${(b.value * 100).toFixed(1)}%` : fmt(b.value));

export function buildCards(stats, personality, badges) {
  const cards = [card("c-blue", { kicker: "LinkedIn Wrapped", mid: `Your ${stats.year} on LinkedIn`, small: "Tap or swipe to see your year." })];

  if (stats.impressions) {
    const stadiums = Math.round(stats.impressions / STADIUM_SEATS);
    cards.push(card("c-night", {
      kicker: `Impressions in ${stats.year}`,
      big: fmt(stats.impressions),
      small: stadiums >= 1 ? `About ${fmt(stadiums)} full Wankhede Stadium${stadiums > 1 ? "s" : ""} reading your posts.` : "Every big account started here.",
    }));
  }
  if (stats.bestMonth) {
    cards.push(card("c-pink", { kicker: "Your loudest month", big: stats.bestMonth.month, small: `${fmt(stats.bestMonth.impressions)} impressions in one month.` }));
  }
  if (stats.topPost) {
    const p = stats.topPost;
    const date = new Date(p.date + "T00:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "long", timeZone: "UTC" });
    cards.push(card("c-white", {
      kicker: "Your top post",
      big: fmt(p.impressions),
      small: `impressions, posted ${date}${p.engagements != null ? ` · ${fmt(p.engagements)} engagements` : ""}.`,
    }));
  }
  if (stats.followers?.gained) {
    const f = stats.followers;
    cards.push(card("c-blue", {
      kicker: "Followers gained",
      big: `+${fmt(f.gained)}`,
      small: f.end != null ? `You're at ${fmt(f.end)} followers now.` : "New people chose to hear from you.",
    }));
  }
  if (stats.engagementRate != null) {
    cards.push(card("c-blush", {
      kicker: "Engagement rate",
      big: `${(stats.engagementRate * 100).toFixed(1)}%`,
      small: `${fmt(stats.engagements)} likes, comments and shares.`,
    }));
  }
  if (stats.activeDays) {
    cards.push(card("c-pink", { kicker: "Days people saw your posts", big: fmt(stats.activeDays), small: "Out of 365. Consistency shows." }));
  }
  if (personality) cards.push(card("c-blush", { tag: "You are", mid: `${personality.emoji} ${personality.name}`, small: personality.line }));
  for (const b of badges ?? []) cards.push(card(RARITY_COLOUR[b.rarity], { tag: `${RARITY[b.rarity]} badge`, kicker: b.label, big: badgeValue(b) }));

  cards.push(card("c-night", { kicker: `That was your ${stats.year}`, mid: "Tag 3 people whose Wrapped you want to see.", small: "Tap Share to post your favourite card." }));
  return cards;
}

// Full-screen player: tap right 2/3 = next, left 1/3 = back, arrow keys, swipe, Esc closes.
export function startPlayer(container, cards, onClose = () => {}) {
  let i = 0;
  const bars = document.createElement("div");
  bars.className = "bars story-bars";
  bars.setAttribute("aria-hidden", "true");
  bars.append(...cards.map(() => document.createElement("i")));

  const close = document.createElement("button");
  close.className = "story-close";
  close.type = "button";
  close.setAttribute("aria-label", "Close story");
  close.textContent = "✕";

  const stage = document.createElement("div");
  stage.className = "story-stage";
  stage.append(...cards);
  container.replaceChildren(stage, bars, close); // the page can append more controls (Share) after this
  container.tabIndex = -1;
  container.focus();

  const show = (n) => {
    i = Math.max(0, Math.min(cards.length - 1, n)); // no looping past the last card
    cards.forEach((c, k) => c.classList.toggle("active", k === i));
    [...bars.children].forEach((b, k) => b.classList.toggle("on", k <= i));
    container.setAttribute("aria-label", `Card ${i + 1} of ${cards.length}`);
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
