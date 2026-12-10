const SAFE_HEADER_NAMES = [
  "x-request-id",
  "request-id",
  "cf-ray",
  "x-vercel-id",
  "server",
  "openai-organization",
  "x-openai-processing-ms",
] as const;

export function collectSafeHeaders(response: Response): Record<string, string> {
  const metadata: Record<string, string> = {};
  for (const name of SAFE_HEADER_NAMES) {
    const value = response.headers.get(name);
    if (value) metadata[name] = value.slice(0, 200);
  }
  return metadata;
}
