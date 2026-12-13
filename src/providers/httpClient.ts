const SAFE_HEADER_NAMES = [
  "x-request-id",
  "request-id",
  "cf-ray",
  "x-vercel-id",
  "server",
  "openai-organization",
  "x-openai-processing-ms",
] as const;

export const MAX_PROVIDER_RESPONSE_BYTES = 1_000_000;

/**
 * Reads a response body as text with a hard size cap. Provider-controlled
 * bodies are untrusted input: without a cap a hostile or broken endpoint
 * can exhaust memory with an unbounded stream. Throws a SyntaxError so
 * existing classification reports it as a bad provider response.
 */
export async function readTextLimited(
  response: Response,
  maxBytes: number = MAX_PROVIDER_RESPONSE_BYTES,
): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new SyntaxError(`Provider response exceeded ${maxBytes} bytes.`);
  }
  const body = (response as Response).body as ReadableStream<Uint8Array> | null;
  if (!body?.getReader) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      throw new SyntaxError(`Provider response exceeded ${maxBytes} bytes.`);
    }
    return text;
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new SyntaxError(`Provider response exceeded ${maxBytes} bytes.`);
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

export async function readJsonLimited(
  response: Response,
  maxBytes: number = MAX_PROVIDER_RESPONSE_BYTES,
): Promise<unknown> {
  return JSON.parse(await readTextLimited(response, maxBytes));
}

export function collectSafeHeaders(response: Response): Record<string, string> {
  const metadata: Record<string, string> = {};
  for (const name of SAFE_HEADER_NAMES) {
    const value = response.headers.get(name);
    if (value) metadata[name] = value.slice(0, 200);
  }
  return metadata;
}
