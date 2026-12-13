import type { ProviderAssessment } from "../types.js";
import { expectedMatches, isValidJson } from "../fingerprint/observations.js";

/**
 * Benchmark Lab computations over completed assessments.
 *
 * Every number is derived from observed executions. Time-to-first-token is
 * always null here because the current adapters are non-streaming; cost is
 * only estimated when the caller supplies prices, and is a lower bound
 * when some executions did not report token usage.
 */

export interface ProviderPricing {
  /** Price per 1M input (prompt) tokens, in the caller's currency unit. */
  inputPer1M?: number;
  /** Price per 1M output (completion) tokens, in the caller's currency unit. */
  outputPer1M?: number;
}

export interface BenchmarkProviderResult {
  providerId: string;
  providerLabel: string;
  claimedModel: string;
  status: ProviderAssessment["status"];
  /** Always null until streaming adapters report a first-token time. */
  timeToFirstTokenMs: number | null;
  avgLatencyMs: number | null;
  totalLatencyMs: number;
  tokensPerSecond: number | null;
  throughputRequestsPerSecond: number | null;
  successfulProbes: number;
  totalProbes: number;
  errorRate: number | null;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  tokenUsageSamples: number;
  jsonAccuracy: number | null;
  instructionFollowing: number | null;
  functionCalling: number | null;
  estimatedCost: number | null;
  costCompleteness: "complete" | "partial" | "unknown";
  costPerSuccessfulProbe: number | null;
  /** Capability-based quality from the assessment score breakdown (0-100), or null. */
  qualityScore: number | null;
  /**
   * Relative ranking aid only: qualityScore / (1 + 1000 * cost per
   * successful probe). Null when quality or pricing is unavailable.
   * The scaling is arbitrary by design and documented so callers do not
   * mistake it for a calibrated measure.
   */
  pricePerformanceScore: number | null;
}

