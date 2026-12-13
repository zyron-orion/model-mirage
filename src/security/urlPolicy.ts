/**
 * SSRF-resistant validation for user-supplied provider endpoints.
 *
 * ModelMirage is local-first and routinely tests loopback runtimes
 * (Ollama, LM Studio, a local mock), so loopback is allowed by default.
 * Cloud metadata endpoints are always blocked. Private/link-local LAN
 * addresses are blocked unless the caller explicitly opts in
 * (`allowPrivate`), which the CLI exposes as
 * `MODEL_MIRAGE_ALLOW_PRIVATE_URLS=1` for intentional LAN endpoints.
 * Redirects are handled separately: provider adapters use
 * `redirect: "error"` so a public URL cannot bounce the probe into an
 * internal address after validation.
 */

export interface UrlPolicyOptions {
  allowPrivate?: boolean;
  allowLoopback?: boolean;
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const octets = parts.map((part) => Number(part));
  if (octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return null;
  return octets;
}

function isLoopbackHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "::1" || host === "[::1]") return true;
  const ipv4 = parseIpv4(host);
  return ipv4 !== null && ipv4[0] === 127;
}

function isPrivateIpv4(octets: number[]): boolean {
  const [a, b] = octets as [number, number, number, number];
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateOrLinkLocalIpv6(host: string): boolean {
  const normalized = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (normalized === "::1") return false;
  const firstHextet = Number.parseInt(normalized.split(":")[0] ?? "", 16);
  if (Number.isNaN(firstHextet)) return false;
  if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 unique-local
  return false;
}

function isMetadataHost(host: string): boolean {
  return (
    host === "169.254.169.254" ||
    host === "metadata.google.internal" ||
    host.endsWith(".metadata.google.internal") ||
    host === "metadata" ||
    host === "instance-data"
  );
}

/**
 * Returns a human-readable issue, or null when the URL is acceptable.
 */
export function validateProviderUrl(rawUrl: string, options: UrlPolicyOptions = {}): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return "Base URL is not a valid URL.";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "Base URL must use http:// or https://.";
  }
  if (url.username || url.password) {
    return "Base URL must not embed credentials; put the API key in the API key field instead.";
  }
  const host = url.hostname.toLowerCase();
  if (!host) return "Base URL must include a hostname.";
  if (isMetadataHost(host)) {
    return "Base URL points to a cloud metadata endpoint; blocked.";
  }
  if (host === "::" || host === "0.0.0.0") {
    return "Base URL host is unspecified; blocked.";
  }
  if (isLoopbackHost(host)) {
    return options.allowLoopback === false
      ? "Base URL points to a loopback address; blocked by policy."
      : null;
  }
  const ipv4 = parseIpv4(host);
  const requiresOptIn =
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    (ipv4 !== null && isPrivateIpv4(ipv4)) ||
    isPrivateOrLinkLocalIpv6(host);
  if (requiresOptIn && !options.allowPrivate) {
    return "Base URL points to a private or link-local address. Only test LAN endpoints you own, and opt in explicitly (CLI: MODEL_MIRAGE_ALLOW_PRIVATE_URLS=1).";
  }
  return null;
}

export function assertSafeProviderUrl(rawUrl: string, options: UrlPolicyOptions = {}): void {
  const issue = validateProviderUrl(rawUrl, options);
  if (issue) throw new Error(issue);
}

export function allowPrivateUrlsFromEnv(env: Record<string, string | undefined> = process.env): boolean {
  return env.MODEL_MIRAGE_ALLOW_PRIVATE_URLS === "1";
}
