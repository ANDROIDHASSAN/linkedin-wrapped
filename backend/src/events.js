import { error, json, readJsonBody } from "./http.js";
import { PERSONALITIES, validYear } from "./domain.js";

let statsCache;
let statsCacheUntil = 0;

export async function recordWrapped({ request, env }) {
  const body = await readJsonBody(request, 2048);
  if (!body || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).length !== 2
    || !PERSONALITIES.includes(body.personality)
    || !validYear(body.year)) {
    return error("INVALID_EVENT", "The Wrapped event is invalid.", 400);
  }

  await env.DB.batch([
    env.DB.prepare("UPDATE counters SET n = n + 1 WHERE name = ?").bind("wrapped_total"),
    env.DB.prepare(`
      INSERT INTO personality_counts (id, n) VALUES (?, 1)
      ON CONFLICT(id) DO UPDATE SET n = n + 1
    `).bind(body.personality),
  ]);
  statsCache = null;
  statsCacheUntil = 0;
  return new Response(null, { status: 204 });
}

export async function readWrappedStats({ env }) {
  if (statsCache && Date.now() < statsCacheUntil) {
    return json(statsCache, 200, { "cache-control": "public, max-age=60" });
  }

  const [total, personalityRows] = await Promise.all([
    env.DB.prepare("SELECT n FROM counters WHERE name = ?").bind("wrapped_total").first(),
    env.DB.prepare("SELECT id, n FROM personality_counts ORDER BY id").all(),
  ]);
  const personalities = Object.fromEntries((personalityRows.results ?? []).map(({ id, n }) => [id, n]));
  statsCache = { total: total?.n ?? 0, personalities };
  statsCacheUntil = Date.now() + 60_000;
  return json(statsCache, 200, { "cache-control": "public, max-age=60" });
}
