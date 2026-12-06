// Checks a Clerk session token (the "Sign in with Google" in src/auth.js) without any SDK or secret:
// Clerk signs it with RS256, and its public keys sit at the Frontend API's /.well-known/jwks.json.
// Steps from Clerk's "Manually verify a session token" guide: alg, signature, exp/nbf, iss, azp.

export const CLERK = "https://sensible-vulture-9706.clerk.accounts.dev"; // same instance as src/auth.js

let keys; // { kid: CryptoKey }, fetched once per function instance and again on an unknown kid (key rotation)
async function keyFor(kid) {
  if (!keys?.[kid]) {
    const { keys: jwks } = await fetch(`${CLERK}/.well-known/jwks.json`).then((r) => r.json());
    keys = {};
    for (const jwk of jwks) {
      keys[jwk.kid] = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    }
  }
  return keys[kid];
}

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const decode = (s) => JSON.parse(new TextDecoder().decode(b64url(s)));

// The signed-in user's Clerk id ("user_..."), or null for a missing, forged, expired or foreign token.
// azp must be this site's own origin, so a token minted for another site can't write here.
export async function userId(request) {
  try {
    const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
    const [h, p, s] = token.split(".");
    const header = decode(h), claims = decode(p);
    if (header.alg !== "RS256") return null;
    const key = await keyFor(header.kid);
    if (!key) return null;
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
    const now = Date.now() / 1000;
    if (!ok || claims.exp < now || claims.nbf > now + 5 || claims.iss !== CLERK) return null;
    if (claims.azp && claims.azp !== new URL(request.url).origin) return null;
    return typeof claims.sub === "string" && claims.sub ? claims.sub : null;
  } catch {
    return null;
  }
}
