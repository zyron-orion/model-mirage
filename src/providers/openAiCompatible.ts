import type { Probe, ProbeExecution, ProviderConfig, TokenUsage } from "../types.js";
import { classifyHttpError, classifyThrownError, redactSecrets } from "./errors.js";
import { collectSafeHeaders, readJsonLimited, readTextLimited } from "./httpClient.js";

export interface ExecuteOptions {
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  temperature?: number;
  topP?: number;
}

interface RequestShape {
  /** Send `max_completion_tokens` instead of the legacy `max_tokens`. */
  useCompletionTokens: boolean;
  /** Send `temperature`/`top_p` at all. */
  includeTemperature: boolean;
}

export function buildChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  // Bases that already carry the OpenAI-compat prefix (for example
  // DeepInfra's https://api.deepinfra.com/v1/openai) only need the suffix.
  if (trimmed.endsWith("/openai")) return `${trimmed}/chat/completions`;
  if (trimmed.endsWith("/v1")) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

/**
 * Reasoning-series endpoints reject the legacy sampling parameters:
 * `max_tokens` is replaced by `max_completion_tokens` and non-default
 * temperatures are refused. Detecting them up front avoids a guaranteed 400.
 */
export function isReasoningModel(model: string): boolean {
  const id = model.trim().toLowerCase();
  if (!id) return false;
  return (
    /(^|[/:-])o[1-9](-|$)/.test(id) ||
    /gpt-5/.test(id) ||
    /gpt-4\.5/.test(id) ||
    /gpt-4\.1-(mini|nano)/.test(id) ||
    /\bcodex\b/.test(id)
  );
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

  // `content` can legitimately be null (refusal, tool-call-only answer).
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

  const attemptOnce = async (maxTokens: number, shape: RequestShape): Promise<ProbeExecution> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();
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
          ...(shape.includeTemperature
            ? { temperature, ...(topP === undefined ? {} : { top_p: topP }) }
            : {}),
          ...(shape.useCompletionTokens ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
        }),
        // A public URL must not bounce probes into internal addresses.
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
          temperature: shape.includeTemperature ? temperature : undefined,
          topP: shape.includeTemperature ? topP : undefined,
          error: classifyHttpError(response.status, bodyText),
        };
      }

      const data = (await readJsonLimited(response)) as unknown;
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
        temperature: shape.includeTemperature ? temperature : undefined,
        topP: shape.includeTemperature ? topP : undefined,
        usage: extractUsage(data),
      };
    } catch (error) {
      return {
        probeId: probe.id,
        category: probe.category,
        providerId: provider.id,
        ok: false,
        content: "",
        latencyMs: Date.now() - startedAt,
        temperature: shape.includeTemperature ? temperature : undefined,
        topP: shape.includeTemperature ? topP : undefined,
        error: classifyThrownError(error, timeoutMs),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const reasoning = isReasoningModel(provider.model);
  let shape: RequestShape = { useCompletionTokens: reasoning, includeTemperature: !reasoning };
  let result = await attemptOnce(probe.maxTokens, shape);

  // Older/newer gateways disagree about the parameter names. When a 400/422
  // names the offending field, retry once with the corrected shape instead of
  // reporting a permanent capability failure.
  const errorMessage = (result.error?.message ?? "").toLowerCase();
  const paramRejected =
    !result.ok &&
    (result.error?.status === 400 || result.error?.status === 422 || result.error?.status === 404);
  if (paramRejected) {
    if (!shape.useCompletionTokens && /max_completion_tokens|max_tokens/.test(errorMessage)) {
      shape = { ...shape, useCompletionTokens: true };
      const retry = await attemptOnce(probe.maxTokens, shape);
      if (retry.ok) result = retry;
    } else if (shape.includeTemperature && /temperature|top_p/.test(errorMessage)) {
      shape = { ...shape, includeTemperature: false };
      const retry = await attemptOnce(probe.maxTokens, shape);
      if (retry.ok) result = retry;
    }
  }

  if (result.ok && !result.content.trim() && result.finishReason === "length") {
    const retryMaxTokens = Math.min(4096, Math.max(probe.maxTokens * 4, 1024));
    if (retryMaxTokens > probe.maxTokens) {
      const retry = await attemptOnce(retryMaxTokens, shape);
      if (!retry.ok) return result;
      return {
        ...retry,
        content: retry.content || result.content,
        reasoningContent: retry.reasoningContent ?? result.reasoningContent,
        latencyMs: Date.now() - overallStartedAt,
      };
    }
  }
  return result;
}
