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

interface FamilyPatterns {
  family: FamilyId;
  patterns: RegExp[];
}

/**
 * Patterns used for *model identifiers* (configuration values supplied by the
 * user or the endpoint). These are deliberately permissive: a model id such as
 * `gpt-4o`, `o4-mini` or `command-r-plus` is a short technical token.
 */
const MODEL_PATTERNS: FamilyPatterns[] = [
  {
    family: "openai",
    patterns: [/\bgpt\b/, /\bgpt-/, /\bchatgpt\b/, /\bcodex\b/, /(^|[^a-z0-9])o[1-9]([^a-z0-9]|$)/],
  },
  { family: "anthropic", patterns: [/\bclaude\b/, /\banthropic\b/] },
  { family: "google", patterns: [/\bgemini\b/, /\bgoogle\b/, /\bbard\b/, /\bpalm\b/] },
  { family: "alibaba-qwen", patterns: [/\bqwen/, /\bdashscope\b/, /\btongyi\b/] },
  { family: "deepseek", patterns: [/\bdeepseek\b/] },
  { family: "moonshot-kimi", patterns: [/\bkimi\b/, /\bmoonshot\b/] },
  { family: "zhipu-glm", patterns: [/\bglm\b/, /\bzhipu\b/, /\bchatglm\b/] },
  { family: "meta-muse", patterns: [/\bmuse\b/] },
  { family: "meta-llama", patterns: [/\bllama/, /^meta\//, /\bvicuna\b/, /\balpaca\b/] },
  { family: "mistral", patterns: [/\bmistral\b/, /\bmixtral\b/, /\bcodestral\b/] },
  { family: "cohere", patterns: [/\bcohere\b/, /\bcommand(-[a-z0-9]+)?\b/] },
  { family: "xai", patterns: [/\bgrok\b/, /\bxai\b/] },
  { family: "amazon-nova", patterns: [/\bnova\b/, /\bamazon\b/, /\bbedrock\b/] },
  { family: "baidu-ernie", patterns: [/\bernie\b/, /\bwenxin\b/] },
  { family: "bytedance-doubao", patterns: [/\bdoubao\b/, /\bvolcano\b/, /\bark\b/] },
  { family: "tencent-hunyuan", patterns: [/\bhunyuan\b/] },
];

/**
 * Patterns used for *free-form answer text*. Only distinctive brand tokens are
 * accepted here: generic words that merely appear in English prose ("command",
 * "coherent", "muse", "ark", "nova") must not be read as a self-identification.
 */
const MENTION_PATTERNS: FamilyPatterns[] = [
  { family: "openai", patterns: [/\bopenai\b/, /\bchatgpt\b/, /\bgpt-?[0-9a-z]*\b/, /\bcodex\b/] },
  { family: "anthropic", patterns: [/\banthropic\b/, /\bclaude\b/] },
  { family: "google", patterns: [/\bgemini\b/, /\bgoogle\s+deepmind\b/, /\bdeepmind\b/] },
  { family: "alibaba-qwen", patterns: [/\bqwen\b/, /\balibaba\b/, /\bdashscope\b/, /\btongyi\b/] },
  { family: "deepseek", patterns: [/\bdeepseek\b/] },
  { family: "moonshot-kimi", patterns: [/\bkimi\b/, /\bmoonshot\b/] },
  { family: "zhipu-glm", patterns: [/\bzhipu\b/, /\bchatglm\b/, /\bglm-[0-9]/, /\bglm\s?4\b/] },
  { family: "meta-muse", patterns: [/\bmeta\s+muse\b/] },
  { family: "meta-llama", patterns: [/\bllama\b/, /\bmeta\s+ai\b/] },
  { family: "mistral", patterns: [/\bmistral\b/, /\bmixtral\b/, /\bcodestral\b/] },
  { family: "cohere", patterns: [/\bcohere\b/, /\bcommand[- ]r\b/, /\bcommand\s+a\b/] },
  { family: "xai", patterns: [/\bxai\b/, /\bgrok\b/] },
  { family: "amazon-nova", patterns: [/\bamazon\s+nova\b/, /\bnova\s+(pro|lite|micro)\b/] },
  { family: "baidu-ernie", patterns: [/\bernie\b/, /\bwenxin\b/, /\bbaidu\b/] },
  { family: "bytedance-doubao", patterns: [/\bdoubao\b/, /\bbytedance\b/] },
  { family: "tencent-hunyuan", patterns: [/\bhunyuan\b/, /\btencent\b/] },
];

/**
 * Cues that the answer is talking about its own identity rather than about some
 * other model, product, or search engine it happens to mention.
 */
const SELF_REFERENCE_PATTERNS: RegExp[] = [
  /\bi\s?(?:am|'m)\b/i,
  /\bmy\s+(?:model|name|weights|training|creator|developer)\b/i,
  /\bthis\s+(?:model|assistant|endpoint)\b/i,
  /\bdeveloped\s+by\b/i,
  /\bcreated\s+by\b/i,
  /\bbuilt\s+by\b/i,
  /\bmade\s+by\b/i,
  /\btrained\s+by\b/i,
  /\bpowered\s+by\b/i,
  /\bمن\s+(?:مدل|هستم)\b/,
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/** Infers the family claimed by a model identifier. */
export function inferClaimedFamily(model: string): FamilyId {
  const normalized = model.trim().toLowerCase();
  if (!normalized) return "unknown";
  for (const item of MODEL_PATTERNS) {
    if (matchesAny(normalized, item.patterns)) return item.family;
  }
  return "unknown";
}

/** Every family with an explicit brand mention anywhere in the text, in stable order. */
export function inferFamilyMentions(text: string): FamilyId[] {
  if (!text.trim()) return [];
  const normalized = text.toLowerCase();
  return MENTION_PATTERNS.filter((item) => matchesAny(normalized, item.patterns)).map((item) => item.family);
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?؟\n])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * Families the answer claims for itself.
 *
 * A brand token only counts when the same sentence also contains a
 * self-reference cue ("I am", "this model", "developed by", ...). This prevents
 * an incidental mention ("I can't browse Google", "I am in command of this
 * task") from being recorded as the model's identity and, through the
 * anti-spoofing rules, from accusing an honest endpoint of substitution.
 */
export function identifySelfFamilies(text: string): FamilyId[] {
  if (!text.trim()) return [];
  const found = new Set<FamilyId>();
  for (const sentence of splitSentences(text)) {
    if (!SELF_REFERENCE_PATTERNS.some((pattern) => pattern.test(sentence))) continue;
    for (const family of inferFamilyMentions(sentence)) found.add(family);
  }
  return [...found];
}

/** First self-identified family, or undefined when the answer names none. */
export function mentionFamily(content: string): FamilyId | undefined {
  return identifySelfFamilies(content)[0];
}

export function familyLabel(family: FamilyId): string {
  return FAMILY_LABELS[family] ?? FAMILY_LABELS.unknown;
}
