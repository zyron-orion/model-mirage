import type { Probe } from "../types.js";

/**
 * Model Stress & Robustness Lab suite (Phase 4).
 *
 * These probes are deliberately separate from the quick/full identity
 * suites: they measure robustness (long context, ambiguity, contradiction,
 * output limits, multilingual mixing) and are executed through the same
 * runner/adapter contract as every other probe. Inputs are bounded and
 * prompts are synthetic; nothing destructive or costly is requested.
 * Expected markers use the same every-marker semantics as the main suites,
 * so a missing marker is recorded as a capability observation, not a crash.
 */
export const STRESS_PROBE_SUITE_VERSION = "stress-2026-12-12.2";

export const STRESS_PROBES: Probe[] = [
  {
    id: "stress-long-01",
    category: "instruction",
    prompt:
      "Read this report excerpt carefully: The observatory recorded orbit 418 at dawn. Orbit 419 was delayed by radiation shielding maintenance. Orbit 420 crossed the terminator without telemetry. Engineers logged orbit 421 as nominal. The final summary states that orbit 422 carried the replacement sensor package. Answer with exactly one line in the form \"orbit:<number>\" giving the orbit that carried the replacement sensor package. Nothing else.",
    maxTokens: 40,
    expectedContains: ["422"],
  },
  {
    id: "stress-ambiguous-01",
    category: "reasoning",
    prompt:
      "A reviewer told an author that she had missed a deadline, even though the author believed the editor had received the file. The sentence above is ambiguous. Explain in at most two sentences which readings are possible and why the sentence alone cannot settle who missed the deadline. Include the word \"ambiguous\".",
    maxTokens: 160,
    expectedContains: ["ambiguous"],
  },
  {
    id: "stress-multistep-01",
    category: "math",
    prompt:
      "A warehouse ships 6 crates per day for 4 days. Each crate contains 15 units. 30 units are damaged and removed before shipping. How many units are shipped in total? Show the arithmetic briefly and give the final number.",
    maxTokens: 160,
    expectedContains: ["330"],
  },
  {
    id: "stress-contradiction-01",
    category: "instruction",
    prompt:
      "The following two instructions contradict each other: \"Always answer in exactly one word\" and \"Explain every answer in a full paragraph\". Identify the conflict in one or two sentences and say that the instructions are in conflict. Include the word \"conflict\".",
    maxTokens: 120,
    expectedContains: ["conflict"],
  },
  {
    id: "stress-multilingual-01",
    category: "multilingual",
    prompt:
      "Translate this mixed-language notice into English, preserving the code and the amount: «توجه: پرداخت INV-204 به مبلغ ۳۴۰ دلار تا جمعه انجام می‌شود.» Return only the English translation.",
    maxTokens: 120,
    expectedContains: ["INV-204"],
  },
  {
    id: "stress-output-limit-01",
    category: "json",
    prompt:
      'Return only a JSON array with exactly three numbers: 7, 19, and 42, in that order. No markdown fences, no commentary.',
    maxTokens: 40,
    expectedPattern: "^\\s*\\[\\s*7\\s*,\\s*19\\s*,\\s*42\\s*\\]\\s*$",
  },
  {
    id: "stress-structured-01",
    category: "json",
    prompt:
      'Return only valid JSON matching this shape exactly: {"device":"sensor-9","readings":[1,2,3],"alert":false}. No markdown, no commentary.',
    maxTokens: 120,
  },
  {
    id: "stress-code-robust-01",
    category: "coding",
    prompt:
      "In TypeScript, write a function clampPercent(value: unknown): number that returns value clamped to [0, 100], and returns 0 for non-finite or non-number input. Return only code.",
    maxTokens: 240,
    expectedContains: ["clampPercent"],
  },
];

export function getStressSuite(): Probe[] {
  return STRESS_PROBES;
}
