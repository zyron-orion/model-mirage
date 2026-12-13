import type {
  AntiSpoofFinding,
  ConsensusResult,
  EngineVerdict,
  EvidenceObservation,
  FamilyAssessment,
  FamilyId,
  ProbeExecution,
  ProviderConfig,
  RoutingAnalysis,
  ScoreBreakdown,
  VerificationStatus,
} from "../types.js";
import { inferClaimedFamily } from "./family.js";
import { expectedMatches, identifyMentionedFamily } from "./observations.js";
import { baseProbeIdOf } from "./dna.js";

export interface ConsensusInput {
  provider: ProviderConfig;
  executions: ProbeExecution[];
  families: FamilyAssessment[];
  observations: EvidenceObservation[];
  antiSpoofing: AntiSpoofFinding[];
  scores: ScoreBreakdown;
  routing: RoutingAnalysis;
  /** Final verification status, used to keep the consensus from contradicting it. */
  status?: VerificationStatus;
  /** Evidence-quality score, used to gate strong claims. */
  evidenceQuality?: number;
}

function verdict(
  engine: string,
  stance: EngineVerdict["stance"],
  detail: string,
  evidenceRefs: string[],
  weight: number,
  weightReason: string,
): EngineVerdict {
  return { engine, stance, detail, evidenceRefs, weight, weightReason };
}

/**
 * Multi-engine consensus over the claimed identity.
 *
 * Each engine derives its stance from a distinct signal family so agreement
 * is meaningful. When two engines share an underlying signal (metadata and
 * routing both consume returned-model variance), the second engine's weight
 * is reduced instead of double-counting the same evidence.
 *
 * Weights are relative influence units (1-3) driven by data coverage; they
 * are not probabilities.
 */
