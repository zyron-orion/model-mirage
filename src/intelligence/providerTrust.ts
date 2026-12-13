import type { ProviderAssessment } from "../types.js";
import { compareSnapshots, type RunSnapshot } from "../fingerprint/drift.js";

/**
 * Provider Trust Score: a transparent aggregate of measured components
 * from one assessment plus its snapshot history. Components with no data
 * stay null and are excluded (weights renormalize); the confidence level
 * says how much evidence backs the score. This is an operational ranking
 * aid, not a calibrated probability that a provider is honest.
 */

export type TrustConfidence = "none" | "low" | "medium" | "high";

export interface TrustComponent {
  value: number | null;
  weight: number;
  note: string;
}

export interface ProviderTrustResult {
  providerId: string;
  providerLabel: string;
  /** 0-100, or null when there is no successful evidence at all. */
  score: number | null;
  confidence: TrustConfidence;
  successfulProbes: number;
  totalProbes: number;
  historyRuns: number;
  driftAlertCount: number;
  components: {
    claimedCompatibility: TrustComponent;
    reliability: TrustComponent;
    evidenceStrength: TrustComponent;
    latencyStability: TrustComponent;
    behavioralConsistency: TrustComponent;
  };
  summary: string;
}

function coefficientOfVariation(values: number[]): number | null {
  if (values.length < 3) return null;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  if (mean === 0) return null;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

export function countDriftAlerts(snapshots: RunSnapshot[]): number {
  const ordered = [...snapshots].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  let alerts = 0;
  for (let i = 1; i < ordered.length; i++) alerts += compareSnapshots(ordered[i - 1]!, ordered[i]!).length;
  return alerts;
}

export function computeProviderTrust(
  assessment: ProviderAssessment,
  snapshots: RunSnapshot[] = [],
): ProviderTrustResult {
  const executions = assessment.executions;
  const successful = executions.filter((item) => item.ok);
  const providerSnapshots = snapshots.filter((item) => item.providerId === assessment.providerId);
  const driftAlertCount = countDriftAlerts(providerSnapshots);

  const compatibility =
    assessment.claimedFamily === "unknown" ? null : assessment.scores.familyMatch;
  const reliability = executions.length ? (successful.length / executions.length) * 100 : null;
  const evidenceStrength = assessment.scores.evidenceQuality;
  const latencyCv = coefficientOfVariation(successful.map((item) => item.latencyMs));
  const latencyStability = latencyCv === null ? null : Math.max(0, (1 - Math.min(1, latencyCv)) * 100);
  const consistencyRatio = assessment.dna?.features.identicalRepeatRatio ?? null;

  const components: ProviderTrustResult["components"] = {
    claimedCompatibility: {
      value: compatibility,
      weight: 0.3,
      note: compatibility === null ? "No claimed family to compare." : "Experimental family similarity for the claimed identity.",
    },
    reliability: {
      value: reliability === null ? null : Math.round(reliability),
      weight: 0.25,
      note: "Share of probes that returned a successful response.",
    },
    evidenceStrength: {
      value: evidenceStrength,
      weight: 0.15,
      note: "Breadth and metadata coverage of this run.",
    },
    latencyStability: {
      value: latencyStability === null ? null : Math.round(latencyStability),
      weight: 0.15,
      note: latencyCv === null ? "Needs at least 3 successful probes." : "Inverse latency dispersion across successful probes.",
    },
    behavioralConsistency: {
      value: consistencyRatio === null ? null : Math.round(consistencyRatio * 100),
      weight: 0.15,
      note: consistencyRatio === null ? "No repeated probe groups ran." : "Share of repeated groups with identical answers.",
    },
  };

  let score: number | null = null;
  if (successful.length > 0) {
    let weighted = 0;
    let weightSum = 0;
    for (const component of Object.values(components)) {
      if (component.value === null) continue;
      weighted += component.value * component.weight;
      weightSum += component.weight;
    }
    const driftPenalty = Math.min(30, driftAlertCount * 10);
    score = Math.max(0, Math.min(100, Math.round(weighted / weightSum - driftPenalty)));
  }

  const confidence: TrustConfidence =
    successful.length === 0
      ? "none"
      : successful.length >= 24 && providerSnapshots.length >= 2
        ? "high"
        : successful.length >= 8
          ? "medium"
          : "low";

  return {
    providerId: assessment.providerId,
    providerLabel: assessment.providerLabel,
    score,
    confidence,
    successfulProbes: successful.length,
    totalProbes: executions.length,
    historyRuns: providerSnapshots.length,
    driftAlertCount,
    components,
    summary:
      score === null
        ? "No successful evidence yet; a trust score would be invented data."
        : `Trust ${score}/100 (${confidence} confidence) from ${successful.length} successful probe(s) across ${providerSnapshots.length} stored run(s), with ${driftAlertCount} drift alert(s).`,
  };
}
