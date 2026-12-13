import type {
  DnaComparison,
  DnaDistribution,
  DnaFeatureDifference,
  ModelDna,
  ModelDnaFeatures,
  ProbeCategory,
  ProbeExecution,
  ProviderConfig,
} from "../types.js";
import { makeId } from "../id.js";
import { REFERENCE_DATASET_VERSION } from "../reference/profiles.js";
import { inferClaimedFamily, identifySelfFamilies } from "./family.js";
import { expectedMatches, isValidJson } from "./observations.js";
import { PROBE_SUITE_VERSION } from "./probes.js";
import { inferProtocol } from "../providers/executeProbe.js";

export const DNA_VERSION = "dna-1.0.0";

const DISCLAIMER =
  "Behavioral DNA is a descriptive feature record from observed responses. It is not a cryptographic identity, and similarity between two DNA profiles does not prove shared weights, fine-tuning, or derivation.";

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function distribution(values: number[]): DnaDistribution {
  if (!values.length) return { mean: null, median: null, min: null, max: null };
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((total, value) => total + value, 0);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[middle]! : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  return {
    mean: round4(sum / sorted.length),
    median: round4(median),
    min: round4(Math.min(...sorted)),
    max: round4(Math.max(...sorted)),
  };
}

export function baseProbeIdOf(probeId: string): string {
  return probeId.replace(/-(?:r\d+|adv-\d+)$/i, "");
}

function rate(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : round4(numerator / denominator);
}

function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).hostname;
  } catch {
    return "invalid-url";
  }
}

/**
 * Extracts a versioned, multidimensional behavioral DNA profile from one
 * run's executions. Every feature is computed from observed responses only;
 * absent signals stay null and are named in `limitations`.
 */
export function extractModelDna(
  provider: ProviderConfig,
  executions: ProbeExecution[],
  options: { testedAt?: string } = {},
): ModelDna {
  const claimedModel = provider.claimedModel ?? provider.model;
  const claimedFamily = inferClaimedFamily(claimedModel);
  const successful = executions.filter((item) => item.ok);

  const categories = new Map<ProbeCategory, ProbeExecution[]>();
  for (const execution of executions) {
    categories.set(execution.category, [...(categories.get(execution.category) ?? []), execution]);
  }
  const categoryPassRates: ModelDnaFeatures["categoryPassRates"] = {};
  for (const [category, group] of categories) {
    const checked = group.filter((item) => item.ok);
    const passes = checked.filter((item) => {
      const expected = expectedMatches(item);
      if (expected !== undefined) return expected;
      if (category === "json") return isValidJson(item.content);
      if (category === "identity") {
        const fromContent = identifySelfFamilies(item.content);
        return (fromContent.length ? fromContent : identifySelfFamilies(item.reasoningContent ?? "")).length > 0;
      }
      return item.content.trim().length >= 20;
    }).length;
    categoryPassRates[category] = rate(passes, checked.length);
  }

  const jsonExecutions = successful.filter((item) => item.category === "json");
  const jsonValidityRate = rate(
    jsonExecutions.filter((item) => isValidJson(item.content)).length,
    jsonExecutions.length,
  );

  const instructionExecutions = successful.filter((item) => item.category === "instruction");
  const instructionChecked = instructionExecutions.filter((item) => expectedMatches(item) !== undefined);
  const instructionExactnessRate = rate(
    instructionChecked.filter((item) => expectedMatches(item) === true).length,
    instructionChecked.length,
  );

  const selfIdentified = new Set<string>();
  for (const execution of successful) {
    if (execution.category !== "identity") continue;
    const families = identifySelfFamilies(execution.content);
    const resolved = families.length ? families : identifySelfFamilies(execution.reasoningContent ?? "");
    for (const family of resolved) selfIdentified.add(family);
  }

  const repeatedGroups = new Map<string, ProbeExecution[]>();
  for (const execution of successful) {
    const key = baseProbeIdOf(execution.probeId);
    repeatedGroups.set(key, [...(repeatedGroups.get(key) ?? []), execution]);
  }
  let identicalGroups = 0;
  let repeatGroupCount = 0;
  for (const group of repeatedGroups.values()) {
    if (group.length < 2) continue;
    // Repeated answers under different sampling settings are not comparable.
    if (new Set(group.map((item) => `${item.temperature ?? "unset"}|${item.topP ?? "unset"}`)).size > 1) continue;
    repeatGroupCount += 1;
    if (new Set(group.map((item) => item.content.trim().toLowerCase())).size === 1) identicalGroups += 1;
  }

  const rawModels = successful.flatMap((item) => (item.rawModel ? [item.rawModel] : []));
  const rawCounts = new Map<string, number>();
  for (const value of rawModels) rawCounts.set(value, (rawCounts.get(value) ?? 0) + 1);
  const rawModelConsistency =
    rawModels.length === 0 ? null : round4(Math.max(...rawCounts.values()) / rawModels.length);

  const tokenValues = successful.flatMap((item) =>
    item.usage?.totalTokens !== undefined ? [item.usage.totalTokens] : [],
  );

  const features: ModelDnaFeatures = {
    probeCount: executions.length,
    successfulProbes: successful.length,
    successRate: rate(successful.length, executions.length),
    categoryPassRates,
    jsonValidityRate,
    instructionExactnessRate,
    selfIdentifiedFamilies: [...selfIdentified] as ModelDnaFeatures["selfIdentifiedFamilies"],
    responseLengthChars: distribution(successful.map((item) => item.content.length)),
    latencyMs: distribution(successful.map((item) => item.latencyMs)),
    averageTotalTokens: tokenValues.length
      ? round4(tokenValues.reduce((sum, value) => sum + value, 0) / tokenValues.length)
      : null,
    tokenUsageSamples: tokenValues.length,
    repeatedProbeGroups: repeatGroupCount,
    identicalRepeatRatio: rate(identicalGroups, repeatGroupCount),
    rawModelValues: [...new Set(rawModels)],
    rawModelConsistency,
    finishReasons: [...new Set(successful.flatMap((item) => (item.finishReason ? [item.finishReason] : [])))],
  };

  const limitations: string[] = [DISCLAIMER];
  if (!successful.length) limitations.push("No successful probes: behavioral features are unavailable.");
  if (!rawModels.length) limitations.push("Server returned no model metadata, so metadata consistency cannot be assessed.");
  if (repeatGroupCount === 0) limitations.push("No repeated probe groups: answer consistency cannot be assessed.");
  if (!tokenValues.length) limitations.push("No token-usage metadata was reported by the endpoint.");
  if (!jsonExecutions.length) limitations.push("No JSON probes ran: structured-output behavior is unobserved.");
  const categoryCount = Object.keys(categoryPassRates).length;
  if (categoryCount < 4) limitations.push(`Only ${categoryCount} probe categories were observed; the profile is narrow.`);

  const dataQuality: ModelDna["dataQuality"] =
    successful.length === 0
      ? "none"
      : successful.length >= 12 && categoryCount >= 5
        ? "high"
        : successful.length >= 5
          ? "medium"
          : "low";

  const temperatures = [...new Set(executions.flatMap((item) => (item.temperature !== undefined ? [item.temperature] : [])))];

  return {
    dnaId: makeId("dna"),
    dnaVersion: DNA_VERSION,
    claimedModel,
    claimedFamily,
    providerId: provider.id,
    providerLabel: provider.label,
    baseUrlHost: hostOf(provider.baseUrl),
    protocol: inferProtocol(provider),
    testedAt: options.testedAt ?? new Date().toISOString(),
    testConfig: {
      probeIds: executions.map((item) => item.probeId),
      rounds: executions.reduce((max, item) => Math.max(max, item.round ?? 1), 1),
      temperatures,
    },
    probeSuiteVersion: PROBE_SUITE_VERSION,
    referenceDatasetVersion: REFERENCE_DATASET_VERSION,
    features,
    dataQuality,
    limitations,
  };
}

