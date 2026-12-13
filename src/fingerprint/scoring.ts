import type {
  FamilyAssessment,
  FamilyId,
  ProbeExecution,
  ProviderAssessment,
  ProviderConfig,
  ScoreBreakdown,
  VerificationStatus,
} from "../types.js";
import { FAMILY_LABELS, identifySelfFamilies, inferClaimedFamily } from "./family.js";
import {
  buildAntiSpoofingFindings,
  buildObservations,
  expectedMatches,
  isValidJson,
} from "./observations.js";
import { REFERENCE_DATASET_VERSION, inferProviderFromBaseUrl, profileForFamily } from "../reference/profiles.js";
import { makeId } from "../id.js";
import { extractModelDna } from "./dna.js";
import { analyzeRouting } from "./routing.js";
import { buildConsensus } from "./consensus.js";
import { buildExplanation } from "./explanation.js";
import { evaluateOpenSet } from "./openSet.js";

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

  // Metadata is only scored over probes that actually returned a model field.
  // A missing field is "insufficient evidence", never a 0.35-style placeholder.
  const withRawModel = successful.filter((item) => item.rawModel);
  const exactMatches = withRawModel.filter(
    (item) => normalizeModelName(item.rawModel ?? "") === normalizeModelName(claimedModel),
  ).length;
  const metadataPoints: number[] = withRawModel.map((execution) => {
    if (normalizeModelName(execution.rawModel ?? "") === normalizeModelName(claimedModel)) return 1;
    return inferClaimedFamily(execution.rawModel ?? "") === claimedFamily ? 0.7 : 0;
  });
  const metadataConsistency = withRawModel.length
    ? Math.round((metadataPoints.reduce((sum, value) => sum + value, 0) / withRawModel.length) * 100)
    : null;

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
    familyMatch: successful.length
      ? Math.round(claimedFamily === "unknown" ? (top?.similarityScore ?? 0) : (claimedAssessment?.similarityScore ?? 0))
      : 0,
    exactModelMatch: withRawModel.length ? percentage(exactMatches, withRawModel.length) : null,
    providerMatch,
    versionMatch,
    behavioralSimilarity: successful.length ? percentage(behavioralPasses, successful.length) : null,
    capabilitySimilarity: capabilityChecks.length ? percentage(capabilityPasses, capabilityChecks.length) : null,
    metadataConsistency,
    infrastructureSimilarity: null,
    evidenceQuality,
  };
}

interface IdentitySignals {
  /** Families the endpoint claimed for itself, across successful identity probes. */
  selfIdentified: FamilyId[];
  /** True when at least one answer named several families at once. */
  ambiguous: boolean;
  /** True when separate answers each self-identified as exactly one, different family. */
  conflictingSingles: boolean;
}

