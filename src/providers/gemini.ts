import type { Probe, ProbeExecution, ProviderConfig } from "../types.js";
import { classifyHttpError, classifyThrownError, redactSecrets } from "./errors.js";
import { collectSafeHeaders, readJsonLimited, readTextLimited } from "./httpClient.js";
import type { ExecuteOptions } from "./openAiCompatible.js";

export function buildGeminiGenerateContentUrl(baseUrl: string, model: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  const encodedModel = encodeURIComponent(model.replace(/^models\//, ""));
  if (trimmed.includes(":generateContent")) return trimmed;
  if (trimmed.includes("/models/")) return `${trimmed}:generateContent`;
  if (trimmed.endsWith("/v1beta")) return `${trimmed}/models/${encodedModel}:generateContent`;
  if (trimmed.endsWith("/v1")) return `${trimmed.replace(/\/v1$/, "/v1beta")}/models/${encodedModel}:generateContent`;
  return `${trimmed}/v1beta/models/${encodedModel}:generateContent`;
}

function extractMessage(data: unknown): { content: string; reasoningContent?: string; responseId?: string } {
  if (!data || typeof data !== "object") return { content: "" };
  const root = data as Record<string, unknown>;
  const candidates = Array.isArray(root.candidates) ? root.candidates : [];
  const first = candidates[0] as Record<string, unknown> | undefined;
  const content = first?.content as Record<string, unknown> | undefined;
  const parts = Array.isArray(content?.parts) ? content.parts : [];
  const texts: string[] = [];
  const reasoning: string[] = [];
  for (const part of parts) {
    if (!part || typeof part !== "object") continue;
    const item = part as Record<string, unknown>;
    if (typeof item.text !== "string") continue;
    if (item.thought === true) reasoning.push(item.text);
    else texts.push(item.text);
  }
  return {
    content: redactSecrets(texts.join("\n")),
    reasoningContent: reasoning.length ? redactSecrets(reasoning.join("\n")) : undefined,
    responseId: typeof root.responseId === "string" ? root.responseId : undefined,
  };
}

export async function executeGeminiProbe(
  provider: ProviderConfig,
  probe: Probe,
  options: ExecuteOptions = {},
): Promise<ProbeExecution> {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const doFetch = options.fetchFn ?? fetch;
  const temperature = options.temperature ?? probe.temperature ?? provider.temperature ?? 0;
  const topP = options.topP ?? probe.topP ?? provider.topP;
  const overallStartedAt = Date.now();

  const attemptOnce = async (maxOutputTokens: number): Promise<ProbeExecution> => {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
        ...(provider.headers ?? {}),
      };
      if (provider.apiKey) headers["x-goog-api-key"] = provider.apiKey;

      const response = await doFetch(buildGeminiGenerateContentUrl(provider.baseUrl, provider.model), {
        method: "POST",
        headers,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: probe.prompt }] }],
          generationConfig: {
            temperature,
            ...(topP === undefined ? {} : { topP }),
            maxOutputTokens,
          },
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
      const candidates = Array.isArray(root.candidates) ? root.candidates : [];
      const first = candidates[0] as Record<string, unknown> | undefined;
      const usage = root.usageMetadata as Record<string, unknown> | undefined;
      const number = (value: unknown) => (typeof value === "number" ? value : undefined);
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
        // Absent modelVersion stays absent: metadata consistency must not
        // be inflated by echoing back the requested model identifier.
        rawModel: typeof root.modelVersion === "string" ? root.modelVersion : undefined,
        finishReason: typeof first?.finishReason === "string" ? first.finishReason : undefined,
        metadata: collectSafeHeaders(response),
        temperature,
        topP,
        usage: {
          promptTokens: number(usage?.promptTokenCount),
          completionTokens: number(usage?.candidatesTokenCount),
          totalTokens: number(usage?.totalTokenCount),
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
  // Thought parts can exhaust a small maxOutputTokens budget before any
  // final text (same failure mode handled by the other adapters). Retry
  // once with a larger budget and keep the first thought text.
  if (first.ok && !first.content.trim() && first.finishReason === "MAX_TOKENS") {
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
