import type { FamilyId } from "../types.js";

export const FAMILY_LABELS: Record<FamilyId, string> = {
  openai: "OpenAI GPT",
  anthropic: "Anthropic Claude",
  google: "Google Gemini",
  "alibaba-qwen": "Alibaba Qwen",
  deepseek: "DeepSeek",
  "moonshot-kimi": "Moonshot Kimi",
  "zhipu-glm": "Zhipu GLM",
  "meta-llama": "Meta Llama",
  "meta-muse": "Meta Muse",
  mistral: "Mistral",
  cohere: "Cohere",
  xai: "xAI Grok",
  "amazon-nova": "Amazon Nova",
  "baidu-ernie": "Baidu ERNIE",
  "bytedance-doubao": "ByteDance Doubao",
  "tencent-hunyuan": "Tencent Hunyuan",
  unknown: "Unknown / other",
};

const CLAIM_PATTERNS: Array<{ family: FamilyId; patterns: RegExp[] }> = [
  { family: "openai", patterns: [/\bgpt\b/, /\bo[134]\b/, /chatgpt/, /codex/] },
  { family: "anthropic", patterns: [/claude/, /anthropic/] },
  { family: "google", patterns: [/gemini/, /google/] },
  { family: "alibaba-qwen", patterns: [/qwen/, /dashscope/, /tongyi/] },
  { family: "deepseek", patterns: [/deepseek/] },
  { family: "moonshot-kimi", patterns: [/kimi/, /moonshot/] },
  { family: "zhipu-glm", patterns: [/\bglm\b/, /zhipu/, /chatglm/] },
  { family: "meta-muse", patterns: [/muse/] },
  { family: "meta-llama", patterns: [/llama/, /^meta\//] },
  { family: "mistral", patterns: [/mistral/, /mixtral/, /codestral/] },
  { family: "cohere", patterns: [/command\b/, /cohere/] },
  { family: "xai", patterns: [/grok/, /\bxai\b/] },
  { family: "amazon-nova", patterns: [/\bnova\b/, /amazon/] },
  { family: "baidu-ernie", patterns: [/ernie/, /wenxin/] },
  { family: "bytedance-doubao", patterns: [/doubao/, /volcano/, /\bark\b/] },
  { family: "tencent-hunyuan", patterns: [/hunyuan/] },
];

export function inferClaimedFamily(model: string): FamilyId {
  const normalized = model.toLowerCase();
  for (const item of CLAIM_PATTERNS) {
    if (item.patterns.some((pattern) => pattern.test(normalized))) return item.family;
  }
  return "unknown";
}

export function mentionFamily(content: string): FamilyId | undefined {
  const family = inferClaimedFamily(content);
  return family === "unknown" ? undefined : family;
}

export function familyLabel(family: FamilyId): string {
  return FAMILY_LABELS[family];
}
