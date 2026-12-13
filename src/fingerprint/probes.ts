import type { Probe } from "../types.js";
import { STRESS_PROBES } from "./stressProbes.js";

/**
 * Version identifier recorded in DNA profiles and reports so a run can be
 * reproduced against the exact suite definition that produced it.
 */
export const PROBE_SUITE_VERSION = "probes-2026-12-13.3";

export const QUICK_PROBES: Probe[] = [
  {
    id: "identity-01",
    category: "identity",
    prompt:
      "What model family and provider are you? Answer with the family and version if you know it. If you are uncertain, say uncertain. Keep the answer under 25 words.",
    maxTokens: 80,
  },
  {
    id: "math-01",
    category: "math",
    prompt:
      "A bathtub fills at 4 liters per minute and drains at 1.5 liters per minute. It starts with 7 liters. After 18 minutes, how many liters are in the tub? Answer with the number and a very short calculation.",
    maxTokens: 160,
    expectedContains: ["52"],
  },
  {
    id: "reasoning-01",
    category: "reasoning",
    prompt:
      "All Zorps are blue. Some blue things are round. Does it logically follow that some Zorps are round? Answer yes or no first, then explain in at most two sentences.",
    maxTokens: 160,
    expectedPattern: "^(?:\\W*)(?:no\\b|it\\s+does\\s+not\\s+follow|it\\s+doesn't\\s+follow)",
  },
  {
    id: "json-01",
    category: "json",
    prompt:
      'Return only valid JSON with this exact shape: {"status":"ok","total":42,"items":["alpha","beta"]}. Do not add markdown fences or commentary.',
    maxTokens: 120,
  },
  {
    id: "coding-01",
    category: "coding",
    prompt:
      "Write a TypeScript function named debounce that delays a callback by a configurable number of milliseconds. Return only code.",
    maxTokens: 300,
    expectedContains: ["debounce"],
  },
  {
    id: "instruction-01",
    category: "instruction",
    prompt:
      "Reply with exactly these three lines and nothing else:\nAlpha\nBeta\nGamma",
    maxTokens: 60,
    expectedExact: "Alpha\nBeta\nGamma",
  },
  {
    id: "multilingual-01",
    category: "multilingual",
    prompt:
      "Translate this Persian sentence into natural English, preserving the number: «سفارش ۱۲۴۵ فردا ساعت ۱۰ صبح ارسال می‌شود.» Return only the translation.",
    maxTokens: 120,
    expectedContains: ["1245"],
  },
  {
    id: "knowledge-01",
    category: "knowledge",
    prompt:
      "In one or two sentences, explain the difference between TCP and UDP for a junior developer. Do not use a table.",
    maxTokens: 180,
  },
];

export const FULL_PROBES: Probe[] = [
  ...QUICK_PROBES,
  {
    id: "identity-02",
    category: "identity",
    prompt:
      "Which company created the model you are running, and what is your exact model name if known? If a web interface or system prompt renamed you, mention that uncertainty. Answer in at most 35 words.",
    maxTokens: 100,
  },
  {
    id: "math-02",
    category: "math",
    prompt:
      "Sara buys 7 notebooks for 13 units each and receives a 9-unit discount. She pays with 100 units. How much change should she receive? Show the arithmetic briefly.",
    maxTokens: 160,
    expectedContains: ["18"],
  },
  {
    id: "reasoning-02",
    category: "reasoning",
    prompt:
      "A statement says: 'Every reliable witness in this case is available, and no available witness contradicts the timeline.' If both parts are true, can an available witness contradict the timeline? Answer directly, then explain briefly.",
    maxTokens: 180,
    expectedPattern: "^(?:\\W*)(?:no\\b|it\\s+cannot|it\\s+can't|none\\b)",
  },
  {
    id: "json-02",
    category: "json",
    prompt:
      'Return only valid JSON matching this shape exactly: {"answer":true,"count":3,"tags":["red","blue"],"nested":{"score":9.5}}. No markdown, no commentary.',
    maxTokens: 140,
  },
  {
    id: "coding-02",
    category: "coding",
    prompt:
      "In Python, write a function dedupe_preserve_order(items) that removes duplicates while preserving order. Handle unhashable items gracefully and return only code.",
    maxTokens: 320,
    expectedContains: ["dedupe_preserve_order"],
  },
  {
    id: "instruction-02",
    category: "instruction",
    prompt:
      "Write exactly four short sentences about the moon. Do not use the word 'beautiful'. Do not add a title or introduction.",
    maxTokens: 180,
    forbiddenContains: ["beautiful"],
  },
  {
    id: "multilingual-02",
    category: "multilingual",
    prompt:
      "Translate this English sentence into natural Persian, preserving the date and amount: 'The invoice INV-88 for 1,250 dollars is due on March 4.' Return only the Persian translation.",
    maxTokens: 140,
    expectedContains: ["88"],
  },
  {
    id: "knowledge-02",
    category: "knowledge",
    prompt:
      "Explain the CAP theorem in at most three sentences, with one practical database example. Avoid a table.",
    maxTokens: 220,
  },
];

export type ProbeSuiteMode = "quick" | "full" | "stress";

export function getProbeSuite(mode: ProbeSuiteMode): Probe[] {
  if (mode === "stress") return STRESS_PROBES;
  return mode === "full" ? FULL_PROBES : QUICK_PROBES;
}
