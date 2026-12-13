import type { FamilyAssessment, FamilyId, OpenSetResult } from "../types.js";

export interface OpenSetInput {
  claimedFamily: FamilyId;
  families: FamilyAssessment[];
  evidenceQuality: number;
  successfulProbes: number;
}

const NOTE =
  "Open-set recognition reports an unknown only from observed evidence. It never invents a model name for an endpoint outside the reference set; a human must review and confirm any new reference profile.";

/**
 * Decides whether the run is best treated as an unknown model outside the
 * claimed/reference families, and records a pending-manual-review candidate
 * instead of fabricating a group name.
 */
export function evaluateOpenSet(input: OpenSetInput): OpenSetResult {
  const { claimedFamily, families, evidenceQuality, successfulProbes } = input;
  const top = families[0];
  const claimed = families.find((item) => item.family === claimedFamily);
  const claimedScore = claimed?.similarityScore ?? 0;
  const topScore = top?.similarityScore ?? 0;

  let isUnknown = false;
  let reason: string;
  if (successfulProbes === 0) {
    reason = "No successful probes: there is no behavioral evidence to recognize.";
    isUnknown = true;
  } else if (claimedFamily === "unknown") {
    reason = "No claimed family was provided, so the endpoint is evaluated open-set against the reference families.";
    isUnknown = true;
  } else if (top && top.family !== claimedFamily && topScore >= claimedScore + 20 && evidenceQuality >= 40) {
    isUnknown = true;
    reason = `Reference similarity favors ${top.family} (${topScore.toFixed(1)}%) over the claimed ${claimedFamily} (${claimedScore.toFixed(1)}%) by at least 20 points with adequate evidence quality.`;
  } else {
    reason = `The claimed family remains within range of the top reference match (${top?.family ?? "none"} at ${topScore.toFixed(1)}% vs claimed ${claimedScore.toFixed(1)}%), so open-set rejection is not justified.`;
  }

  const nearestFamilies = families.slice(0, 3).map((family) => ({
    family: family.family,
    similarityScore: family.similarityScore,
    supportingEvidence: family.evidence.filter((text) => !/differs|does not|failed/i.test(text)).length,
    opposingEvidence: family.evidence.filter((text) => /differs|does not|failed/i.test(text)).length,
  }));

  const signals: string[] = [];
  if (top) signals.push(`Top reference similarity: ${top.family} at ${topScore.toFixed(1)}% (experimental, uncalibrated).`);
  signals.push(`Successful probes: ${successfulProbes}.`);
  signals.push(`Evidence quality: ${evidenceQuality}.`);

  return {
    isUnknown,
    reason,
    nearestFamilies,
    candidateGroupLabel: null,
    manualReviewRequired: isUnknown && successfulProbes >= 3,
    registryCandidate:
      isUnknown && successfulProbes >= 3
        ? { status: "pending-manual-review", signals }
        : null,
    note: NOTE,
  };
}
