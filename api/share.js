// POST /api/share: form-data image (JPEG ≤ 1 MB), personality, year → { id, url, deleteToken }.
// DELETE /api/share?id=<id> with header X-Delete-Token → 204.
// Only the finished collage is uploaded, never the analytics file (PRIVACY.md → Share link).
import { put, del } from "@vercel/blob";
import { ID, TTL_DAYS, paths, json, error, sha256, readMeta, rateLimited, publicOrigin } from "./_share.js";

const MAX_BYTES = 1024 * 1024;
const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
// Only "The <Name> <emoji>" as the app sends it: this text ends up on a page under our domain.
const PERSONALITY = /^The [A-Za-z0-9 ]{1,30}( [^\sA-Za-z0-9<>&"']{1,8})?$/u;

export async function POST(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  let form;
  try {
    form = await request.formData();
  } catch {
    return error("BAD_REQUEST", "Send the image as form-data.");
  }
  const image = form.get("image");
  if (!(image instanceof Blob) || image.size === 0) return error("BAD_REQUEST", "No image was sent.");
  if (image.size > MAX_BYTES) return error("TOO_LARGE", "The image must be 1 MB or smaller.", 413);
  const bytes = new Uint8Array(await image.arrayBuffer());
  if (!isJpeg(bytes)) return error("BAD_REQUEST", "The image must be a JPEG.");

  const year = /^\d{4}$/.test(form.get("year") ?? "") ? form.get("year") : "";
  const raw = String(form.get("personality") ?? "");
  const personality = PERSONALITY.test(raw) ? raw : "";
  const id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const deleteToken = crypto.randomUUID();
  const opts = { access: "private", addRandomSuffix: false, ttlDays: TTL_DAYS };
  await Promise.all([
    put(paths(id).jpg, Buffer.from(bytes), { ...opts, contentType: "image/jpeg" }),
    put(paths(id).json, JSON.stringify({ year, personality, deleteHash: await sha256(deleteToken) }), { ...opts, contentType: "application/json" }),
  ]);
  return json({ id, url: `${publicOrigin(request)}/c/${id}`, deleteToken }, 201);
}

export async function DELETE(request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const meta = ID.test(id) ? await readMeta(id) : null;
  if (!meta) return error("NOT_FOUND", "This share link doesn't exist or has expired.", 404);
  if ((await sha256(request.headers.get("X-Delete-Token") ?? "")) !== meta.deleteHash) {
    return error("FORBIDDEN", "Wrong delete token.", 403);
  }
  await del([paths(id).jpg, paths(id).json]);
  return new Response(null, { status: 204 });
}
