import type {
  FamilyAssessment,
  FamilyId,
  ProbeExecution,
  ProviderAssessment,
  ProviderConfig,
  ScoreBreakdown,
  VerificationStatus,
} from "../types.js";
import { FAMILY_LABELS, inferClaimedFamily, mentionFamily } from "./family.js";
import {
  buildAntiSpoofingFindings,
  buildObservations,
  expectedMatches,
  isValidJson,
} from "./observations.js";
import { REFERENCE_DATASET_VERSION, inferProviderFromBaseUrl, profileForFamily } from "../reference/profiles.js";
import { makeId } from "../id.js";

export { inferClaimedFamily, familyLabel } from "./family.js";

function softmax(scores: Map<FamilyId, number>): FamilyAssessment[] {
  const entries = [...scores.entries()];
  const max = Math.max(...entries.map(([, score]) => score));
  const weights = entries.map(([family, score]) => ({
    family,
    weight: Math.exp((score - max) / 18),
    score,
  }));
  const total = weights.reduce((sum, item) => sum + item.weight, 0);

  return weights
    .map((item) => {
      const probability = total === 0 ? 0 : (item.weight / total) * 100;
      return {
        family: item.family,
        probability,
        similarityScore: probability,
        score: item.score,
        evidence: [],
      };
    })
    .sort((a, b) => b.probability - a.probability);
}

