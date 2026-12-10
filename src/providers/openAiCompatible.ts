import type { Probe, ProbeExecution, ProviderConfig, TokenUsage } from "../types.js";
import { classifyHttpError, classifyThrownError, redactSecrets } from "./errors.js";
import { collectSafeHeaders } from "./httpClient.js";

export interface ExecuteOptions {
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  temperature?: number;
  topP?: number;
}

export function buildChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

function textFromParts(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value
    .map((part) => {
      if (typeof part === "string") return part;
      if (!part || typeof part !== "object") return "";
      const item = part as Record<string, unknown>;
      if (typeof item.text === "string") return item.text;
      if (typeof item.reasoning === "string") return item.reasoning;
      if (typeof item.thinking === "string") return item.thinking;
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

interface ExtractedMessage {
  content: string;
  reasoningContent?: string;
  finishReason?: string;
  rawModel?: string;
  responseId?: string;
}

function extractMessage(data: unknown): ExtractedMessage {
  if (!data || typeof data !== "object") return { content: "" };
  const root = data as Record<string, unknown>;
  const choices = Array.isArray(root.choices) ? root.choices : [];
  const first = choices[0] as Record<string, unknown> | undefined;
  const message = (first?.message ?? first) as Record<string, unknown> | undefined;

  const content = redactSecrets(
    textFromParts(message?.content) || (typeof first?.text === "string" ? first.text : ""),
  );
  const reasoningParts = [
    typeof message?.reasoning === "string" ? message.reasoning : "",
    textFromParts(message?.reasoning_details),
    typeof message?.thinking === "string" ? message.thinking : "",
    typeof first?.reasoning === "string" ? first.reasoning : "",
  ].filter(Boolean);
  const reasoningContent = reasoningParts.length ? redactSecrets(reasoningParts.join("\n")) : undefined;

  return {
    content,
    reasoningContent,
    finishReason: typeof first?.finish_reason === "string" ? first.finish_reason : undefined,
    rawModel: typeof root.model === "string" ? root.model : undefined,
    responseId: typeof root.id === "string" ? root.id : undefined,
  };
}

function extractUsage(data: unknown): TokenUsage | undefined {
  if (!data || typeof data !== "object") return undefined;
  const usage = (data as Record<string, unknown>).usage as Record<string, unknown> | undefined;
  if (!usage) return undefined;
  const number = (value: unknown) => (typeof value === "number" ? value : undefined);
  return {
    promptTokens: number(usage.prompt_tokens),
    completionTokens: number(usage.completion_tokens),
    totalTokens: number(usage.total_tokens),
  };
}

export async function executeOpenAiCompatibleProbe(
  provider: ProviderConfig,
  probe: Probe,
  options: ExecuteOptions = {},
): Promise<ProbeExecution> {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const doFetch = options.fetchFn ?? fetch;
  const overallStartedAt = Date.now();
  const temperature = options.temperature ?? probe.temperature ?? provider.temperature ?? 0;
  const topP = options.topP ?? probe.topP ?? provider.topP;

  const attemptOnce = async (maxTokens: number): Promise<ProbeExecution> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
        ...(provider.headers ?? {}),
      };
      if (provider.apiKey) headers.authorization = `Bearer ${provider.apiKey}`;

      const response = await doFetch(buildChatCompletionsUrl(provider.baseUrl), {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: provider.model,
          messages: [{ role: "user", content: probe.prompt }],
          temperature,
          ...(topP === undefined ? {} : { top_p: topP }),
          max_tokens: maxTokens,
        }),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - overallStartedAt;
      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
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

      const data = (await response.json()) as unknown;
      const extracted = extractMessage(data);
      return {
        probeId: probe.id,
        category: probe.category,
        providerId: provider.id,
        ok: true,
        content: extracted.content,
        reasoningContent: extracted.reasoningContent,
        responseId: extracted.responseId,
        latencyMs,
        rawModel: extracted.rawModel,
        finishReason: extracted.finishReason,
        metadata: collectSafeHeaders(response),
        temperature,
        topP,
        usage: extractUsage(data),
      };
    } catch (error) {
      return {
        probeId: probe.id,
        category: probe.category,
        providerId: provider.id,
        ok: false,
        content: "",
        latencyMs: Date.now() - overallStartedAt,
        temperature,
        topP,
        error: classifyThrownError(error, timeoutMs),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const first = await attemptOnce(probe.maxTokens);
  if (first.ok && !first.content.trim() && first.finishReason === "length") {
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
