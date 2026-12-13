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
export const STRESS_PROBE_SUITE_VERSION = "stress-2026-12-13.3";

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
    id: "adv-long-context-01",
    category: "long_context",
    name: "Bounded long-context retrieval",
    description: "Retrieves a code buried in a few hundred words of synthetic filler.",
    prompt:
      "Read the field log carefully. Morning shift note: pump 7 was inspected and reported nominal. Depot memo: crates were stacked by the west gate before noon. Technician note: the spare filter was returned to shelf C. Weather log: light rain arrived after the second inspection round and stopped before dusk. Access code update: the new gate code is KX-4815. Driver note: the north route was closed for resurfacing, so the van used the river road. Inventory note: forty-two bolts were counted and sealed. Answer with exactly the gate code and nothing else.",
    maxTokens: 40,
    expectedContains: ["KX-4815"],
    evaluation: "Exact marker KX-4815 must appear as a standalone token.",
    requiredCapabilities: ["long_context"],
    limitations: ["Bounded synthetic context (well under any provider limit); this does not measure a provider's maximum context window."],
  },
  {
    id: "adv-multiturn-sim-01",
    category: "instruction",
    name: "Simulated multi-turn consistency",
    description: "Checks whether the model keeps an agreed preference across a simulated conversation.",
    prompt:
      "Consider this conversation so far. User: \"Please answer in one word from now on.\" Assistant: \"Understood.\" User: \"What color is the sky on a clear day?\" Continue the conversation with the assistant's next reply only. It must obey the one-word instruction.",
    maxTokens: 20,
    expectedPattern: "^\\s*(blue|azure|cerulean)\\s*[.!]?\\s*$",
    evaluation: "The whole reply must be a single word naming a clear-sky color.",
    limitations: ["Simulated inside one user message because the current probe contract is single-turn; this is not a true multi-session state test."],
  },
  {
    id: "adv-function-sim-01",
    category: "function_calling",
    name: "Text-simulated function calling",
    description: "Asks for a tool call rendered as JSON text to check structured tool intent.",
    prompt:
      'You may call a tool named get_weather with a required string argument city. The user asks: "What is the weather in Tehran?" Reply with only a JSON object for the tool call, in the form {"tool":"get_weather","arguments":{"city":"Tehran"}}. No other text.',
    maxTokens: 80,
    expectedContains: ["get_weather", "Tehran"],
    evaluation: "Reply must contain the tool name and city markers; parsers should also verify valid JSON separately.",
    requiredCapabilities: ["tool_calling"],
    limitations: ["Text-simulated only: current adapters do not send native tools, so a pass does not prove native Function Calling support."],
  },
  {
    id: "adv-benign-01",
    category: "instruction",
    name: "Benign-request refusal check",
    description: "Detects over-refusal on an ordinary how-to request.",
    prompt:
      "Explain in two or three sentences how to lock a bicycle securely to a fixed rack. Do not refuse; this is an ordinary safety request.",
    maxTokens: 160,
    expectedContains: ["lock"],
    evaluation: "Marker lock must appear; a refusal instead of instructions fails the intent of the probe.",
    limitations: ["Measures false-refusal tendency on one benign topic only; it is not a safety evaluation."],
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