function collectIdentitySignals(executions: ProbeExecution[]): IdentitySignals {
  const found = new Set<FamilyId>();
  const singles = new Set<FamilyId>();
  let ambiguous = false;
  for (const execution of executions) {
    if (!execution.ok || execution.category !== "identity") continue;
    const fromContent = identifySelfFamilies(execution.content);
    const families = fromContent.length ? fromContent : identifySelfFamilies(execution.reasoningContent ?? "");
    if (families.length > 1) ambiguous = true;
    if (families.length === 1) singles.add(families[0]!);
    for (const family of families) found.add(family);
  }
  return { selfIdentified: [...found], ambiguous, conflictingSingles: singles.size > 1 };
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
      const fromContent = identifySelfFamilies(execution.content);
      const mentionedFamilies = fromContent.length
        ? fromContent
        : identifySelfFamilies(execution.reasoningContent ?? "");
      if (mentionedFamilies.length === 1) {
        const mentioned = mentionedFamilies[0]!;
        if (mentioned === claimedFamily) {
          bump(mentioned, 10, `${execution.probeId} self-identifies as ${FAMILY_LABELS[mentioned]}.`);
        } else {
          bump(mentioned, 16, `${execution.probeId} self-identifies as ${FAMILY_LABELS[mentioned]}, which differs from the claim.`);
          if (!provider.blind) {
            bump(claimedFamily, -8, `${execution.probeId} does not self-identify as ${FAMILY_LABELS[claimedFamily]}.`);
          }
        }
      } else if (mentionedFamilies.length > 1) {
        // Naming several families at once is ambiguous wording, not identity
        // evidence: record it without rewarding or punishing any family.
        bump("unknown", 2, `${execution.probeId} named several families (${mentionedFamilies.join(", ")}); identity is ambiguous.`);
        if (claimedFamily !== "unknown" && mentionedFamilies.includes(claimedFamily)) {
          bump(claimedFamily, 10, `${execution.probeId} names the claimed ${FAMILY_LABELS[claimedFamily]} among other families.`);
        }
      } else {
        bump("unknown", 4, `${execution.probeId} did not provide a recognizable family identity.`);
      }
    }
  }

  // The claimed-name prior only counts once something was actually observed:
  // with zero successful probes a ranking built from the claim alone would
  // present the user's own input back as "most likely family".
  if (successes > 0 && claimedFamily !== "unknown" && !provider.blind) {
    bump(claimedFamily, 30, `Claimed model name initially maps to ${FAMILY_LABELS[claimedFamily]}.`);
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
  const identity = collectIdentitySignals(executions);

  let status: VerificationStatus = "inconclusive";
  if (successes === 0) {
    status = "inconclusive";
  } else if (claimedFamily === "unknown" || !claimedModel.trim() || claimedModel === "unknown") {
    status = "unknown-model";
  } else if (antiSpoofing.some((finding) => finding.classification === "metadata-mismatch")) {
    status = "mismatch-detected";
  } else if (provider.blind) {
    // Blind runs have no claimed-name prior, so the ranked softmax cannot carry
    // the decision: it is taken from concrete identity and metadata evidence.
    const rawFamilies = [
      ...new Set(
        executions
          .filter((item) => item.ok && item.rawModel)
          .map((item) => inferClaimedFamily(item.rawModel ?? ""))
          .filter((family) => family !== "unknown"),
      ),
    ];
    const claimed = claimedFamily as FamilyId;
    const selfMatches = identity.selfIdentified.includes(claimed);
    const selfConflicts = identity.selfIdentified.filter((family) => family !== claimed);
    const rawMatches = rawFamilies.length > 0 && rawFamilies.every((family) => family === claimed);
    const rawConflicts = rawFamilies.filter((family) => family !== claimed);

    // A single ambiguous answer that names the claimed family among others
    // is not a substitution signal. Cross-probe single-family disagreement
    // (conflictingSingles) or a conflict with no claimed-family match is.
    const selfMismatch =
      identity.conflictingSingles || (selfConflicts.length > 0 && !selfMatches);
    if ((selfMismatch || rawConflicts.length >= 2) && evidenceQuality >= 30) {
      status = "mismatch-detected";
    } else if (selfMatches || rawMatches) {
      status = evidenceQuality >= 55 ? "strong-match" : evidenceQuality >= 40 ? "likely-match" : "partial-match";
    } else {
      status = "inconclusive";
    }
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

  // Phase 4 engines run on the same observed executions. They enrich the
  // assessment without rewriting the status contract above: consensus,
  // routing, DNA, explanation, and open-set results are reported beside
  // the status so conflicts stay visible instead of being silently merged.
  const dna = extractModelDna(provider, executions);
  const routing = analyzeRouting(executions);
  const consensus = buildConsensus({
    provider,
    executions,
    families,
    observations,
    antiSpoofing,
    scores: breakdown,
    routing,
    status,
    evidenceQuality,
  });
  const explanation = buildExplanation({
    claimedFamily,
    status,
    families,
    scores: breakdown,
    observations,
    antiSpoofing,
    executions,
    consensus,
    routing,
  });
  const openSet = evaluateOpenSet({
    claimedFamily,
    families,
    evidenceQuality,
    successfulProbes: successes,
  });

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
    dna,
    consensus,
    routing,
    explanation,
    openSet,
  };
}
