import { createHandler, json } from "./http.js";

const handle = createHandler([
  {
    method: "GET",
    path: "/api/health",
    handler: () => json({ ok: true }),
  },
]);

export default { fetch: handle };
