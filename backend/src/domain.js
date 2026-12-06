export const PERSONALITIES = Object.freeze([
  "viral-villain",
  "engagement-magnet",
  "rising-star",
  "consistency-machine",
  "silent-lurker",
  "steady-builder",
]);

export const PERSONALITY_NAMES = Object.freeze({
  "viral-villain": "The Viral Villain",
  "engagement-magnet": "The Engagement Magnet",
  "rising-star": "The Rising Star",
  "consistency-machine": "The Consistency Machine",
  "silent-lurker": "The Silent Lurker",
  "steady-builder": "The Steady Builder",
});

export const PERCENTILE_BUCKETS = Object.freeze({
  impressions: ["under-5k", "5k-50k", "50k-500k", "500k-plus"],
  followers: ["under-100", "100-1k", "1k-10k", "10k-plus"],
  engagementRate: ["under-2pct", "2-4pct", "4-8pct", "8pct-plus"],
});

export function validYear(year) {
  const current = new Date().getUTCFullYear();
  return Number.isInteger(year) && year >= 2000 && year <= current + 1;
}