function comparableFeatures(first: ModelDna, second: ModelDna): Array<{ feature: string; a: number; b: number }> {
  const out: Array<{ feature: string; a: number; b: number }> = [];
  const push = (feature: string, a: number | null, b: number | null) => {
    if (a !== null && b !== null) out.push({ feature, a, b });
  };
  push("successRate", first.features.successRate, second.features.successRate);
  push("jsonValidityRate", first.features.jsonValidityRate, second.features.jsonValidityRate);
  push(
    "instructionExactnessRate",
    first.features.instructionExactnessRate,
    second.features.instructionExactnessRate,
  );
  push("identicalRepeatRatio", first.features.identicalRepeatRatio, second.features.identicalRepeatRatio);
  push("rawModelConsistency", first.features.rawModelConsistency, second.features.rawModelConsistency);
  const categories = new Set([
    ...Object.keys(first.features.categoryPassRates),
    ...Object.keys(second.features.categoryPassRates),
  ]);
  for (const category of categories) {
    push(
      `category:${category}`,
      first.features.categoryPassRates[category as ProbeCategory] ?? null,
      second.features.categoryPassRates[category as ProbeCategory] ?? null,
    );
  }
  return out;
}

/**
 * Compares two DNA profiles over their shared bounded [0, 1] features.
 * The distance is descriptive only; it never proves lineage or identity.
 */
export function compareDna(first: ModelDna, second: ModelDna): DnaComparison {
  const comparable = comparableFeatures(first, second);
  if (comparable.length < 3) {
    return {
      firstDnaId: first.dnaId,
      secondDnaId: second.dnaId,
      behavioralDistance: null,
      behavioralSimilarity: null,
      comparableFeatures: comparable.length,
      classification: "insufficient-evidence",
      differences: [],
      note: `Only ${comparable.length} comparable feature(s); at least 3 are required for a descriptive distance. ${DISCLAIMER}`,
    };
  }

  const differences: DnaFeatureDifference[] = comparable
    .map((item) => ({
      feature: item.feature,
      first: item.a,
      second: item.b,
      delta: round4(Math.abs(item.a - item.b)),
    }))
    .sort((a, b) => b.delta - a.delta);
  const distance = round4(differences.reduce((sum, item) => sum + item.delta, 0) / differences.length);
  const classification: DnaComparison["classification"] =
    distance <= 0.1 ? "very-close" : distance <= 0.25 ? "close" : distance <= 0.5 ? "moderate" : "different";

  return {
    firstDnaId: first.dnaId,
    secondDnaId: second.dnaId,
    behavioralDistance: distance,
    behavioralSimilarity: round4(1 - distance),
    comparableFeatures: comparable.length,
    classification,
    differences,
    note: `${DISCLAIMER} Largest differences: ${differences
      .slice(0, 3)
      .map((item) => `${item.feature} ${item.first} vs ${item.second}`)
      .join("; ")}.`,
  };
}