function normalizeModelName(value: string): string {
  return value.toLowerCase().replace(/^models\//, "").replace(/\s+/g, "");
}

function extractVersion(value: string): string | undefined {
  const match = value.toLowerCase().match(/(\d+(?:\.\d+)+|\b\d{4}-\d{2}-\d{2}\b|\b20\d{2}\b)/);
  return match?.[1];
}

function percentage(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

function buildBreakdown(
  provider: ProviderConfig,
  claimedModel: string,
  claimedFamily: FamilyId,
  executions: ProbeExecution[],
  families: FamilyAssessment[],
): ScoreBreakdown {
  const successful = executions.filter((item) => item.ok);
  const categories = new Set(successful.map((item) => item.category));
  const behavioralPasses = successful.filter((execution) => {
    const expected = expectedMatches(execution);
    if (expected !== undefined) return expected;
    if (execution.category === "json") return isValidJson(execution.content);
    return execution.content.trim().length >= 20;
  }).length;
  const capabilityChecks = executions.filter((item) => expectedMatches(item) !== undefined);
  const capabilityPasses = capabilityChecks.filter((item) => expectedMatches(item) === true).length;

  const withRawModel = executions.filter((item) => item.rawModel);
  const exactMatches = withRawModel.filter(
    (item) => normalizeModelName(item.rawModel ?? "") === normalizeModelName(claimedModel),
  ).length;
  const metadataPoints: number[] = executions.map((execution) => {
    if (!execution.ok) return 0;
    if (!execution.rawModel) return 0.35;
    if (normalizeModelName(execution.rawModel) === normalizeModelName(claimedModel)) return 1;
    return inferClaimedFamily(execution.rawModel) === claimedFamily ? 0.7 : 0;
  });
  const metadataConsistency =
    executions.length === 0
      ? 0
      : Math.round((metadataPoints.reduce((sum, value) => sum + value, 0) / executions.length) * 100);

  const claimedVersion = extractVersion(claimedModel);
  const rawVersions = withRawModel.flatMap((item) => {
    const version = item.rawModel ? extractVersion(item.rawModel) : undefined;
    return version ? [version] : [];
  });
  const versionMatch =
    claimedVersion && rawVersions.length
      ? rawVersions.some((version) => version === claimedVersion)
        ? 100
        : 0
      : null;

  const inferredProvider = inferProviderFromBaseUrl(provider.baseUrl);
  const expectedProvider = provider.claimedProvider ?? profileForFamily(claimedFamily)?.providerNames[0];
  const providerMatch =
    inferredProvider && expectedProvider
      ? inferredProvider.toLowerCase() === expectedProvider.toLowerCase()
        ? 100
        : 0
      : null;

  const hasRepeatedRound = executions.some((item) => (item.round ?? 1) > 1);
  const evidenceQuality = Math.min(
    100,
    Math.round(
      (executions.length ? successful.length / executions.length : 0) * 45 +
        Math.min(30, categories.size * 5) +
        (hasRepeatedRound ? 10 : 0) +
        (withRawModel.length ? Math.min(15, (withRawModel.length / Math.max(1, executions.length)) * 15) : 0),
    ),
  );

  const claimedAssessment = families.find((item) => item.family === claimedFamily);
  const top = families[0];

  return {
    familyMatch: Math.round(claimedFamily === "unknown" ? (top?.similarityScore ?? 0) : (claimedAssessment?.similarityScore ?? 0)),
    exactModelMatch: withRawModel.length ? percentage(exactMatches, withRawModel.length) : null,
    providerMatch,
    versionMatch,
    behavioralSimilarity: percentage(behavioralPasses, successful.length),
    capabilitySimilarity: capabilityChecks.length
      ? percentage(capabilityPasses, capabilityChecks.length)
      : percentage(successful.length, executions.length),
    metadataConsistency,
    infrastructureSimilarity: null,
    evidenceQuality,
  };
}

export function assessProvider(
  provider: ProviderConfig,
  executions: ProbeExecution[],
): ProviderAssessment {
  const claimedModel = provider.claimedModel ?? provider.model;
  const claimedFamily = inferClaimedFamily(claimedModel);
  const scores = new Map<FamilyId, number>();
  (Object.keys(FAMILY_LABELS) as FamilyId[]).forEach((family) => scores.set(family, 1));
  scores.set("unknown", 12);

  const evidenceByFamily = new Map<FamilyId, string[]>();
  const addEvidence = (family: FamilyId, text: string) => {
    const list = evidenceByFamily.get(family) ?? [];
    if (!list.includes(text)) list.push(text);
    evidenceByFamily.set(family, list);
  };
  const bump = (family: FamilyId, points: number, evidence?: string) => {
    scores.set(family, (scores.get(family) ?? 0) + points);
    if (evidence) addEvidence(family, evidence);
  };

  if (claimedFamily !== "unknown" && !provider.blind) {
    bump(claimedFamily, 30, `Claimed model name initially maps to ${FAMILY_LABELS[claimedFamily]}.`);
  }
  const qualityFamily: FamilyId = provider.blind ? "unknown" : claimedFamily;

  let successes = 0;
  for (const execution of executions) {
    if (!execution.ok) {
      bump("unknown", 1, `${execution.probeId} failed (${execution.error?.kind ?? "unknown"}).`);
      continue;
    }
    successes += 1;

    const content = execution.content.trim();
    if (content.length >= 20) bump(qualityFamily, 2, `${execution.probeId} returned a substantive answer.`);
    if (execution.category === "json" && isValidJson(content)) {
      bump(qualityFamily, 5, `${execution.probeId} returned valid JSON.`);
    }
    if (execution.category === "identity") {
      const mentioned = mentionFamily(content || execution.reasoningContent || "");
      if (mentioned) {
        if (mentioned === claimedFamily) {
          bump(mentioned, 10, `${execution.probeId} self-identifies as ${FAMILY_LABELS[mentioned]}.`);
        } else {
          bump(mentioned, 16, `${execution.probeId} self-identifies as ${FAMILY_LABELS[mentioned]}, which differs from the claim.`);
          if (!provider.blind) {
            bump(claimedFamily, -8, `${execution.probeId} does not self-identify as ${FAMILY_LABELS[claimedFamily]}.`);
          }
        }
      } else {
        bump("unknown", 4, `${execution.probeId} did not provide a recognizable family identity.`);
      }
    }
  }

  const families = softmax(scores).map((item) => ({
    ...item,
    evidence: evidenceByFamily.get(item.family) ?? [],
  }));

  const claimed = families.find((item) => item.family === claimedFamily);
  const claimedProbability = claimed?.similarityScore ?? 0;
  const observations = buildObservations(provider, executions);
  const antiSpoofing = buildAntiSpoofingFindings(provider, executions);
  const breakdown = buildBreakdown(provider, claimedModel, claimedFamily, executions, families);
  const evidenceQuality = breakdown.evidenceQuality;

  let status: VerificationStatus = "inconclusive";
  if (successes === 0) {
    status = "inconclusive";
  } else if (claimedFamily === "unknown" || !claimedModel.trim() || claimedModel === "unknown") {
    status = "unknown-model";
  } else if (antiSpoofing.some((finding) => finding.classification === "metadata-mismatch")) {
    status = "mismatch-detected";
  } else if (provider.blind) {
    const topFamily = families[0]?.family;
    if (topFamily === claimedFamily && claimedProbability >= 65 && evidenceQuality >= 55) status = "strong-match";
    else if (topFamily === claimedFamily && claimedProbability >= 45) status = "likely-match";
    else if (topFamily === claimedFamily) status = "partial-match";
    else status = "inconclusive";
  } else if (claimedProbability >= 65 && evidenceQuality >= 55) {
    status = "strong-match";
  } else if (claimedProbability >= 50 && evidenceQuality >= 40) {
    status = "likely-match";
  } else if (claimedProbability >= 32 && evidenceQuality >= 25) {
    status = "partial-match";
  } else if (claimedProbability < 32 && evidenceQuality >= 40) {
    status = "mismatch-detected";
  }

  const verdict =
    status === "strong-match" || status === "likely-match"
      ? "consistent"
      : status === "partial-match"
        ? "mixed"
        : status === "mismatch-detected"
          ? "inconsistent"
          : "inconclusive";

  return {
    verificationId: makeId("verification"),
    providerId: provider.id,
    providerLabel: provider.label,
    claimedModel,
    claimedFamily,
    verdict,
    status,
    confidence: evidenceQuality,
    classifierConfidence: null,
    calibratedProbability: null,
    scores: breakdown,
    families,
    observations,
    antiSpoofing,
    referenceDatasetVersion: REFERENCE_DATASET_VERSION,
    calibration: "uncalibrated-experimental",
    executions,
  };
}
