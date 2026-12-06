import { createHandler, json } from "./http.js";
import { recordWrapped, readWrappedStats } from "./events.js";
import { addPercentileBuckets, pruneOldPercentiles, readPercentileBuckets } from "./percentiles.js";
import { createShare, deleteShare, pruneExpiredShares, readShareImage, readSharePage } from "./share.js";
import { generateCaption, pruneOldCaptionUsage } from "./caption.js";

const handle = createHandler([
  {
    method: "GET",
    path: "/api/health",
    handler: () => json({ ok: true }),
  },
  { method: "POST", path: "/api/events/wrapped", rateLimit: "EVENT_RATE_LIMITER", handler: recordWrapped },
  { method: "GET", path: "/api/stats", handler: readWrappedStats },
  { method: "POST", path: "/api/percentiles", rateLimit: "PERCENTILE_RATE_LIMITER", handler: addPercentileBuckets },
  { method: "GET", path: "/api/percentiles", handler: readPercentileBuckets },
  { method: "POST", path: "/api/caption", rateLimit: "CAPTION_RATE_LIMITER", handler: generateCaption },
  { method: "POST", path: "/api/share", rateLimit: "SHARE_RATE_LIMITER", handler: createShare },
  { method: "GET", path: "/c/:id/image.png", handler: readShareImage },
  { method: "GET", path: "/c/:id", handler: readSharePage },
  { method: "DELETE", path: "/api/share/:id", rateLimit: "SHARE_RATE_LIMITER", handler: deleteShare },
]);

export default {
  fetch: handle,
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(Promise.all([pruneExpiredShares(env), pruneOldPercentiles(env), pruneOldCaptionUsage(env)]));
  },
};
