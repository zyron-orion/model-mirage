import type { Probe, ProbeExecution, ProviderConfig } from "../types.js";
import { classifyHttpError, classifyThrownError, redactSecrets } from "./errors.js";
import { collectSafeHeaders, readJsonLimited, readTextLimited } from "./httpClient.js";
import type { ExecuteOptions } from "./openAiCompatible.js";

export function buildAnthropicMessagesUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/v1/messages")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/messages`;
  return `${trimmed}/v1/messages`;
}

function extractMessage(data: unknown): { content: string; reasoningContent?: string } {
  if (!data || typeof data !== "object") return { content: "" };
  const content = (data as Record<string, unknown>).content;
  if (!Array.isArray(content)) return { content: "" };
  const texts: string[] = [];
  const reasoning: string[] = [];
  for (const part of content) {
    if (!part || typeof part !== "object") continue;
    const item = part as Record<string, unknown>;
    if (item.type === "text" && typeof item.text === "string") texts.push(item.text);
    if (item.type === "thinking" && typeof item.thinking === "string") reasoning.push(item.thinking);
  }
  return {
    content: redactSecrets(texts.join("\n")),
    reasoningContent: reasoning.length ? redactSecrets(reasoning.join("\n")) : undefined,
  };
}

export async function executeAnthropicProbe(
  provider: ProviderConfig,
  probe: Probe,
  options: ExecuteOptions = {},
): Promise<ProbeExecution> {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const doFetch = options.fetchFn ?? fetch;
  const temperature = options.temperature ?? probe.temperature ?? provider.temperature ?? 0;
  const topP = options.topP ?? probe.topP ?? provider.topP;
  const overallStartedAt = Date.now();

  const attemptOnce = async (maxTokens: number): Promise<ProbeExecution> => {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
        "anthropic-version": "2023-06-01",
        // Required for direct browser calls (the GUI is a browser app);
        // ignored by server-side requests.
        "anthropic-dangerous-direct-browser-access": "true",
        ...(provider.headers ?? {}),
      };
      if (provider.apiKey) headers["x-api-key"] = provider.apiKey;

      const response = await doFetch(buildAnthropicMessagesUrl(provider.baseUrl), {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: provider.model,
          max_tokens: maxTokens,
          temperature,
          ...(topP === undefined ? {} : { top_p: topP }),
          messages: [{ role: "user", content: probe.prompt }],
        }),
        redirect: "error",
        signal: controller.signal,
      });
      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        const bodyText = await readTextLimited(response).catch(() => "");
        return {
          probeId: probe.id,
          category: probe.category,
          providerId: provider.id,
          ok: false,
          content: "",
          latencyMs,
          metadata: collectSafeHeaders(response),
          temperature,
          topP,
          error: classifyHttpError(response.status, bodyText),
        };
      }

      const data = (await readJsonLimited(response)) as unknown;
      const root = data as Record<string, unknown>;
      const usage = root.usage as Record<string, unknown> | undefined;
      const number = (value: unknown) => (typeof value === "number" ? value : undefined);
      const promptTokens = number(usage?.input_tokens);
      const completionTokens = number(usage?.output_tokens);
      const extracted = extractMessage(data);
      return {
        probeId: probe.id,
        category: probe.category,
        providerId: provider.id,
        ok: true,
        content: extracted.content,
        reasoningContent: extracted.reasoningContent,
        responseId: typeof root.id === "string" ? root.id : undefined,
        latencyMs,
        rawModel: typeof root.model === "string" ? root.model : undefined,
        finishReason: typeof root.stop_reason === "string" ? root.stop_reason : undefined,
        metadata: collectSafeHeaders(response),
        temperature,
        topP,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens:
            promptTokens !== undefined && completionTokens !== undefined
              ? promptTokens + completionTokens
              : undefined,
        },
      };
    } catch (error) {
      return {
        probeId: probe.id,
        category: probe.category,
        providerId: provider.id,
        ok: false,
        content: "",
        latencyMs: Date.now() - startedAt,
        temperature,
        topP,
        error: classifyThrownError(error, timeoutMs),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const first = await attemptOnce(probe.maxTokens);
  // Thinking blocks can exhaust a small max_tokens budget before any final
  // text is produced (same failure mode the OpenAI-compatible adapter
  // already retries). Retry once with a larger budget and keep the first
  // reasoning trace if the retry returns none.
  if (first.ok && !first.content.trim() && first.finishReason === "max_tokens") {
    const retryMaxTokens = Math.min(4096, Math.max(probe.maxTokens * 4, 1024));
    if (retryMaxTokens > probe.maxTokens) {
      const retry = await attemptOnce(retryMaxTokens);
      return {
        ...retry,
        content: retry.content || first.content,
        reasoningContent: retry.reasoningContent ?? first.reasoningContent,
        latencyMs: Date.now() - overallStartedAt,
      };
    }
  }
  return first;
}
