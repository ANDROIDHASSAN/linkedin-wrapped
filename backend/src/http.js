const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });
}

export function error(code, message, status = 400) {
  return json({ error: { code, message } }, status);
}

export async function readJsonBody(request, maxBytes = 4096) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return null;

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export async function rateLimit(request, env, bindingName, routeName) {
  const binding = env[bindingName];
  if (!binding || typeof binding.limit !== "function") {
    return error("RATE_LIMIT_UNAVAILABLE", "This request cannot be processed right now.", 503);
  }

  // Cloudflare supplies this header at the edge. Keep it only in the rate-limit key;
  // never persist it or include it in logs or responses.
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  try {
    const { success } = await binding.limit({ key: `${routeName}:${ip}` });
    return success ? null : error("RATE_LIMITED", "Slow down a little 🙂", 429);
  } catch {
    return error("RATE_LIMIT_UNAVAILABLE", "This request cannot be processed right now.", 503);
  }
}

function splitPath(pathname) {
  return pathname.split("/").filter(Boolean);
}

function matchPath(pattern, pathname) {
  const expected = splitPath(pattern);
  const actual = splitPath(pathname);
  if (expected.length !== actual.length) return null;

  const params = {};
  for (let i = 0; i < expected.length; i++) {
    if (expected[i].startsWith(":")) {
      try {
        params[expected[i].slice(1)] = decodeURIComponent(actual[i]);
      } catch {
        return null;
      }
    } else if (expected[i] !== actual[i]) {
      return null;
    }
  }
  return params;
}

export function createRouter(routes) {
  for (const route of routes) {
    if (WRITE_METHODS.has(route.method.toUpperCase()) && !route.rateLimit) {
      throw new Error(`Write route ${route.method} ${route.path} must declare a rate-limit binding.`);
    }
  }

  return async function routeRequest(request, env) {
    const { pathname } = new URL(request.url);
    const method = request.method.toUpperCase();

    for (const route of routes) {
      if (route.method.toUpperCase() !== method) continue;
      const params = matchPath(route.path, pathname);
      if (params === null) continue;

      if (route.rateLimit) {
        const limited = await rateLimit(request, env, route.rateLimit, route.rateLimitKey ?? route.path);
        if (limited) return limited;
      }

      try {
        return await route.handler({ request, env, params });
      } catch {
        return error("INTERNAL", "An unexpected error occurred.", 500);
      }
    }

    return error("NOT_FOUND", "The requested route was not found.", 404);
  };
}

function allowedOriginSet(value) {
  return new Set((value ?? "").split(",").map((origin) => origin.trim()).filter(Boolean));
}

function withCors(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  headers.set("access-control-allow-headers", "Content-Type, X-Delete-Token, Authorization");
  headers.set("access-control-max-age", "86400");
  const vary = headers.get("vary");
  if (!vary) headers.set("vary", "Origin");
  else if (!vary.split(",").some((value) => value.trim().toLowerCase() === "origin")) {
    headers.set("vary", `${vary}, Origin`);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function createHandler(routes) {
  const routeRequest = createRouter(routes);
  return async function handle(request, env) {
    const requestOrigin = request.headers.get("Origin");
    const origin = requestOrigin && allowedOriginSet(env.ALLOWED_ORIGINS).has(requestOrigin)
      ? requestOrigin
      : null;

    if (request.method.toUpperCase() === "OPTIONS") {
      const preflight = new Response(null, { status: 204, headers: { "vary": "Origin" } });
      return withCors(preflight, origin);
    }

    const response = await routeRequest(request, env);
    return withCors(response, origin);
  };
}
