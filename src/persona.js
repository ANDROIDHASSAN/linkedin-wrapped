// stats → personality (issue #8) and badges (issue #9). Rules: docs/ARCHITECTURE.md → section 6.
// A rule whose field is null is a "no". Never a percentile: we have no data about other people.

const PERSONALITIES = {
  "aura-999": { name: "The Aura 999", emoji: "💫", line: "A million people saw you this year. Your aura is not farmed, it's inherited." },
  "mogger": { name: "The Mogger", emoji: "🗿", line: "One in ten people who saw you hit the button. You didn't post, you mogged." },
  "aura-farmer": { name: "The Aura Farmer", emoji: "🌾", line: "A thousand new followers. You planted posts and harvested aura." },
  "main-character": { name: "The Main Character", emoji: "🎬", line: "Half your year happened in one month. That was your arc." },
  "rizzler": { name: "The Rizzler", emoji: "😏", line: "Thousands of likes and comments. The feed can't stop replying to you." },
  "delulu-poster": { name: "The Delulu Poster", emoji: "🦄", line: "Posting like you're famous before you're famous. Delulu is the solulu." },
  "lowkey-goated": { name: "The Lowkey Goated", emoji: "🐐", line: "Small crowd, loud love. The people who find you actually stay." },
  "viral-villain": { name: "The Viral Villain", emoji: "🦹", line: "One post did the heavy lifting. The rest of your posts are still recovering." },
  "engagement-magnet": { name: "The Engagement Magnet", emoji: "🧲", line: "People don't just scroll past you. They stop, react and argue in your comments." },
  "rising-star": { name: "The Rising Star", emoji: "🚀", line: "Your audience grew faster than your coffee bill." },
  "consistency-machine": { name: "The Consistency Machine", emoji: "⚙️", line: "Showing up is a skill, and you have it on autopilot." },
  "silent-lurker": { name: "The Silent Lurker", emoji: "👀", line: "You read everything and post nothing. Next year is your year." },
  "steady-builder": { name: "The Steady Builder", emoji: "🧱", line: "No overnight fame, just brick after brick. That's how it lasts." },
};

// Follower growth as a share of where you started. The export has no "start" count, so it's
// estimated as end − gained. Unfollows aren't in the export, so this can only overstate the start
// a little (making the 50% rule a bit harder, never easier).
function followerGrowth(f) {
  if (!f?.gained || f.end == null) return null;
  const start = f.start ?? f.end - f.gained;
  return start > 0 ? f.gained / start : null;
}

export function getPersonality(stats) {
  const pick = (id) => ({ id, ...PERSONALITIES[id] });
  if (stats.impressions >= 1_000_000) return pick("aura-999");
  if (stats.topPost?.impressions && stats.impressions && stats.topPost.impressions >= 0.4 * stats.impressions) return pick("viral-villain");
  if (stats.engagementRate != null && stats.engagementRate >= 0.1) return pick("mogger");
  if (stats.engagementRate != null && stats.engagementRate >= 0.05) return pick("engagement-magnet");
  if ((stats.followers?.gained ?? 0) >= 1000) return pick("aura-farmer");
  if ((followerGrowth(stats.followers) ?? 0) >= 0.5) return pick("rising-star");
  if (stats.bestMonth?.impressions && stats.impressions >= 1000 && stats.bestMonth.impressions >= 0.5 * stats.impressions) return pick("main-character");
  if (stats.activeDays >= 200) return pick("consistency-machine");
  if (stats.engagements >= 5000) return pick("rizzler");
  if (stats.activeDays >= 100 && stats.impressions < 5000) return pick("delulu-poster");
  if (stats.impressions < 1000) return pick("silent-lurker");
  if (stats.engagementRate != null && stats.engagementRate >= 0.03 && stats.impressions < 10000) return pick("lowkey-goated");
  return pick("steady-builder");
}

function rarity(value, [rare, epic, legendary]) {
  if (value >= legendary) return "legendary";
  if (value >= epic) return "epic";
  if (value >= rare) return "rare";
  return "common";
}

export function getBadges(stats) {
  const badges = [];
  if (stats.impressions != null) {
    badges.push({ id: "impressions", label: "Impressions", value: stats.impressions, rarity: rarity(stats.impressions, [5000, 50000, 500000]) });
  }
  if (stats.followers?.gained != null) {
    badges.push({ id: "followers", label: "Followers gained", value: stats.followers.gained, rarity: rarity(stats.followers.gained, [100, 1000, 10000]) });
  }
  if (stats.engagementRate != null) {
    badges.push({ id: "engagement-rate", label: "Engagement rate", value: stats.engagementRate, rarity: rarity(stats.engagementRate, [0.02, 0.04, 0.08]) });
  }
  return badges;
}
