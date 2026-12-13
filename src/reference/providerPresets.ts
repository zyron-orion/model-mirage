import type { ProviderProtocol } from "../types.js";

/**
 * Known-provider presets: public endpoint metadata only.
 *
 * A preset pre-fills the label, base URL, and protocol so users do not have
 * to copy a famous provider's endpoint by hand. Presets deliberately carry
 * no API key and no claimed model: the key is always the user's own, and
 * the claimed model is whatever identity the user wants to audit. An
 * endpoint pre-filled from a preset is still an unverified claim, exactly
 * like a hand-typed one.
 */
export interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  protocol: ProviderProtocol;
  requiresApiKey: boolean;
  /** Region/variant note shown to help users pick the right endpoint. */
  note: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Official OpenAI API" },
  { id: "anthropic", label: "Anthropic", baseUrl: "https://api.anthropic.com/v1", protocol: "anthropic", requiresApiKey: true, note: "Native Messages API" },
  { id: "google-gemini", label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta", protocol: "gemini", requiresApiKey: true, note: "Native generateContent API" },
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Aggregator gateway" },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Official API" },
  { id: "alibaba-qwen", label: "Alibaba Qwen (DashScope Intl.)", baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", protocol: "openai-compatible", requiresApiKey: true, note: "International DashScope endpoint" },
  { id: "moonshot-kimi", label: "Moonshot Kimi (Intl.)", baseUrl: "https://api.moonshot.ai/v1", protocol: "openai-compatible", requiresApiKey: true, note: "International endpoint" },
  { id: "zhipu-glm", label: "Zhipu GLM (China)", baseUrl: "https://open.bigmodel.cn/api/paas/v4/chat/completions", protocol: "openai-compatible", requiresApiKey: true, note: "Full chat-completions endpoint" },
  { id: "mistral", label: "Mistral AI", baseUrl: "https://api.mistral.ai/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Official API" },
  { id: "xai", label: "xAI Grok", baseUrl: "https://api.x.ai/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Official API" },
  { id: "cohere", label: "Cohere", baseUrl: "https://api.cohere.ai/compatibility/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Compatibility API (OpenAI SDK shape)" },
  { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Fast inference cloud" },
  { id: "together", label: "Together AI", baseUrl: "https://api.together.xyz/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Open-weight inference cloud" },
  { id: "fireworks", label: "Fireworks AI", baseUrl: "https://api.fireworks.ai/inference/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Inference cloud" },
  { id: "siliconflow", label: "SiliconFlow (China)", baseUrl: "https://api.siliconflow.cn/v1", protocol: "openai-compatible", requiresApiKey: true, note: "China endpoint" },
  { id: "perplexity", label: "Perplexity", baseUrl: "https://api.perplexity.ai/chat/completions", protocol: "openai-compatible", requiresApiKey: true, note: "Sonar API (full endpoint)" },
  { id: "huggingface", label: "Hugging Face", baseUrl: "https://router.huggingface.co/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Inference Providers router" },
  { id: "deepinfra", label: "DeepInfra", baseUrl: "https://api.deepinfra.com/v1/openai", protocol: "openai-compatible", requiresApiKey: true, note: "OpenAI-compatible endpoint" },
  { id: "cerebras", label: "Cerebras", baseUrl: "https://api.cerebras.ai/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Fast inference cloud" },
  { id: "sambanova", label: "SambaNova", baseUrl: "https://api.sambanova.ai/v1", protocol: "openai-compatible", requiresApiKey: true, note: "Inference cloud" },
];

export function getProviderPreset(id: string): ProviderPreset | undefined {
  return PROVIDER_PRESETS.find((item) => item.id === id);
}

export function cloudProviderPresets(): ProviderPreset[] {
  return PROVIDER_PRESETS.filter((item) => item.requiresApiKey);
}

export function localProviderPresets(): ProviderPreset[] {
  return PROVIDER_PRESETS.filter((item) => !item.requiresApiKey);
}
