import type { Probe, ProbeCategory, ProbeExecution } from "../types.js";
import { expectedMatches } from "./observations.js";
import { baseProbeIdOf } from "./dna.js";

export interface AdaptiveOptions {
  seed?: number;
  round?: number;
  /**
   * Opt-in temperature variation for later rounds. Off by default: forcing a
   * higher temperature makes answers differ by construction, and any variation
   * detector downstream would then report the tool's own setting as a signal.
   */
  varyTemperature?: boolean;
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
  const temperature = options.varyTemperature && round > 1 ? 0.7 : 0;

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

export interface BenchmarkPlan {
  planned: Array<{ probe: Probe; reason: string }>;
  gaps: string[];
  shouldStop: boolean;
  stopReason: string | null;
}

export interface BenchmarkPlanInput {
  executions: ProbeExecution[];
  evidenceQuality: number;
  suite: Probe[];
  /** Total request budget for observed + planned executions. */
  maxRequests?: number;
}

/**
 * Adaptive benchmark intelligence: inspects what a run has already shown
 * and plans the next probes that would add the most information (missing
 * categories first, then failed capability checks, then a consistency
 * repeat). Stops when evidence is sufficient or the request budget is
 * exhausted. The plan is deterministic for the same observed executions,
 * which keeps supplementary testing reproducible.
 */
export function planNextBenchmarks(input: BenchmarkPlanInput): BenchmarkPlan {
  const { executions, evidenceQuality, suite } = input;
  const successful = executions.filter((item) => item.ok);
  const gaps: string[] = [];

  const successfulCategories = new Set(successful.map((item) => item.category));
  const suiteCategories = [...new Set(suite.map((item) => item.category))] as ProbeCategory[];
  const missingCategories = suiteCategories.filter((category) => !successfulCategories.has(category));
  for (const category of missingCategories) gaps.push(`Category "${category}" has no successful probe.`);

  const failedChecked = executions.filter((item) => item.ok && expectedMatches(item) === false);
  if (failedChecked.length) {
    gaps.push(`${failedChecked.length} capability probe(s) missed their expected marker.`);
  }

  const repeatGroups = new Map<string, number>();
  for (const execution of successful) {
    const key = baseProbeIdOf(execution.probeId);
    repeatGroups.set(key, (repeatGroups.get(key) ?? 0) + 1);
  }
  const hasRepeat = [...repeatGroups.values()].some((count) => count >= 2);
  if (!hasRepeat && executions.length > 0) gaps.push("No probe was repeated, so consistency is unobserved.");

  if (evidenceQuality < 55) gaps.push(`Evidence quality is ${evidenceQuality}, below the 55 sufficiency threshold.`);

  const budgetExhausted =
    input.maxRequests !== undefined && executions.length >= input.maxRequests;
  if (budgetExhausted) {
    return {
      planned: [],
      gaps,
      shouldStop: true,
      stopReason: `Request budget reached (${executions.length}/${input.maxRequests} executions); no further probes are planned.`,
    };
  }

  const remainingBudget =
    input.maxRequests === undefined ? Number.POSITIVE_INFINITY : input.maxRequests - executions.length;

  const planned: BenchmarkPlan["planned"] = [];
  const seenBaseIds = new Set<string>();
  const offer = (probe: Probe | undefined, reason: string) => {
    if (!probe || planned.length >= remainingBudget) return;
    const baseId = baseProbeIdOf(probe.id);
    if (seenBaseIds.has(baseId)) return;
    seenBaseIds.add(baseId);
    planned.push({ probe: { ...probe }, reason });
  };

  for (const category of missingCategories) {
    offer(suite.find((probe) => probe.category === category), `Cover missing category "${category}".`);
  }
  for (const failed of failedChecked) {
    const baseId = baseProbeIdOf(failed.probeId);
    offer(
      suite.find((probe) => probe.id === baseId),
      `Re-check failed capability probe ${baseId} to distinguish a flaky answer from a stable weakness.`,
    );
  }
  if (!hasRepeat && successful.length > 0) {
    offer(suite[0], "Repeat one already-run probe to measure answer consistency.");
  }

  const sufficient =
    evidenceQuality >= 70 &&
    missingCategories.length === 0 &&
    failedChecked.length === 0 &&
    hasRepeat;

  return {
    planned: sufficient ? [] : planned,
    gaps,
    shouldStop: sufficient,
    stopReason: sufficient
      ? "Evidence is sufficient: all categories covered, no failed capability checks, and at least one repeat observed."
      : null,
  };
}
