// Set this meta value to the deployed Worker origin before enabling the optional v2 flows.
const configuredOrigin = document.querySelector('meta[name="linkedin-wrapped-api"]')?.content?.trim();
export const API_ORIGIN = configuredOrigin ? configuredOrigin.replace(/\/+$/, "") : "";
export const apiEnabled = Boolean(API_ORIGIN);

export async function apiRequest(path, options = {}) {
  if (!API_ORIGIN) return null;
  const response = await fetch(`${API_ORIGIN}${path}`, options);
  return response;
}
