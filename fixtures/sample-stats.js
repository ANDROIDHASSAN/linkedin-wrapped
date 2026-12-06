// Fake stats for building UI before the parser (#4) and stats (#5) exist.
// Shape must match docs/ARCHITECTURE.md → "The stats object".
export const SAMPLE_STATS = {
  year: 2026,
  impressions: 123456,
  engagements: 4567,
  engagementRate: 0.037,
  bestMonth: { month: "Mar", impressions: 34000 },
  byMonth: [4000, 9000, 34000, 12000, 8000, 6000, 7000, 9000, 11000, 8000, 6456, 9000],
  topPost: { url: "https://example.com/post/1", date: "2026-03-14", impressions: 41000, engagements: 1200 },
  followers: { start: 800, end: 2100, gained: 1300 },
  activeDays: 140,
};
