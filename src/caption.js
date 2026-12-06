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

// Line 1 is the hook: it's all the feed shows before "…more", so it's short and says what this is.
// Then the numbers, one per line, so they read at a glance. Simple beats clever: people share what
// they can read in two seconds.
export function getCaption(stats, personality, random = Math.random) {
  const who = personality ? `${personality.name} ${personality.emoji}` : null;
  const y = stats.year;
  const f = stats.followers?.gained;
  const lines = [
    stats.impressions && `${short(stats.impressions)} impressions`,
    f && `+${short(f)} followers`,
    stats.bestMonth && `Loudest month: ${stats.bestMonth.month}`,
  ].filter(Boolean).slice(0, 2).join("\n");
  const templates = [
    `Here's my LinkedIn Wrapped ${y}.${lines ? `\n\n${lines}` : ""}${who ? `\n\nAnd apparently I'm ${who}` : ""}`,
    who && `Turns out I'm ${who} on LinkedIn.${lines ? `\n\nMy ${y}:\n${lines}` : ""}`,
    stats.impressions && `${short(stats.impressions)} impressions in ${y}. I did not see that coming.${f ? `\n\n+${short(f)} followers too.` : ""}`,
    `LinkedIn doesn't do a Wrapped. So here's mine for ${y}.${lines ? `\n\n${lines}` : ""}`,
  ].filter(Boolean);
  const body = templates[Math.floor(random() * templates.length)];
  return `${body}\n\n${TAG_LINE}\n#LinkedInWrapped\n\nMake yours 👇\n${SITE}`; // link last: easy to find and tap
}
