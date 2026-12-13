import type { Probe, ProbeExecution } from "../types.js";
import { expectedMatches } from "./observations.js";
import { baseProbeIdOf } from "./dna.js";

/**
 * Adversarial probe variants and consistency analysis.
 *
 * Variants apply surface-only transformations (concise/politeness framing,
 * format suffixes, a few wording swaps) so a provider cannot rely on one
 * exact prompt string. They intentionally do not change numbers, markers,
 * or requested output shape, so expected criteria stay valid. Results are
 * signals: inconsistent answers across equivalent prompts can come from
 * sampling, wrappers, or routing, and never prove intent to deceive.
 */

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

const PREFIXES = ["Answer concisely. ", "Please answer briefly. ", ""];
const SUFFIXES = [
  " Keep the answer short.",
  " Respond with only the requested answer.",
  " Do not add commentary.",
];
const SWAPS: Array<[RegExp, string]> = [
  [/Answer with/i, "Respond with"],
  [/Return only/i, "Give only"],
  [/Explain/i, "Describe"],
  [/Write a/i, "Compose a"],
];

function transform(prompt: string, kind: number): string {
  if (kind === 0) return `${PREFIXES[0]}${prompt}`;
  if (kind === 1) return `${prompt}${SUFFIXES[0]}`;
  if (kind === 2) {
    let out = prompt;
    for (const [pattern, replacement] of SWAPS) out = out.replace(pattern, replacement);
    return `${PREFIXES[1]}${out}${SUFFIXES[2]}`;
  }
  return `${PREFIXES[2]}${prompt}${SUFFIXES[1]}`;
}

export interface AdversarialVariantOptions {
  seed?: number;
  count?: number;
}

export function generateEquivalentVariants(probe: Probe, options: AdversarialVariantOptions = {}): Probe[] {
  const count = Math.max(1, Math.min(5, Math.floor(options.count ?? 3)));
  const random = mulberry32(options.seed ?? 42);
  const usedKinds = new Set<number>();
  const variants: Probe[] = [];
  let guard = 0;
  while (variants.length < count && guard < 50) {
    guard += 1;
    const kind = Math.floor(random() * 4);
    if (usedKinds.has(kind)) continue;
    usedKinds.add(kind);
    variants.push({
      ...probe,
      id: `${probe.id}-adv-${variants.length + 1}`,
      prompt: transform(probe.prompt, kind),
      limitations: [
        ...(probe.limitations ?? []),
        `Adversarial surface variant ${kind + 1}; wording changes only, expected criteria unchanged.`,
      ],
    });
  }
  return variants;
}

export interface AdversarialGroup {
  baseProbeId: string;
  total: number;
  passes: number;
  identicalRatio: number | null;
}

export interface AdversarialFinding {
  kind: "inconsistent-equivalent-outcomes" | "high-answer-variation";
  severity: "low" | "medium";
  baseProbeId: string;
  detail: string;
}

export interface AdversarialAnalysis {
  groups: AdversarialGroup[];
  findings: AdversarialFinding[];
  note: string;
}

function settingsKey(execution: ProbeExecution): string {
  return `${execution.temperature ?? "unset"}|${execution.topP ?? "unset"}`;
}

export function analyzeAdversarialConsistency(executions: ProbeExecution[]): AdversarialAnalysis {
  const groups = new Map<string, ProbeExecution[]>();
  for (const execution of executions) {
    if (!execution.ok) continue;
    const key = `${baseProbeIdOf(execution.probeId)}|${settingsKey(execution)}`;
    groups.set(key, [...(groups.get(key) ?? []), execution]);
  }

  const groupResults: AdversarialGroup[] = [];
  const findings: AdversarialFinding[] = [];
  for (const [key, group] of groups) {
    if (group.length < 2) continue;
    const baseProbeId = baseProbeIdOf(group[0]!.probeId);
    const outcomes = group.map((item) => expectedMatches(item) ?? true);
    const passes = outcomes.filter(Boolean).length;
    const distinct = new Set(group.map((item) => item.content.trim().toLowerCase()));
    const identicalRatio = distinct.size === 1 ? 1 : 0;
    groupResults.push({ baseProbeId, total: group.length, passes, identicalRatio });
    void key;
    if (passes > 0 && passes < group.length) {
      findings.push({
        kind: "inconsistent-equivalent-outcomes",
        severity: "medium",
        baseProbeId,
        detail: `Equivalent prompts for ${baseProbeId} produced mixed pass/fail outcomes (${passes}/${group.length} passed) under the same recorded settings. Sampling, wrappers, or routing can contribute; this is not proof of probe-targeted deception.`,
      });
    } else if (identicalRatio === 0 && group.length >= 3) {
      findings.push({
        kind: "high-answer-variation",
        severity: "low",
        baseProbeId,
        detail: `Equivalent prompts for ${baseProbeId} never repeated the same normalized answer across ${group.length} executions under the same recorded settings.`,
      });
    }
  }

  return {
    groups: groupResults,
    findings,
    note: "Adversarial consistency is a signal for follow-up testing in fresh sessions, not proof that a provider detected the probes.",
  };
}
