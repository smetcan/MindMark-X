export const ALLOWED_IMPORT_ORIGINS = new Set<string>([
  "https://x.com",
  "https://twitter.com",
  "https://mindmark.yapaykit.com",
]);

export function isAllowedImportOrigin(origin: string | null): origin is string {
  return Boolean(origin && ALLOWED_IMPORT_ORIGINS.has(origin));
}

export function buildImportCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };

  if (isAllowedImportOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}
