export function normalizeLinkedInProfileUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:"
    || !["linkedin.com", "www.linkedin.com"].includes(url.hostname.toLowerCase())
    || url.username
    || url.password
    || !/^\/in\/[^/]+\/?$/.test(url.pathname)
  ) {
    return null;
  }

  return `https://www.linkedin.com${url.pathname.replace(/\/+$/, "")}`;
}

export function normalizeOAuthWorkerOrigin(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:"
    || url.username
    || url.password
    || url.pathname !== "/"
    || url.search
    || url.hash
  ) {
    return null;
  }

  return url.origin;
}
