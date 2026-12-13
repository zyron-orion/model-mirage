import type { Probe, ProbeExecution, ProviderConfig, ProviderProtocol } from "../types.js";
import { hostMatchesDomain, hostnameOf } from "../hostname.js";
import { executeAnthropicProbe } from "./anthropic.js";
import { executeGeminiProbe } from "./gemini.js";
import { executeOpenAiCompatibleProbe, type ExecuteOptions } from "./openAiCompatible.js";

export type { ExecuteOptions };

type TauriInvoke = (command: string, args: Record<string, unknown>) => Promise<unknown>;

function getTauriInvoke(): TauriInvoke | null {
  const candidate = globalThis as unknown as {
    __TAURI_INTERNALS__?: { invoke?: TauriInvoke };
    __TAURI__?: { core?: { invoke?: TauriInvoke } };
  };
  return candidate.__TAURI_INTERNALS__?.invoke ?? candidate.__TAURI__?.core?.invoke ?? null;
}

/**
 * Desktop fetch via the Rust `proxy_fetch` command. Many LLM APIs return
 * no CORS headers, so a WebView/browser origin is blocked even with a valid
 * key; the Rust side (reqwest, no redirect following, capped bodies) is not
 * subject to CORS. In browsers/Node this is never used and the normal
 * fetch path applies.
 */
async function tauriFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const invoke = getTauriInvoke();
  if (!invoke) throw new Error("Tauri IPC is unavailable in this environment.");
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const method = init?.method ?? (input instanceof Request ? input.method : "GET");
  const headers: Record<string, string> = {};
  const sourceHeaders = init?.headers ?? (input instanceof Request ? input.headers : undefined);
  if (sourceHeaders) {
    new Headers(sourceHeaders).forEach((value, key) => {
      headers[key] = value;
    });
  }
  const body = typeof init?.body === "string" ? init.body : init?.body != null ? String(init.body) : null;
  const invokePromise = invoke("proxy_fetch", {
    url,
    method,
    headers,
    body,
    timeoutMs: 120_000,
  }) as Promise<{ status: number; headers: Record<string, string>; body: string }>;
  const signal = init?.signal;
  const raced = signal
    ? Promise.race([
        invokePromise,
        new Promise<never>((_resolve, reject) => {
          const abortError = () => Object.assign(new Error("Aborted"), { name: "AbortError" });
          if (signal.aborted) {
            reject(abortError());
          } else {
            signal.addEventListener("abort", () => reject(abortError()), { once: true });
          }
        }),
      ])
    : invokePromise;
  const result = await raced;
  return new Response(result.body, { status: result.status, headers: result.headers });
}

export function inferProtocol(provider: ProviderConfig): ProviderProtocol {
  if (provider.protocol) return provider.protocol;
  // Match on the parsed hostname only. Substring matching on the raw URL
  // misroutes lookalikes such as `evil.example/anthropic.com/v1` or
  // `anthropic.com.evil.example` to the native adapters.
  const host = hostnameOf(provider.baseUrl);
  if (hostMatchesDomain(host, "anthropic.com")) return "anthropic";
  if (hostMatchesDomain(host, "generativelanguage.googleapis.com")) return "gemini";
  return "openai-compatible";
}

export async function executeProbe(
  provider: ProviderConfig,
  probe: Probe,
  options: ExecuteOptions = {},
): Promise<ProbeExecution> {
  const effectiveOptions: ExecuteOptions =
    options.fetchFn || !getTauriInvoke() ? options : { ...options, fetchFn: tauriFetch as typeof fetch };
  switch (inferProtocol(provider)) {
    case "anthropic":
      return executeAnthropicProbe(provider, probe, effectiveOptions);
    case "gemini":
      return executeGeminiProbe(provider, probe, effectiveOptions);
    case "openai-compatible":
    default:
      return executeOpenAiCompatibleProbe(provider, probe, effectiveOptions);
  }
}