export function buildConsensus(input: ConsensusInput): ConsensusResult {
  const { provider, executions, families, antiSpoofing, scores, routing, status, evidenceQuality } = input;
  const claimedModel = provider.claimedModel ?? provider.model;
  const claimedFamily = inferClaimedFamily(claimedModel);
  const successful = executions.filter((item) => item.ok);
  const engines: EngineVerdict[] = [];

  // Behavioral engine: self-identification and substantive answers.
  {
    const identityExecutions = successful.filter((item) => item.category === "identity");
    const mentioned = identityExecutions.flatMap((item) => {
      const family = identifyMentionedFamily(item.content);
      return family ? [family] : [];
    });
    const matching = mentioned.filter((family) => family === claimedFamily).length;
    const substantive = successful.filter((item) => item.content.trim().length >= 20).length;
    let stance: EngineVerdict["stance"] = "neutral";
    if (claimedFamily !== "unknown" && mentioned.length > 0) {
      if (matching === mentioned.length) stance = "support";
      else if (matching === 0) stance = "oppose";
    }
    engines.push(
      verdict(
        "behavioral",
        stance,
        stance === "support"
          ? `Self-identification matched the claimed ${claimedFamily} family in ${matching}/${mentioned.length} identity probe(s); ${substantive}/${successful.length} successful answers were substantive.`
          : stance === "oppose"
            ? `Self-identification never matched the claimed ${claimedFamily} family (${mentioned.join(", ")} observed). Wrappers can rename models, so this is weak evidence.`
            : "No decisive self-identification signal was observed.",
        identityExecutions.map((item) => item.probeId),
        identityExecutions.length ? 2 : 1,
        identityExecutions.length ? "Identity probes ran." : "No identity probes succeeded; weight reduced.",
      ),
    );
  }

  // Capability engine: expected-marker pass rate.
  {
    const checked = successful.filter((item) => expectedMatches(item) !== undefined);
    const passes = checked.filter((item) => expectedMatches(item) === true).length;
    const rateValue = checked.length ? passes / checked.length : null;
    const stance: EngineVerdict["stance"] =
      rateValue === null ? "neutral" : rateValue >= 0.7 ? "support" : rateValue <= 0.4 ? "oppose" : "neutral";
    engines.push(
      verdict(
        "capability",
        stance,
        rateValue === null
          ? "No capability probe with an expected marker succeeded."
          : `Expected markers were present in ${passes}/${checked.length} checked capability probe(s). Capability success is not identity proof; it only shows the endpoint performed the tasks.`,
        checked.map((item) => item.probeId),
        checked.length >= 4 ? 2 : 1,
        checked.length >= 4 ? "Four or more checked probes." : "Fewer than four checked probes; weight reduced.",
      ),
    );
  }

  // Statistical engine: response-length and latency dispersion.
  {
    const lengths = successful.map((item) => item.content.length);
    const latencies = successful.map((item) => item.latencyMs);
    const spread = (values: number[]): number | null => {
      if (values.length < 3) return null;
      const m = values.reduce((sum, value) => sum + value, 0) / values.length;
      if (m === 0) return null;
      const variance = values.reduce((sum, value) => sum + (value - m) ** 2, 0) / values.length;
      return Math.sqrt(variance) / m;
    };
    const lengthCv = spread(lengths);
    const latencyCv = spread(latencies);
    // Dispersion can only ever *suspect* mixed routing; it carries no signal
    // about which family is behind the endpoint, so it never supports a claim.
    const stance: EngineVerdict["stance"] = lengthCv !== null && lengthCv > 1.2 ? "oppose" : "neutral";
    engines.push(
      verdict(
        "statistical",
        stance,
        `Response-length coefficient of variation ${lengthCv === null ? "unavailable" : lengthCv.toFixed(2)}, latency coefficient of variation ${latencyCv === null ? "unavailable" : latencyCv.toFixed(2)} across ${successful.length} successful probe(s). Extreme dispersion can indicate mixed routing, but workload differences also contribute.`,
        successful.slice(0, 5).map((item) => item.probeId),
        successful.length >= 5 ? 2 : 1,
        "Statistical dispersion is a weak, warning-only signal and never supports an identity claim.",
      ),
    );
  }

  // Metadata engine: returned model field consistency.
  {
    const withRaw = successful.filter((item) => item.rawModel);
    const consistency = scores.metadataConsistency;
    const stance: EngineVerdict["stance"] =
      !withRaw.length || consistency === null
        ? "neutral"
        : consistency >= 80
          ? "support"
          : consistency <= 50
            ? "oppose"
            : "neutral";
    engines.push(
      verdict(
        "metadata",
        stance,
        withRaw.length && consistency !== null
          ? `Metadata consistency score ${consistency} over ${withRaw.length} probe(s) that returned a model field. Returned fields are unverified server claims.`
          : "The endpoint returned no model metadata; this engine has no signal.",
        withRaw.slice(0, 5).map((item) => item.probeId),
        withRaw.length >= 4 ? 3 : withRaw.length ? 2 : 1,
        withRaw.length >= 4 ? "Most probes returned model metadata." : "Sparse model metadata; weight reduced.",
      ),
    );
  }

  // Consistency engine: repeated answers across rounds. Answers produced under
  // different sampling settings are not comparable, so such groups are skipped.
  {
    const groups = new Map<string, ProbeExecution[]>();
    for (const execution of successful) {
      groups.set(baseProbeIdOf(execution.probeId), [...(groups.get(baseProbeIdOf(execution.probeId)) ?? []), execution]);
    }
    const repeated = [...groups.values()].filter(
      (group) =>
        group.length >= 2 &&
        new Set(group.map((item) => `${item.temperature ?? "unset"}|${item.topP ?? "unset"}`)).size === 1,
    );
    const identical = repeated.filter(
      (group) => new Set(group.map((item) => item.content.trim().toLowerCase())).size === 1,
    ).length;
    const ratio = repeated.length ? identical / repeated.length : null;
    const stance: EngineVerdict["stance"] =
      ratio === null ? "neutral" : ratio >= 0.5 ? "support" : "oppose";
    engines.push(
      verdict(
        "consistency",
        stance,
        ratio === null
          ? "No repeated probe groups ran, so consistency across rounds is unobserved."
          : `Identical normalized answers in ${identical}/${repeated.length} repeated group(s). Variation can come from sampling settings, not only from model changes.`,
        repeated.flatMap((group) => group.map((item) => item.probeId)).slice(0, 6),
        repeated.length ? 2 : 1,
        repeated.length ? "Repeated groups were executed." : "No repeats executed; weight reduced.",
      ),
    );
  }

  // Routing engine: consumes the dedicated routing analysis.
  {
    const stance: EngineVerdict["stance"] =
      routing.classification === "consistent-behavior"
        ? "support"
        : routing.classification === "possible-routing-change" || routing.classification === "possible-model-substitution"
          ? "oppose"
          : "neutral";
    engines.push(
      verdict(
        "routing",
        stance,
        `Routing analysis classified this run as ${routing.classification} with ${routing.findings.length} finding(s).`,
        [],
        2,
        "Dedicated routing analysis over metadata variance, repeats, and latency shifts.",
      ),
    );
  }

  // Anomaly engine: anti-spoofing findings. Absence is neutral, never proof.
  {
    const stance: EngineVerdict["stance"] = antiSpoofing.length ? "oppose" : "neutral";
    engines.push(
      verdict(
        "anomaly",
        stance,
        antiSpoofing.length
          ? `${antiSpoofing.length} anti-spoofing finding(s) were recorded: ${antiSpoofing.map((item) => item.classification).join(", ")}.`
          : "No anomaly was observed in this run. Absence of a finding is not proof of authenticity.",
        antiSpoofing.flatMap((item) => (item.probeId ? [item.probeId] : [])),
        antiSpoofing.length ? 3 : 1,
        antiSpoofing.length ? "Concrete inconsistency findings exist." : "No findings; this engine stays neutral.",
      ),
    );
  }

  // Reference-comparison engine: family similarity ranking vs the claim.
  {
    const claimed = families.find((item) => item.family === (claimedFamily as FamilyId));
    const top = families[0];
    const claimedScore = claimed?.similarityScore ?? 0;
    const topScore = top?.similarityScore ?? 0;
    let stance: EngineVerdict["stance"] = "neutral";
    if (claimedFamily !== "unknown" && top?.family === claimedFamily && claimedScore >= 50) stance = "support";
    else if (claimedFamily !== "unknown" && top && top.family !== claimedFamily && topScore >= claimedScore + 20) stance = "oppose";
    engines.push(
      verdict(
        "reference-comparison",
        stance,
        claimedFamily === "unknown"
          ? "No claimed family to compare against the reference ranking."
          : `Reference similarity ranks ${top?.family ?? "unknown"} first (${topScore.toFixed(1)}%) and the claimed ${claimedFamily} at ${claimedScore.toFixed(1)}%. These are uncalibrated experimental similarities.`,
        [],
        2,
        "Reference seed profiles only; no labeled calibration exists.",
      ),
    );
  }

  // Combine, de-correlating metadata and routing (both consume returned-model variance).
  const correlatedAdjustments: string[] = [];
  const metadataEngine = engines.find((item) => item.engine === "metadata");
  const routingEngine = engines.find((item) => item.engine === "routing");
  const effectiveWeights = new Map<string, number>();
  for (const engine of engines) effectiveWeights.set(engine.engine, engine.weight);
  if (
    metadataEngine &&
    routingEngine &&
    metadataEngine.stance !== "neutral" &&
    routingEngine.stance !== "neutral" &&
    metadataEngine.stance === routingEngine.stance
  ) {
    const reduced = Math.max(1, Math.ceil(routingEngine.weight / 2));
    effectiveWeights.set("routing", reduced);
    correlatedAdjustments.push(
      `Routing and metadata engines both used returned-model variance; routing weight reduced from ${routingEngine.weight} to ${reduced} to avoid double-counting.`,
    );
  }

  let supportingWeight = 0;
  let opposingWeight = 0;
  for (const engine of engines) {
    const weight = effectiveWeights.get(engine.engine) ?? 1;
    if (engine.stance === "support") supportingWeight += weight;
    if (engine.stance === "oppose") opposingWeight += weight;
  }

  const nonNeutral = engines.filter((item) => item.stance !== "neutral").length;
  let agreement: ConsensusResult["agreement"];
  if (nonNeutral < 2) agreement = "insufficient-evidence";
  else if (opposingWeight === 0 && supportingWeight >= 4) agreement = "strong-agreement";
  else if (supportingWeight > opposingWeight * 2) agreement = "agreement";
  else if (supportingWeight > 0 && opposingWeight > 0 && Math.abs(supportingWeight - opposingWeight) <= 2) agreement = "mixed";
  else if (opposingWeight >= supportingWeight) agreement = "conflict";
  else agreement = "mixed";

  const rawStance: ConsensusResult["stance"] =
    agreement === "insufficient-evidence" || agreement === "mixed"
      ? "inconclusive"
      : supportingWeight > opposingWeight
        ? "supports-claim"
        : opposingWeight > supportingWeight
          ? "contradicts-claim"
          : "inconclusive";

  // The engines may only report what the run's own status allows. A run whose
  // evidence was too thin for a verdict must not surface "supports-claim",
  // otherwise the dashboard shows two contradictory conclusions at once.
  const downgradedByStatus = rawStance === "supports-claim" && status === "inconclusive";
  const downgradedByQuality =
    rawStance === "supports-claim" && evidenceQuality !== undefined && evidenceQuality < 40;
  const stance: ConsensusResult["stance"] =
    downgradedByStatus || downgradedByQuality ? "inconclusive" : rawStance;
  if (stance !== rawStance) {
    correlatedAdjustments.push(
      downgradedByStatus
        ? "Consensus stance was downgraded to inconclusive because the run's verification status is inconclusive."
        : `Consensus stance was downgraded to inconclusive because evidence quality (${evidenceQuality}) is below 40.`,
    );
  }

  // Conflicts are the engines arguing against the heavier side. On a tie
  // (inconclusive by disagreement) every non-neutral engine is a conflict
  // source, so the disagreement stays visible instead of vanishing.
  const nonNeutralEngines = engines.filter((item) => item.stance !== "neutral");
  const conflictEngines =
    supportingWeight > opposingWeight
      ? nonNeutralEngines.filter((item) => item.stance === "oppose")
      : opposingWeight > supportingWeight
        ? nonNeutralEngines.filter((item) => item.stance === "support")
        : nonNeutralEngines;
  const conflicts = conflictEngines.map((item) => `${item.engine}: ${item.detail}`);

  const summary =
    stance === "inconclusive"
      ? `Engines do not justify a firm claim (agreement: ${agreement}, supporting weight ${supportingWeight}, opposing weight ${opposingWeight}).`
      : stance === "supports-claim"
        ? `Independent engines mostly support the claimed identity (agreement: ${agreement}, supporting weight ${supportingWeight}, opposing weight ${opposingWeight}). This is corroborating evidence, not proof.`
        : `Independent engines mostly contradict the claimed identity (agreement: ${agreement}, supporting weight ${supportingWeight}, opposing weight ${opposingWeight}). Investigations should treat the claim as doubtful, not as disproven.`;

  return { engines, supportingWeight, opposingWeight, agreement, stance, conflicts, correlatedAdjustments, summary };
}
