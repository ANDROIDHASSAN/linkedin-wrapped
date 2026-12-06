// Raw rows → stats object (shape: docs/ARCHITECTURE.md). Built in issue #5.
// `raw` comes from parseExport(): { SHEET: [[cell, cell, ...], ...] }. Sheet layouts: fixtures/sample-export.js.
// Rule: if the export doesn't have a number, return null. Never guess.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const isDate = (v) => v instanceof Date && !Number.isNaN(v.getTime());
const label = (v) => String(v ?? "").trim().toLowerCase();

// Rows after the header row whose first cell is `first` (e.g. "date"), or [] if there is none.
function tableAfter(rows = [], first) {
  const at = rows.findIndex((r) => label(r[0]) === first);
  return at === -1 ? [] : rows.slice(at + 1);
}

function inYear(rows, year) {
  return rows.filter((r) => isDate(r[0]) && r[0].getUTCFullYear() === year);
}

const num = (v) => (typeof v === "number" ? v : 0);

function topPost(rows = [], year) {
  const headerAt = rows.findIndex((r) => label(r[0]) === "post url");
  if (headerAt === -1) return null;
  const header = rows[headerAt].map(label);
  // Two tables side by side: [url, date, engagements] and [url, date, impressions].
  const imp = header.indexOf("impressions");
  const eng = header.indexOf("engagements");
  if (imp < 2) return null;
  const body = rows.slice(headerAt + 1);

  let best = null;
  for (const r of body) {
    const [url, date, impressions] = [r[imp - 2], r[imp - 1], r[imp]];
    if (typeof url !== "string" || !isDate(date) || date.getUTCFullYear() !== year || typeof impressions !== "number") continue;
    if (!best || impressions > best.impressions) best = { url, date: date.toISOString().slice(0, 10), impressions, engagements: null };
  }
  // Engagements come from the other table; the post may not be in its top 50, then it stays null.
  if (best && eng >= 2) {
    const match = body.find((r) => r[eng - 2] === best.url);
    if (match && typeof match[eng] === "number") best.engagements = match[eng];
  }
  return best;
}

function followers(rows = [], year) {
  const total = rows.find((r) => label(r[0]).startsWith("total followers on"));
  const asOf = total && /(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(total[0]).trim());
  const days = inYear(tableAfter(rows, "date"), year);
  if (!days.length && !total) return null;
  const gained = days.length ? days.reduce((s, r) => s + num(r[1]), 0) : null;
  // The export only gives today's total, so `end` is known only when "today" is inside `year`.
  // `start` would be end − (new − lost), but lost followers aren't in the export, so it stays null.
  const end = total && asOf && +asOf[3] === year && typeof total[1] === "number" ? total[1] : null;
  return { start: null, end, gained };
}

export function computeStats(raw, year) {
  const days = inYear(tableAfter(raw.ENGAGEMENT, "date"), year);
  const impressions = days.reduce((s, r) => s + num(r[1]), 0);
  const engagements = days.reduce((s, r) => s + num(r[2]), 0);

  const byMonth = new Array(12).fill(0);
  for (const r of days) byMonth[r[0].getUTCMonth()] += num(r[1]);
  const best = byMonth.indexOf(Math.max(...byMonth));

  return {
    year,
    impressions,
    engagements,
    engagementRate: impressions ? engagements / impressions : null,
    bestMonth: impressions ? { month: MONTHS[best], impressions: byMonth[best] } : null,
    byMonth, // impressions per month, Jan..Dec
    topPost: topPost(raw["TOP POSTS"], year),
    followers: followers(raw.FOLLOWERS, year),
    activeDays: days.filter((r) => num(r[1]) > 0).length,
  };
}

// Send only coarse categories for opt-in comparisons; never send raw analytics values.
export function percentileBuckets(stats) {
  const bucket = (value, limits, labels) => {
    if (value == null || !Number.isFinite(value)) return null;
    const index = limits.findIndex((limit) => value < limit);
    return labels[index === -1 ? labels.length - 1 : index];
  };
  return Object.fromEntries([
    ["impressions", bucket(stats.impressions, [5000, 50000, 500000], ["under-5k", "5k-50k", "50k-500k", "500k-plus"])],
    ["followers", bucket(stats.followers?.gained, [100, 1000, 10000], ["under-100", "100-1k", "1k-10k", "10k-plus"])],
    ["engagementRate", bucket(stats.engagementRate, [0.02, 0.04, 0.08], ["under-2pct", "2-4pct", "4-8pct", "8pct-plus"])],
  ].filter(([, value]) => value));
}
