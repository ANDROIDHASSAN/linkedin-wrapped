import { error, json, readJsonBody } from "./http.js";
import { PERCENTILE_BUCKETS, validYear } from "./domain.js";

let countsCache = new Map();

function requestedYear(request) {
  const raw = new URL(request.url).searchParams.get("year");
  return raw === null ? new Date().getUTCFullYear() : Number(raw);
}

export async function addPercentileBuckets({ request, env }) {
  const year = requestedYear(request);
  const body = await readJsonBody(request, 2048);
  if (!validYear(year) || !body || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).length !== 1 || !body.buckets
    || typeof body.buckets !== "object" || Array.isArray(body.buckets)) {
    return error("INVALID_BUCKETS", "The percentile buckets are invalid.", 400);
  }

  const entries = Object.entries(body.buckets);
  if (!entries.length || entries.length > Object.keys(PERCENTILE_BUCKETS).length) {
    return error("INVALID_BUCKETS", "The percentile buckets are invalid.", 400);
  }
  for (const [metric, bucket] of entries) {
    if (!Object.hasOwn(PERCENTILE_BUCKETS, metric) || !PERCENTILE_BUCKETS[metric].includes(bucket)) {
      return error("INVALID_BUCKETS", "The percentile buckets are invalid.", 400);
    }
  }

  const statements = entries.map(([metric, bucket]) => env.DB.prepare(`
    INSERT INTO bucket_counts (metric, bucket, n) VALUES (?, ?, 1)
    ON CONFLICT(metric, bucket) DO UPDATE SET n = n + 1
  `).bind(`percentiles:${year}:${metric}`, bucket));
  statements.push(env.DB.prepare(`
    INSERT INTO bucket_counts (metric, bucket, n) VALUES (?, 'all', 1)
    ON CONFLICT(metric, bucket) DO UPDATE SET n = n + 1
  `).bind(`percentiles:${year}:submissions`));
  await env.DB.batch(statements);
  countsCache.delete(year);
  return new Response(null, { status: 204 });
}

export async function readPercentileBuckets({ request, env }) {
  const year = requestedYear(request);
  if (!validYear(year)) return error("INVALID_YEAR", "The requested year is invalid.", 400);
  const cached = countsCache.get(year);
  if (cached && Date.now() < cached.until) return json(cached.value, 200, { "cache-control": "public, max-age=60" });

  const result = await env.DB.prepare(`
    SELECT metric, bucket, n FROM bucket_counts WHERE metric LIKE ?
  `).bind(`percentiles:${year}:%`).all();
  const metrics = {};
  let submissions = 0;
  for (const row of result.results ?? []) {
    if (row.metric === `percentiles:${year}:submissions`) {
      submissions = row.n;
      continue;
    }
    const metric = row.metric.slice(`percentiles:${year}:`.length);
    if (!Object.hasOwn(PERCENTILE_BUCKETS, metric)) continue;
    metrics[metric] ??= { total: 0, buckets: {} };
    metrics[metric].buckets[row.bucket] = row.n;
    metrics[metric].total += row.n;
  }

  const ready = submissions >= 1000;
  const value = ready ? { ready, submissions, metrics } : { ready };
  countsCache.set(year, { value, until: Date.now() + 60_000 });
  return json(value, 200, { "cache-control": "public, max-age=60" });
}

export async function pruneOldPercentiles(env, year = new Date().getUTCFullYear()) {
  return env.DB.prepare(`
    DELETE FROM bucket_counts
    WHERE metric GLOB 'percentiles:[0-9][0-9][0-9][0-9]:*'
      AND CAST(substr(metric, 13, 4) AS INTEGER) < ?
  `).bind(year).run();
}
