import { error, json, readJsonBody } from "./http.js";
import { PERSONALITIES, validYear } from "./domain.js";

const MAX_SAFE_METRIC = Number.MAX_SAFE_INTEGER;
const ALLOWED_STATS = new Set(["year", "impressions", "engagements", "engagementRate", "followers", "activeDays"]);
const PROVIDERS = Object.freeze({
  groq: {
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    secret: "GROQ_API_KEY",
    defaultModel: "openai/gpt-oss-20b",
  },
  openrouter: {
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    secret: "OPENROUTER_API_KEY",
    defaultModel: "openrouter/free",
  },
});

function finiteNonNegative(value, maximum = MAX_SAFE_METRIC) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= maximum;
}

function validStats(stats) {
  if (!stats || typeof stats !== "object" || Array.isArray(stats)
    || Object.keys(stats).some((key) => !ALLOWED_STATS.has(key))) return false;
  if (!validYear(stats.year)
    || !finiteNonNegative(stats.impressions)
    || !finiteNonNegative(stats.engagements)
    || !Number.isInteger(stats.activeDays) || stats.activeDays < 0 || stats.activeDays > 366) return false;
  if (stats.engagementRate !== undefined && stats.engagementRate !== null
    && !finiteNonNegative(stats.engagementRate, 100)) return false;
  if (stats.followers !== undefined) {
    const followers = stats.followers;
    const keys = new Set(["start", "end", "gained"]);
    if (!followers || typeof followers !== "object" || Array.isArray(followers)
      || Object.keys(followers).some((key) => !keys.has(key))) return false;
    if (Object.values(followers).some((value) => value !== null && !finiteNonNegative(value))) return false;
  }
  return true;
}

function dailyLimit(env) {
  const value = Number(env.AI_DAILY_LIMIT);
  return Number.isInteger(value) && value >= 1 && value <= 100_000 ? value : 100;
}

function promptFor(stats, personality) {
  return [
    "Write one playful LinkedIn Wrapped caption under 300 characters.",
    "Return only a JSON object with exactly one property named caption containing a string.",
    "Use a warm, upbeat voice; never mock or insult anyone.",
    "Use the personality and metrics only for context. Do not include digits, numeric claims, names, URLs, or facts not present in the input.",
    "Use at most two hashtags.",
    `Input: ${JSON.stringify({ personality, stats })}`,
  ].join("\n");
}

function parseCaption(content) {
  if (typeof content !== "string" || content.length > 2000) return null;
  let result;
  try { result = JSON.parse(content); } catch { return null; }
  if (!result || typeof result !== "object" || Array.isArray(result)
    || Object.keys(result).length !== 1 || typeof result.caption !== "string") return null;
  const caption = result.caption.trim();
  if (!caption || caption.length > 300 || /\d/.test(caption) || (caption.match(/#\w+/gu) ?? []).length > 2) return null;
  return caption;
}

async function reserveDailyCall(env, limit) {
  const today = new Date().toISOString().slice(0, 10);
  const result = await env.DB.prepare(`
    INSERT INTO ai_caption_daily_usage (day, calls) VALUES (?, 1)
    ON CONFLICT(day) DO UPDATE SET calls = calls + 1 WHERE calls < ?
  `).bind(today, limit).run();
  return Number(result.meta?.changes ?? 0) > 0;
}

export async function generateCaption({ request, env }) {
  const body = await readJsonBody(request, 2048);
  if (!body || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).length !== 2 || !Object.hasOwn(body, "stats")
    || !Object.hasOwn(body, "personality") || !validStats(body.stats)
    || !PERSONALITIES.includes(body.personality)) {
    return error("INVALID_CAPTION_REQUEST", "Send only supported numeric stats and a known personality.", 400);
  }

  const providerName = (env.AI_PROVIDER || "groq").toLowerCase();
  const provider = PROVIDERS[providerName];
  if (!provider) return error("AI_UNAVAILABLE", "AI captions are not configured.", 503);
  const apiKey = env[provider.secret];
  if (!apiKey) return error("AI_UNAVAILABLE", "AI captions are not configured.", 503);

  let reserved;
  try { reserved = await reserveDailyCall(env, dailyLimit(env)); }
  catch { return error("AI_UNAVAILABLE", "AI captions are temporarily unavailable.", 503); }
  if (!reserved) return error("BUDGET_EXCEEDED", "Today's AI caption limit has been reached.", 429);

  try {
    const response = await fetch(provider.endpoint, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: env.AI_MODEL || provider.defaultModel,
        messages: [
          { role: "system", content: "You write safe, concise social captions. Follow the requested JSON format exactly." },
          { role: "user", content: promptFor(body.stats, body.personality) },
        ],
        response_format: { type: "json_object" },
        ...(providerName === "openrouter" ? { provider: { require_parameters: true } } : {}),
        temperature: 0.7,
        max_tokens: 160,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return error("AI_UNAVAILABLE", "The caption service is temporarily unavailable.", 503);
    const result = await response.json();
    const caption = parseCaption(result?.choices?.[0]?.message?.content);
    if (!caption) return error("AI_UNAVAILABLE", "The caption service returned an unusable result.", 503);
    return json({ caption }, 200, { "cache-control": "no-store" });
  } catch {
    return error("AI_UNAVAILABLE", "The caption service is temporarily unavailable.", 503);
  }
}

export async function pruneOldCaptionUsage(env, day = new Date().toISOString().slice(0, 10)) {
  return env.DB.prepare("DELETE FROM ai_caption_daily_usage WHERE day < ?").bind(day).run();
}
