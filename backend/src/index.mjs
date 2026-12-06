const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const STATE_COOKIE = "__Host-li_oauth_state";
const STATE_MAX_AGE = 600;

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  },
};

export async function handleRequest(request, env, fetchImpl = fetch) {
  const url = new URL(request.url);

  if (request.method === "GET" && url.pathname === "/health") {
    return jsonResponse({ ok: true });
  }

  if (request.method !== "GET") {
    return jsonResponse({ error: { code: "METHOD_NOT_ALLOWED" } }, 405, { Allow: "GET" });
  }

  if (url.pathname === "/oauth/start") {
    return startOAuth(request, env);
  }

  if (url.pathname === "/oauth/callback") {
    return finishOAuth(request, env, fetchImpl);
  }

  return jsonResponse({ error: { code: "NOT_FOUND" } }, 404);
}

function getConfig(env, requestUrl) {
  const clientId = env?.LINKEDIN_CLIENT_ID?.trim();
  const clientSecret = env?.LINKEDIN_CLIENT_SECRET?.trim();
  const appOriginValue = env?.APP_ORIGIN?.trim();
  const redirectUriValue = env?.LINKEDIN_REDIRECT_URI?.trim();

  if (!clientId || !clientSecret || !appOriginValue || !redirectUriValue) {
    return null;
  }

  let appOrigin;
  let appUrl;
  let redirectUri;
  let workerOrigin;
  try {
    appUrl = new URL(appOriginValue);
    redirectUri = new URL(redirectUriValue);
    workerOrigin = new URL(requestUrl).origin;
    appOrigin = appUrl.origin;
    if (appUrl.href !== `${appOrigin}/`) return null;
  } catch {
    return null;
  }

  const isLocalApp = appUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(appUrl.hostname);
  if (appUrl.protocol !== "https:" && !isLocalApp) return null;
  if (redirectUri.username || redirectUri.password) return null;
  if (redirectUri.protocol !== "https:" || redirectUri.origin !== workerOrigin) return null;
  if (redirectUri.pathname !== "/oauth/callback" || redirectUri.search || redirectUri.hash) return null;

  return { clientId, clientSecret, appOrigin, redirectUri: redirectUri.href };
}

function startOAuth(request, env) {
  const config = getConfig(env, request.url);
  if (!config) {
    return jsonResponse({ error: { code: "OAUTH_NOT_CONFIGURED" } }, 503);
  }

  const state = randomHex(32);
  const authorization = new URL(AUTHORIZE_URL);
  authorization.searchParams.set("response_type", "code");
  authorization.searchParams.set("client_id", config.clientId);
  authorization.searchParams.set("redirect_uri", config.redirectUri);
  authorization.searchParams.set("scope", "openid profile");
  authorization.searchParams.set("state", state);

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorization.href,
      "Set-Cookie": `${STATE_COOKIE}=${state}; Max-Age=${STATE_MAX_AGE}; Path=/; Secure; HttpOnly; SameSite=Lax`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function finishOAuth(request, env, fetchImpl) {
  const config = getConfig(env, request.url);
  if (!config) {
    return jsonResponse({ error: { code: "OAUTH_NOT_CONFIGURED" } }, 503);
  }

  const url = new URL(request.url);
  const clearCookie = `${STATE_COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax`;
  const state = url.searchParams.get("state");
  const cookieState = readCookie(request.headers.get("Cookie"), STATE_COOKIE);

  if (!state || !cookieState || !constantTimeEqual(state, cookieState)) {
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "STATE_INVALID" }, 400, clearCookie);
  }

  if (url.searchParams.has("error")) {
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "ACCESS_DENIED" }, 200, clearCookie);
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "AUTHORIZATION_CODE_MISSING" }, 400, clearCookie);
  }

  let tokenResponse;
  try {
    tokenResponse = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: config.redirectUri,
        client_id: config.clientId,
        client_secret: config.clientSecret,
      }),
    });
  } catch {
    console.error("LinkedIn token exchange request failed");
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "TOKEN_EXCHANGE_FAILED" }, 200, clearCookie);
  }

  if (!tokenResponse.ok) {
    console.error("LinkedIn token exchange failed", tokenResponse.status);
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "TOKEN_EXCHANGE_FAILED" }, 200, clearCookie);
  }

  let token;
  try {
    token = await tokenResponse.json();
  } catch {
    console.error("LinkedIn token response was not valid JSON");
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "TOKEN_EXCHANGE_FAILED" }, 200, clearCookie);
  }

  if (typeof token?.access_token !== "string" || !token.access_token) {
    console.error("LinkedIn token response did not contain an access token");
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "TOKEN_EXCHANGE_FAILED" }, 200, clearCookie);
  }

  let profileResponse;
  try {
    profileResponse = await fetchImpl(USERINFO_URL, {
      headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/json" },
    });
  } catch {
    console.error("LinkedIn profile request failed");
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "PROFILE_REQUEST_FAILED" }, 200, clearCookie);
  }

  if (!profileResponse.ok) {
    console.error("LinkedIn profile request failed", profileResponse.status);
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "PROFILE_REQUEST_FAILED" }, 200, clearCookie);
  }

  let profileData;
  try {
    profileData = await profileResponse.json();
  } catch {
    console.error("LinkedIn profile response was not valid JSON");
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "PROFILE_REQUEST_FAILED" }, 200, clearCookie);
  }

  const name = normalizedName(profileData);
  if (!name) {
    console.error("LinkedIn profile response did not contain a usable name");
    return callbackResponse(config.appOrigin, { type: "linkedin-oauth-error", code: "PROFILE_UNAVAILABLE" }, 200, clearCookie);
  }

  return callbackResponse(config.appOrigin, {
    type: "linkedin-oauth-success",
    profile: { name },
  }, 200, clearCookie);
}

function normalizedName(profile) {
  const candidate = typeof profile?.name === "string"
    ? profile.name
    : [profile?.given_name, profile?.family_name].filter((part) => typeof part === "string").join(" ");
  const name = candidate.trim().replace(/\s+/g, " ").slice(0, 80);
  return name || null;
}

function callbackResponse(appOrigin, message, status, clearCookie) {
  const nonce = randomHex(16);
  const scriptMessage = safeInlineJson(message);
  const scriptOrigin = safeInlineJson(appOrigin);
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><title>LinkedIn connection</title></head>
<body>
  <p id="status">Returning to LinkedIn Wrapped…</p>
  <script nonce="${nonce}">
    const message = ${scriptMessage};
    const appOrigin = ${scriptOrigin};
    if (window.opener) {
      window.opener.postMessage(message, appOrigin);
      window.close();
    } else {
      document.getElementById("status").textContent = "Return to LinkedIn Wrapped and try connecting again.";
    }
  </script>
</body>
</html>`;
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
  });
  if (clearCookie) headers.set("Set-Cookie", clearCookie);
  return new Response(html, { status, headers });
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function readCookie(header, name) {
  if (!header) return null;
  const entry = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : null;
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function randomHex(byteLength) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeInlineJson(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => ({
    "<": "\\u003c",
    ">": "\\u003e",
    "&": "\\u0026",
    "\u2028": "\\u2028",
    "\u2029": "\\u2029",
  })[character]);
}
