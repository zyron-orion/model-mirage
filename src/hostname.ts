/** Hostname helpers shared by protocol and provider inference. */

/** Lowercased hostname of a URL, or "" when the URL cannot be parsed. */
export function hostnameOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * True when `host` is `domain` itself or a subdomain of it.
 * Matching on the parsed hostname (never substrings of the raw URL) keeps
 * lookalikes such as `anthropic.com.evil.example` or
 * `evil.example/anthropic.com` from being mistaken for the real host.
 */
export function hostMatchesDomain(host: string, domain: string): boolean {
  const normalized = domain.toLowerCase();
  return host === normalized || host.endsWith(`.${normalized}`);
}
