// Shared bits of the profile functions (api/profile.js writes, api/u.js shows).
// Storage, private Vercel Blob, no expiry: profiles/<code>.json ({ name, personality, year, cards, v }),
// profiles/<code>/og.jpg and profiles/<code>/<k>.jpg. <code> is 10 hex characters from the Clerk id.
import { get } from "@vercel/blob";
import { sha256 } from "./_share.js";

export const CODE = /^[0-9a-f]{10}$/;
// Only "The <Name> <emoji>" as the app sends it (same rule as share links).
export const PERSONALITY = /^The [A-Za-z0-9 ]{1,30}( [^\sA-Za-z0-9<>&"']{1,8})?$/u;

// The code in the link comes from the Clerk id, so a person always gets the same link and nobody else's.
export const codeFor = async (sub) => (await sha256(`lw-profile:${sub}`)).slice(0, 10);
// This text ends up on a page under our domain: printable, short, and escaped again when shown.
export const cleanName = (v) => String(v ?? "").replace(/[\p{C}<>]/gu, "").trim().slice(0, 60);

export const profilePaths = (code) => ({
  prefix: `profiles/${code}`,
  json: `profiles/${code}.json`,
  og: `profiles/${code}/og.jpg`,
  card: (k) => `profiles/${code}/${k}.jpg`,
});

// "Hassan Kazi" → "hassan-kazi-". Only decoration: the code at the end is what finds the page.
export const slug = (name) => {
  const s = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
  return s ? `${s.replace(/-$/, "")}-` : "";
};

// The code from /u/<anything>-<code>, or null.
export const codeOf = (handle) => /(?:^|-)([0-9a-f]{10})$/.exec(handle ?? "")?.[1] ?? null;

// null when there is no page for this code (never made, or deleted).
export async function readProfile(code) {
  if (!CODE.test(code ?? "")) return null;
  const res = await get(profilePaths(code).json, { access: "private", useCache: false }).catch(() => null);
  if (res?.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text());
}
