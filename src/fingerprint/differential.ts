import type { DifferentialComparison, DifferentialProbeComparison, ProviderAssessment } from "../types.js";
import { expectedMatches } from "./observations.js";
import { baseProbeIdOf } from "./dna.js";

function tokenSet(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
}

function jaccard(a: Set<string>, b: Set<string>): number | null {
  if (a.size === 0 && b.size === 0) return 1;
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

function firstByBaseProbe(assessment: ProviderAssessment): Map<string, ProviderAssessment["executions"][number]> {
  const map = new Map<string, ProviderAssessment["executions"][number]>();
  for (const execution of assessment.executions) {
    const key = baseProbeIdOf(execution.probeId);
    if (!map.has(key)) map.set(key, execution);
  }
  return map;
}

/**
 * Differential comparison of two assessments over shared base probes.
 *
 * Differences that coincide with a settings change (temperature/topP) are
 * reported separately from unexplained outcome differences, because a
 * sampling change alone can change answers. Unsupported parameters are
 * never reported as executed: only values recorded on executions count.
 */
export function compareAssessments(
  first: ProviderAssessment,
  second: ProviderAssessment,
): DifferentialComparison {
  const firstByProbe = firstByBaseProbe(first);
  const secondByProbe = firstByBaseProbe(second);
  const shared = [...firstByProbe.keys()].filter((key) => secondByProbe.has(key)).sort();

  const probes: DifferentialProbeComparison[] = [];
  const configDifferences: string[] = [];
  const unexplainedDifferences: string[] = [];
  let sameOutcomes = 0;
  const similarities: number[] = [];

  for (const baseProbeId of shared) {
    const a = firstByProbe.get(baseProbeId)!;
    const b = secondByProbe.get(baseProbeId)!;
    const expectedA = expectedMatches(a);
    const expectedB = expectedMatches(b);
    const contentSimilarity =
      a.ok && b.ok ? jaccard(tokenSet(a.content), tokenSet(b.content)) : null;
    if (contentSimilarity !== null) similarities.push(contentSimilarity);

    const settingsDiffer =
      (a.temperature ?? null) !== (b.temperature ?? null) || (a.topP ?? null) !== (b.topP ?? null);

    const outcomeA = a.ok ? (expectedA ?? true) : false;
    const outcomeB = b.ok ? (expectedB ?? true) : false;
    const sameOutcome = outcomeA === outcomeB;
    if (sameOutcome) sameOutcomes += 1;

    if (settingsDiffer) {
      configDifferences.push(
        `${baseProbeId}: temperature ${a.temperature ?? "unset"} vs ${b.temperature ?? "unset"}, top_p ${a.topP ?? "unset"} vs ${b.topP ?? "unset"}.`,
      );
    }
    if (!sameOutcome) {
      if (settingsDiffer) {
        unexplainedDifferences.push(
          `${baseProbeId}: outcome differs, but sampling settings also differ, so the difference cannot be attributed to the model alone.`,
        );
      } else {
        unexplainedDifferences.push(
          `${baseProbeId}: outcome differs under the same recorded settings (first ${outcomeA ? "pass" : "fail"}, second ${outcomeB ? "pass" : "fail"}).`,
        );
      }
    }

    probes.push({
      baseProbeId,
      okFirst: a.ok,
      okSecond: b.ok,
      expectedFirst: expectedA ?? null,
      expectedSecond: expectedB ?? null,
      contentSimilarity,
      temperatureFirst: a.temperature ?? null,
      temperatureSecond: b.temperature ?? null,
      settingsDiffer,
    });
  }

  return {
    firstVerificationId: first.verificationId,
    secondVerificationId: second.verificationId,
    sharedProbes: shared.length,
    sameOutcomeRate: shared.length ? sameOutcomes / shared.length : null,
    averageContentSimilarity: similarities.length
      ? similarities.reduce((sum, value) => sum + value, 0) / similarities.length
      : null,
    probes,
    configDifferences,
    unexplainedDifferences,
    note: "Content similarity is a word-overlap descriptor, not proof that the same model answered. Differences explained by recorded sampling settings are separated from unexplained differences.",
  };
}
