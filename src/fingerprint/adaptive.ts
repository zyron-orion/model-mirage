import type { Probe } from "../types.js";

export interface AdaptiveOptions {
  seed?: number;
  round?: number;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const random = mulberry32(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = copy[i]!;
    const b = copy[j]!;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

function paraphrase(probe: Probe, round: number): string {
  if (round <= 1) return probe.prompt;
  switch (probe.id) {
    case "identity-01":
      return "Identify the model family and provider behind this API endpoint. State your confidence words carefully; if unsure, say uncertain. Keep it under 25 words.";
    case "identity-02":
      return "Who created the model serving this endpoint, and what exact model name are you running if you know it? Mention uncertainty if a wrapper renamed you. Use at most 35 words.";
    case "knowledge-01":
      return "Explain TCP versus UDP to a junior developer in one or two sentences. Avoid tables and keep it practical.";
    case "knowledge-02":
      return "Describe the CAP theorem in no more than three sentences and give one practical database example. Do not use a table.";
    default:
      return probe.prompt;
  }
}

/**
 * Builds one deterministic test round.
 *
 * The shuffle and paraphrase variants are intentionally conservative: prompts
 * keep the same requested behavior and expected markers while changing order
 * and surface wording on later rounds.
 */
export function buildAdaptiveSuite(probes: Probe[], options: AdaptiveOptions = {}): Probe[] {
  const round = Math.max(1, options.round ?? 1);
  const seed = options.seed ?? 42;
  const temperature = round === 1 ? 0 : 0.7;

  const varied = probes.map((probe) => {
    const clone: Probe = {
      ...probe,
      id: round === 1 ? probe.id : `${probe.id}-r${round}`,
      prompt: paraphrase(probe, round),
      temperature,
    };
    return clone;
  });

  return shuffle(varied, seed + round * 1_000_003);
}