export interface BenchmarkComparison {
  providers: BenchmarkProviderResult[];
  fastestProviderId: string | null;
  cheapestProviderId: string | null;
  highestQualityProviderId: string | null;
  note: string;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function categoryRate(assessment: ProviderAssessment, category: string): number | null {
  const executions = assessment.executions;
  let checked = 0;
  let passes = 0;
  for (const execution of executions) {
    if (!execution.ok || execution.category !== category) continue;
    if (category === "json") {
      checked += 1;
      if (isValidJson(execution.content)) passes += 1;
      continue;
    }
    const expected = expectedMatches(execution);
    if (expected === undefined) continue;
    checked += 1;
    if (expected) passes += 1;
  }
  return checked ? round2((passes / checked) * 100) : null;
}

export function benchmarkProvider(
  assessment: ProviderAssessment,
  pricing?: ProviderPricing,
): BenchmarkProviderResult {
  const executions = assessment.executions;
  const successful = executions.filter((item) => item.ok);
  const latencies = successful.map((item) => item.latencyMs);
  const avgLatencyMs = latencies.length
    ? round2(latencies.reduce((sum, value) => sum + value, 0) / latencies.length)
    : null;

  let inputTokens = 0;
  let outputTokens = 0;
  let totalTokens = 0;
  let tokenUsageSamples = 0;
  let completionForSpeed = 0;
  for (const execution of successful) {
    if (execution.usage?.totalTokens !== undefined) {
      tokenUsageSamples += 1;
      inputTokens += execution.usage.promptTokens ?? 0;
      outputTokens += execution.usage.completionTokens ?? 0;
      totalTokens += execution.usage.totalTokens;
      completionForSpeed += execution.usage.completionTokens ?? 0;
    }
  }
  const successfulSeconds = latencies.reduce((sum, value) => sum + value, 0) / 1000;
  const tokensPerSecond =
    completionForSpeed > 0 && successfulSeconds > 0 ? round2(completionForSpeed / successfulSeconds) : null;
  const totalSeconds = executions.reduce((sum, item) => sum + item.latencyMs, 0) / 1000;
  const throughputRequestsPerSecond =
    successful.length > 0 && totalSeconds > 0 ? round2(successful.length / totalSeconds) : null;

  const hasPricing = pricing?.inputPer1M !== undefined || pricing?.outputPer1M !== undefined;
  let estimatedCost: number | null = null;
  let costCompleteness: BenchmarkProviderResult["costCompleteness"] = "unknown";
  if (hasPricing && tokenUsageSamples > 0) {
    estimatedCost = round2(
      (inputTokens / 1_000_000) * (pricing?.inputPer1M ?? 0) +
        (outputTokens / 1_000_000) * (pricing?.outputPer1M ?? 0),
    );
    costCompleteness = tokenUsageSamples === successful.length ? "complete" : "partial";
  }

  const qualityScore = assessment.scores.capabilitySimilarity;
  const costPerSuccessfulProbe =
    estimatedCost !== null && successful.length > 0 ? estimatedCost / successful.length : null;
  const pricePerformanceScore =
    qualityScore !== null && costPerSuccessfulProbe !== null
      ? round2(qualityScore / (1 + 1000 * costPerSuccessfulProbe))
      : null;

  return {
    providerId: assessment.providerId,
    providerLabel: assessment.providerLabel,
    claimedModel: assessment.claimedModel,
    status: assessment.status,
    timeToFirstTokenMs: null,
    avgLatencyMs,
    totalLatencyMs: executions.reduce((sum, item) => sum + item.latencyMs, 0),
    tokensPerSecond,
    throughputRequestsPerSecond,
    successfulProbes: successful.length,
    totalProbes: executions.length,
    errorRate: executions.length ? round2(((executions.length - successful.length) / executions.length) * 100) : null,
    inputTokens,
    outputTokens,
    totalTokens,
    tokenUsageSamples,
    jsonAccuracy: categoryRate(assessment, "json"),
    instructionFollowing: categoryRate(assessment, "instruction"),
    functionCalling: categoryRate(assessment, "function_calling"),
    estimatedCost,
    costCompleteness,
    costPerSuccessfulProbe: costPerSuccessfulProbe === null ? null : round2(costPerSuccessfulProbe * 1_000_000) / 1_000_000,
    qualityScore,
    pricePerformanceScore,
  };
}

export function compareBenchmarks(
  assessments: ProviderAssessment[],
  pricingByProviderId: Record<string, ProviderPricing> = {},
): BenchmarkComparison {
  const providers = assessments.map((assessment) => benchmarkProvider(assessment, pricingByProviderId[assessment.providerId]));
  const sorted = [...providers].sort((a, b) => {
    if (a.qualityScore === null && b.qualityScore !== null) return 1;
    if (b.qualityScore === null && a.qualityScore !== null) return -1;
    if (a.qualityScore !== null && b.qualityScore !== null && a.qualityScore !== b.qualityScore) {
      return b.qualityScore - a.qualityScore;
    }
    return (a.avgLatencyMs ?? Number.POSITIVE_INFINITY) - (b.avgLatencyMs ?? Number.POSITIVE_INFINITY);
  });

  const fastest = providers
    .filter((item) => item.avgLatencyMs !== null)
    .sort((a, b) => (a.avgLatencyMs ?? 0) - (b.avgLatencyMs ?? 0))[0];
  const cheapest = providers
    .filter((item) => item.estimatedCost !== null)
    .sort((a, b) => (a.estimatedCost ?? 0) - (b.estimatedCost ?? 0))[0];
  const bestQuality = providers
    .filter((item) => item.qualityScore !== null)
    .sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0))[0];

  return {
    providers: sorted,
    fastestProviderId: fastest?.providerId ?? null,
    cheapestProviderId: cheapest?.providerId ?? null,
    highestQualityProviderId: bestQuality?.providerId ?? null,
    note: "All metrics come from the observed executions. Time-to-first-token is unavailable without streaming adapters; cost is a lower bound when token usage is partially reported, and null when no pricing was supplied.",
  };
}
