import type {
  AntiSpoofFinding,
  ConsensusResult,
  EvidenceObservation,
  FamilyAssessment,
  FamilyId,
  ProbeExecution,
  RoutingAnalysis,
  ScoreBreakdown,
  VerificationExplanation,
  VerificationStatus,
} from "../types.js";
import { identifyMentionedFamily } from "./observations.js";

export interface ExplanationInput {
  claimedFamily: FamilyId;
  status: VerificationStatus;
  families: FamilyAssessment[];
  scores: ScoreBreakdown;
  observations: EvidenceObservation[];
  antiSpoofing: AntiSpoofFinding[];
  executions: ProbeExecution[];
  consensus?: ConsensusResult;
  routing?: RoutingAnalysis;
}

/**
 * Builds the explainable-verification record: which evidence supports or
 * opposes the result, which probes influenced it, what data was missing,
 * which factors could have skewed it, and what still cannot be proven.
 */
export function buildExplanation(input: ExplanationInput): VerificationExplanation {
  const { claimedFamily, families, scores, observations, antiSpoofing, executions } = input;
  const successful = executions.filter((item) => item.ok);

  const claimedAssessment = families.find((item) => item.family === claimedFamily);
  // Claimed-family evidence can contain negative entries (for example a
  // self-identification that does not match). Those are opposing evidence
  // and must never be listed as supporting.
  const supportingEvidence: string[] = [...(claimedAssessment?.evidence ?? [])].filter(
    (item) => !/does not|differs|failed/i.test(item),
  );
  for (const observation of observations) {
    if (observation.reliability === "low") continue;
    if (/expected marker found|valid structured/i.test(observation.title)) {
      supportingEvidence.push(`${observation.title}: ${observation.detail}`);
    }
  }
  if (input.consensus?.stance === "supports-claim") {
    supportingEvidence.push(`Multi-engine consensus: ${input.consensus.summary}`);
  }

  const opposingEvidence: string[] = antiSpoofing.map(
    (finding) => `${finding.classification}: ${finding.detail}`,
  );
  const top = families[0];
  if (top && claimedFamily !== "unknown" && top.family !== claimedFamily) {
    opposingEvidence.push(
      `Reference similarity ranks ${top.family} (${top.similarityScore.toFixed(1)}%) above the claimed ${claimedFamily}.`,
    );
    for (const text of top.evidence.slice(0, 3)) opposingEvidence.push(text);
  }
  if (input.routing && input.routing.classification !== "consistent-behavior") {
    opposingEvidence.push(
      `Routing analysis: ${input.routing.classification}. ${input.routing.findings.map((item) => item.detail).join(" ")}`,
    );
  }
  if (input.consensus?.stance === "contradicts-claim") {
    opposingEvidence.push(`Multi-engine consensus: ${input.consensus.summary}`);
  }

  const mentionCounts = new Map<string, number>();
  const bump = (probeId: string | undefined) => {
    if (!probeId) return;
    mentionCounts.set(probeId, (mentionCounts.get(probeId) ?? 0) + 1);
  };
  for (const observation of observations) bump(observation.probeId);
  for (const finding of antiSpoofing) bump(finding.probeId);
  for (const execution of executions) {
    if (!execution.ok) bump(execution.probeId);
    if (execution.category === "identity" && identifyMentionedFamily(execution.content)) bump(execution.probeId);
  }
  const influentialProbes = [...mentionCounts.entries()]
    .map(([probeId, mentions]) => ({ probeId, mentions }))
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 5);

  const missingData: string[] = [];
  if (scores.exactModelMatch === null) missingData.push("Exact model match: insufficient evidence (no comparable returned model metadata).");
  if (scores.providerMatch === null) missingData.push("Provider match: insufficient evidence (provider could not be inferred or claimed).");
  if (scores.versionMatch === null) missingData.push("Version match: insufficient evidence (no parseable version on one side).");
  if (scores.infrastructureSimilarity === null) missingData.push("Infrastructure similarity: not measured (no validated infrastructure signals).");
  if (!successful.some((item) => item.rawModel)) missingData.push("Returned-model metadata was absent from all successful probes.");
  if (!successful.some((item) => item.usage?.totalTokens !== undefined)) missingData.push("Token-usage metadata was not reported.");
  if (!executions.some((item) => item.category === "json")) missingData.push("No structured-output (JSON) probe ran.");
  const repeatedNumbers = new Set(executions.map((item) => item.probeId.replace(/-(?:r\d+|adv-\d+)$/i, "")));
  if (executions.length === repeatedNumbers.size) {
    missingData.push("No repeated probes ran, so consistency across rounds is unobserved.");
  }
  missingData.push("Calibrated probability: unavailable because no labeled reference dataset has been validated yet.");

  const configSensitiveFactors: string[] = [];
  const temperatures = [...new Set(executions.flatMap((item) => (item.temperature !== undefined ? [item.temperature] : [])))];
  if (temperatures.length > 1) {
    configSensitiveFactors.push(
      `Multiple sampling temperatures were used (${temperatures.join(", ")}); answer variation may reflect sampling settings rather than model identity.`,
    );
  }
  if (executions.some((item) => (item.round ?? 1) > 1)) {
    configSensitiveFactors.push("Later probe rounds used paraphrased prompts; wording changes can affect answers independently of the model.");
  }
  if (successful.some((item) => item.finishReason === "length" || item.finishReason === "max_tokens")) {
    configSensitiveFactors.push("Some answers ended at the output-token limit, so truncated answers may understate capability.");
  }

  const cannotProve: string[] = [
    "Behavioral evidence cannot prove the exact model version, internal architecture, or training lineage.",
    "A returned model name or self-identification can be set by a wrapper or system prompt and is not proof of identity.",
    "Absence of anomalies in this run is not proof of authenticity.",
  ];
  if (scores.versionMatch === null) cannotProve.push("The claimed version cannot be confirmed or refuted from this run.");
  if (input.routing?.classification === "possible-model-substitution") {
    cannotProve.push("Possible substitution is a signal for retesting, not proof that a different model answered.");
  }

  return {
    supportingEvidence,
    opposingEvidence,
    influentialProbes,
    failedProbes: executions.filter((item) => !item.ok).map((item) => item.probeId),
    missingData,
    configSensitiveFactors,
    evidenceQuality: scores.evidenceQuality,
    cannotProve,
  };
}
