import type { FamilyId } from "../types.js";
import { hostMatchesDomain, hostnameOf } from "../hostname.js";

export const REFERENCE_DATASET_VERSION = "seed-2026-12-10-unvalidated";

export interface ReferenceProfile {
  family: Exclude<FamilyId, "unknown">;
  label: string;
  aliases: string[];
  providerNames: string[];
  validationStatus: "seed-unvalidated";
  datasetVersion: string;
  documentedLimits: string[];
}

function profile(
  family: Exclude<FamilyId, "unknown">,
  label: string,
  aliases: string[],
  providerNames: string[],
  documentedLimits: string[],
): ReferenceProfile {
  return {
    family,
    label,
    aliases,
    providerNames,
    validationStatus: "seed-unvalidated",
    datasetVersion: REFERENCE_DATASET_VERSION,
    documentedLimits,
  };
}

/**
 * Seed registry for family matching.
 *
 * These profiles intentionally contain only stable naming/provider metadata.
 * They do not claim validated behavioral fingerprints. Behavioral reference
 * data must be collected from known endpoints and evaluated on held-out data
 * before any probability can be described as calibrated.
 */
export const REFERENCE_PROFILES: ReferenceProfile[] = [
  profile("openai", "OpenAI GPT", ["gpt", "chatgpt", "codex"], ["OpenAI"], [
    "Sibling GPT releases can be difficult to distinguish from black-box text alone.",
  ]),
  profile("anthropic", "Anthropic Claude", ["claude", "anthropic"], ["Anthropic"], [
    "Provider system prompts and tool wrappers can alter visible style.",
  ]),
  profile("google", "Google Gemini", ["gemini"], ["Google"], [
    "Gemini variants served through aggregators may hide provider-specific metadata.",
  ]),
  profile("meta-muse", "Meta Muse", ["muse"], ["Meta"], [
    "Muse models are distinct from the Llama family and should not be merged into it.",
  ]),
  profile("meta-llama", "Meta Llama", ["llama"], ["Meta"], [
    "Many fine-tunes and quantizations share the Llama base family.",
  ]),
  profile("deepseek", "DeepSeek", ["deepseek"], ["DeepSeek"], [
    "Distilled variants can behave differently from full models in the same family.",
  ]),
  profile("alibaba-qwen", "Alibaba Qwen", ["qwen"], ["Alibaba Cloud", "DashScope"], [
    "Qwen endpoints are often resold with different quantization and routing.",
  ]),
  profile(
    "moonshot-kimi",
    "Moonshot Kimi",
    ["kimi", "moonshot"],
    ["Moonshot AI"],
    ["Long-context routing can change behavior across endpoint configurations."],
  ),
  profile("zhipu-glm", "Zhipu GLM", ["glm", "chatglm", "zhipu"], ["Zhipu AI"], [
    "Chinese and English behavior should be evaluated separately.",
  ]),
  profile("baidu-ernie", "Baidu ERNIE", ["ernie", "wenxin"], ["Baidu"], [
    "Endpoint availability and routed variants vary by region and account.",
  ]),
  profile(
    "bytedance-doubao",
    "ByteDance Doubao",
    ["doubao", "volcano ark", "ark"],
    ["ByteDance Volcano Engine"],
    ["Model identifiers behind managed endpoints may be opaque."],
  ),
  profile(
    "tencent-hunyuan",
    "Tencent Hunyuan",
    ["hunyuan"],
    ["Tencent Cloud"],
    ["Managed endpoint behavior can differ from open benchmark results."],
  ),
  profile("mistral", "Mistral", ["mistral", "mixtral", "codestral"], ["Mistral AI"], [
    "Open-weight and hosted variants may use different quantization.",
  ]),
  profile("cohere", "Cohere", ["command", "cohere"], ["Cohere"], [
    "Command-family behavior overlaps across small revisions.",
  ]),
  profile("xai", "xAI Grok", ["grok", "xai"], ["xAI"], [
    "Search/tool-enabled variants can change answer style substantially.",
  ]),
  profile(
    "amazon-nova",
    "Amazon Nova",
    ["nova", "amazon"],
    ["Amazon Bedrock"],
    ["Bedrock routing and guardrails can alter observable behavior."],
  ),
];

export function profileForFamily(family: FamilyId): ReferenceProfile | undefined {
  return REFERENCE_PROFILES.find((item) => item.family === family);
}

export function inferProviderFromBaseUrl(baseUrl: string): string | undefined {
  try {
    // Canonical providers match by hostname suffix, so lookalike hosts such
    // as `notopenai.com.evil.example` are never attributed to them. The
    // remaining keyword checks cover regional/platform hosts with no single
    // canonical domain; they only affect this display label, never routing.
    const host = hostnameOf(baseUrl);
    if (hostMatchesDomain(host, "openai.com")) return "OpenAI";
    if (hostMatchesDomain(host, "anthropic.com")) return "Anthropic";
    if (hostMatchesDomain(host, "generativelanguage.googleapis.com")) return "Google";
    if (host.includes("dashscope") || host.includes("aliyuncs")) return "Alibaba Cloud";
    if (hostMatchesDomain(host, "deepseek.com")) return "DeepSeek";
    if (hostMatchesDomain(host, "moonshot.ai") || hostMatchesDomain(host, "moonshot.cn")) return "Moonshot AI";
    if (host.includes("zhipu") || host.includes("bigmodel")) return "Zhipu AI";
    if (host.includes("volces") || host.includes("bytepluses")) return "ByteDance Volcano Engine";
    if (host.includes("baidu") || host.includes("qianfan")) return "Baidu";
    if (host.includes("tencent")) return "Tencent Cloud";
    if (hostMatchesDomain(host, "mistral.ai")) return "Mistral AI";
    if (hostMatchesDomain(host, "cohere.com") || hostMatchesDomain(host, "cohere.ai")) return "Cohere";
    if (hostMatchesDomain(host, "x.ai")) return "xAI";
    if (host.includes("bedrock") || host.includes("amazonaws")) return "Amazon Bedrock";
    return undefined;
  } catch {
    return undefined;
  }
}
