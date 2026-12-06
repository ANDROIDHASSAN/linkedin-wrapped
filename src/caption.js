// stats + personality → LinkedIn post caption. Built in issue #12.
// Under 300 characters, at most 2 hashtags, and a template is used only if its numbers exist.

export const SITE = "https://linkedin-wrapped-nine.vercel.app";
const TAG_LINE = "Tag 3 people whose Wrapped you want to see 👇";

// 123456 → "123K", 1300 → "1,300"
export function short(n) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}K`;
  return n.toLocaleString("en-US");
}

export function getCaption(stats, personality, random = Math.random) {
  const who = personality ? `${personality.name} ${personality.emoji}` : null;
  const y = stats.year;
  const templates = [
    who && stats.followers?.gained && `Turns out I'm ${who}. +${short(stats.followers.gained)} followers in ${y}. What's your LinkedIn personality?`,
    who && stats.impressions && `My ${y} on LinkedIn: ${short(stats.impressions)} impressions, and apparently I'm ${who}.`,
    stats.bestMonth && `${stats.bestMonth.month} was my loudest month on LinkedIn in ${y}: ${short(stats.bestMonth.impressions)} impressions.`,
    stats.impressions && stats.engagementRate != null && `${short(stats.impressions)} impressions and a ${(stats.engagementRate * 100).toFixed(1)}% engagement rate. That was my ${y} on LinkedIn.`,
    `My ${y} on LinkedIn, wrapped.`,
  ].filter(Boolean);
  const body = templates[Math.floor(random() * templates.length)];
  return `${body}\n\n${TAG_LINE}\n\nGet yours: ${SITE}\n#LinkedInWrapped`;
}
