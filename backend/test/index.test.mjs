import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "../src/index.mjs";

const workerOrigin = "https://oauth.example.test";
const appOrigin = "https://wrapped.example.test";
const env = {
  APP_ORIGIN: appOrigin,
  LINKEDIN_CLIENT_ID: "test-client-id",
  LINKEDIN_CLIENT_SECRET: "test-client-secret",
  LINKEDIN_REDIRECT_URI: `${workerOrigin}/oauth/callback`,
};
const cookieName = "__Host-li_oauth_state";

test("health is available without OAuth configuration", async () => {
  const response = await handleRequest(new Request(`${workerOrigin}/health`), {});

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});

test("OAuth start requires configuration and requests only basic OIDC scopes", async () => {
  const missingConfig = await handleRequest(new Request(`${workerOrigin}/oauth/start`), {});
  assert.equal(missingConfig.status, 503);
  assert.deepEqual(await missingConfig.json(), { error: { code: "OAUTH_NOT_CONFIGURED" } });

  const response = await handleRequest(new Request(`${workerOrigin}/oauth/start`), env);
  const authorization = new URL(response.headers.get("Location"));
  const cookie = response.headers.get("Set-Cookie");

  assert.equal(response.status, 302);
  assert.equal(authorization.origin, "https://www.linkedin.com");
  assert.equal(authorization.pathname, "/oauth/v2/authorization");
  assert.equal(authorization.searchParams.get("scope"), "openid profile");
  assert.equal(authorization.searchParams.get("client_id"), env.LINKEDIN_CLIENT_ID);
  assert.equal(authorization.searchParams.get("redirect_uri"), env.LINKEDIN_REDIRECT_URI);
  assert.equal(authorization.searchParams.get("state")?.length, 64);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Max-Age=600/);
  assert.doesNotMatch(authorization.search, /email|member_postAnalytics|member_profileAnalytics/);
});

test("OAuth accepts a local app origin with a development port", async () => {
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/start`),
    { ...env, APP_ORIGIN: "http://localhost:5173" },
  );

  assert.equal(response.status, 302);
  assert.equal(response.headers.get("Location")?.startsWith("https://www.linkedin.com/"), true);
});

test("callback rejects a mismatched OAuth state without calling LinkedIn", async () => {
  let fetchCalls = 0;
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/callback?code=authorization-code&state=attacker-state`, {
      headers: { Cookie: `${cookieName}=different-state` },
    }),
    env,
    async () => { fetchCalls += 1; throw new Error("must not be called"); },
  );

  assert.equal(response.status, 400);
  assert.equal(fetchCalls, 0);
  assert.match(await response.text(), /STATE_INVALID/);
});

test("callback returns only a sanitized basic profile and never exposes the access token", async () => {
  const state = "a".repeat(64);
  const calls = [];
  const accessToken = "private-access-token";
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/callback?code=authorization-code&state=${state}`, {
      headers: { Cookie: `${cookieName}=${state}` },
    }),
    env,
    async (input, init = {}) => {
      calls.push({ url: String(input), init });
      if (String(input) === "https://www.linkedin.com/oauth/v2/accessToken") {
        return Response.json({ access_token: accessToken, expires_in: 3600 });
      }
      if (String(input) === "https://api.linkedin.com/v2/userinfo") {
        return Response.json({
          sub: "member-id",
          name: "Ritesh <script>alert(1)</script>",
          email: "not-requested@example.test",
        });
      }
      throw new Error("unexpected external request");
    },
  );

  const html = await response.text();
  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].init.method, "POST");
  assert.match(String(calls[0].init.body), /client_secret=test-client-secret/);
  assert.equal(calls[1].init.headers.Authorization, `Bearer ${accessToken}`);
  assert.match(html, /linkedin-oauth-success/);
  assert.ok(html.includes("Ritesh \\u003cscript\\u003ealert(1)\\u003c/script\\u003e"));
  assert.doesNotMatch(html, /private-access-token|not-requested@example\.test|member-id/);
  assert.match(html, /postMessage/);
  assert.match(response.headers.get("Content-Security-Policy"), /script-src 'nonce-/);
  assert.match(response.headers.get("Set-Cookie"), /Max-Age=0/);
});

test("callback reports LinkedIn authorization denial without revealing provider text", async () => {
  const state = "b".repeat(64);
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/callback?error=access_denied&error_description=private&state=${state}`, {
      headers: { Cookie: `${cookieName}=${state}` },
    }),
    env,
  );

  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /ACCESS_DENIED/);
  assert.doesNotMatch(html, /private/);
});

test("callback rejects an unexpected redirect URI configuration", async () => {
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/start`),
    { ...env, LINKEDIN_REDIRECT_URI: "https://attacker.example/oauth/callback" },
  );

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: { code: "OAUTH_NOT_CONFIGURED" } });
});

test("configuration rejects redirect URIs with embedded credentials", async () => {
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/start`),
    { ...env, LINKEDIN_REDIRECT_URI: "https://user:pass@oauth.example.test/oauth/callback" },
  );

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: { code: "OAUTH_NOT_CONFIGURED" } });
});

test("configuration rejects non-HTTP(S) app origins", async () => {
  const response = await handleRequest(
    new Request(`${workerOrigin}/oauth/start`),
    { ...env, APP_ORIGIN: "ftp://wrapped.example.test" },
  );

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: { code: "OAUTH_NOT_CONFIGURED" } });
});
