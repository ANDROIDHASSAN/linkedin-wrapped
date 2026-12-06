import { createHandler, json } from "./http.js";
import { createShare, sharePage, shareImage, deleteShare } from "./share.js";

const handle = createHandler([
  {
    method: "GET",
    path: "/api/health",
    handler: () => json({ ok: true }),
  },
  // Share links (#35): docs/ARCHITECTURE.md → "Share link flow".
  { method: "POST", path: "/api/share", rateLimit: "SHARE_RATE_LIMITER", handler: createShare },
  { method: "DELETE", path: "/api/share/:id", rateLimit: "SHARE_RATE_LIMITER", handler: deleteShare },
  { method: "GET", path: "/c/:id", handler: sharePage },
  { method: "GET", path: "/c/:id/image.jpg", handler: shareImage },
]);

export default { fetch: handle };
