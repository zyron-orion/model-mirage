import type { ErrorKind, ProbeError } from "../types.js";

export function redactSecrets(text: string): string {
  return text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\b(sk-[A-Za-z0-9_-]{8,}|sk-ant-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9_]{8,}|AKIA[A-Z0-9]{16})\b/g, "[redacted-secret]")
    .replace(/\bAIza[0-9A-Za-z_-]{10,}/g, "[redacted-secret]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, "[redacted-token]")
    .replace(/\b(api[_-]?key|apikey|x-api-key|x-goog-api-key|authorization|password|secret|token)\s*[:=]\s*[^\s,;&]+/gi, "$1=[redacted]")
    .replace(/([?&](?:key|api_key|apikey|token|access_token)=)[^\s&#]+/gi, "$1[redacted]");
}

function compact(text: string, maxLength = 500): string {
  const normalized = redactSecrets(text).replace(/\s+/g, " ").trim();
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized;
}

export function classifyHttpError(status: number, bodyText: string): ProbeError {
  const message = compact(bodyText || `HTTP ${status}`);
  const lower = message.toLowerCase();

  let kind: ErrorKind = "unknown";
  if (status === 429) {
    kind =
      lower.includes("insufficient_quota") || lower.includes("quota") || lower.includes("billing")
        ? "quota"
        : "rate_limit";
  } else if (status === 402) {
    kind = "billing";
  } else if (status === 401 || status === 403) {
    kind =
      lower.includes("insufficient") || lower.includes("quota") || lower.includes("billing")
        ? "quota"
        : "auth";
  } else if (status >= 500) {
    kind = "server";
  } else if (status === 400 || status === 404 || status === 422) {
    kind = "bad_request";
  }

  return { kind, status, message: message || `HTTP ${status}` };
}

export function classifyThrownError(error: unknown, timeoutMs: number): ProbeError {
  if (error instanceof SyntaxError) {
    return { kind: "bad_response", message: compact(error.message || "The provider returned invalid JSON.") };
  }
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return {
      kind: "timeout",
      message: `Request timed out after ${timeoutMs}ms.`,
    };
  }

  const message = error instanceof Error ? error.message : String(error);
  return { kind: "network", message: compact(message) };
}

export const FALLBACK_ERROR_KINDS: ReadonlySet<ErrorKind> = new Set([
  "quota",
  "rate_limit",
  "billing",
  "server",
  "timeout",
  "network",
]);
