export const DEFAULT_ALLOWED_HOSTS = Object.freeze(["localhost", "127.0.0.1", "::1"]);

/** Normalize a literal hostname/IP for exact-match allowlist checks. */
export function normalizeHost(value) {
  if (typeof value !== "string") return null;

  let host = value.trim().toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (!host || host.length > 253 || /[^a-z0-9._:-]/.test(host)) return null;
  if (host.startsWith(".") || host.endsWith(".") || host.includes("..")) return null;
  if (host.includes("*") || host.includes("/") || host.includes("\\")) return null;
  return host;
}

/**
 * Parse an exact-host allowlist. An unset variable permits loopback only;
 * an explicitly empty or invalid value fails closed.
 */
export function parseAllowedHosts(raw = undefined) {
  if (raw === undefined) return new Set(DEFAULT_ALLOWED_HOSTS);
  return new Set(
    raw
      .split(",")
      .map(normalizeHost)
      .filter(Boolean)
  );
}

export function isHostAllowed(host, allowedHosts = parseAllowedHosts()) {
  const normalized = normalizeHost(host);
  return normalized !== null && allowedHosts.has(normalized);
}
