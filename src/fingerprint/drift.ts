import type { ProviderAssessment } from "../types.js";

export interface RunSnapshot {
  verificationId: string;
  providerId: string;
  providerLabel: string;
  claimedModel: string;
  timestamp: string;
  status: ProviderAssessment["status"];
  topFamily: string;
  evidenceQuality: number;
  behavioralSimilarity: number | null;
  capabilitySimilarity: number | null;
  metadataConsistency: number | null;
  averageLatencyMs: number | null;
  totalTokens: number | null;
  successfulProbes: number;
  totalProbes: number;
}

export interface DriftAlert {
  kind: "top-family-change" | "status-change" | "evidence-quality-change" | "capability-change" | "latency-change";
  detail: string;
}

export function createSnapshot(assessment: ProviderAssessment, timestamp = new Date().toISOString()): RunSnapshot {
  const successful = assessment.executions.filter((item) => item.ok);
  const latencies = successful.map((item) => item.latencyMs);
  const tokenValues = successful.flatMap((item) => (item.usage?.totalTokens !== undefined ? [item.usage.totalTokens] : []));
  return {
    verificationId: assessment.verificationId,
    providerId: assessment.providerId,
    providerLabel: assessment.providerLabel,
    claimedModel: assessment.claimedModel,
    timestamp,
    status: assessment.status,
    topFamily: assessment.families[0]?.family ?? "unknown",
    evidenceQuality: assessment.scores.evidenceQuality,
    behavioralSimilarity: assessment.scores.behavioralSimilarity,
    capabilitySimilarity: assessment.scores.capabilitySimilarity,
    metadataConsistency: assessment.scores.metadataConsistency,
    averageLatencyMs: latencies.length ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length) : null,
    totalTokens: tokenValues.length ? tokenValues.reduce((sum, value) => sum + value, 0) : null,
    successfulProbes: successful.length,
    totalProbes: assessment.executions.length,
  };
}

export function compareSnapshots(previous: RunSnapshot, current: RunSnapshot): DriftAlert[] {
  if (previous.providerId !== current.providerId) return [];
  const alerts: DriftAlert[] = [];

  if (previous.topFamily !== current.topFamily) {
    alerts.push({
      kind: "top-family-change",
      detail: `Top family changed from ${previous.topFamily} to ${current.topFamily}. This is a behavior change signal, not proof that the underlying model changed.`,
    });
  }
  if (previous.status !== current.status) {
    alerts.push({
      kind: "status-change",
      detail: `Verification status changed from ${previous.status} to ${current.status}.`,
    });
  }
  if (Math.abs(current.evidenceQuality - previous.evidenceQuality) >= 20) {
    alerts.push({
      kind: "evidence-quality-change",
      detail: `Evidence quality changed from ${previous.evidenceQuality} to ${current.evidenceQuality}.`,
    });
  }
  if (
    previous.capabilitySimilarity !== null &&
    current.capabilitySimilarity !== null &&
    Math.abs(current.capabilitySimilarity - previous.capabilitySimilarity) >= 25
  ) {
    alerts.push({
      kind: "capability-change",
      detail: `Capability similarity changed from ${previous.capabilitySimilarity} to ${current.capabilitySimilarity}.`,
    });
  }
  if (
    previous.averageLatencyMs !== null &&
    current.averageLatencyMs !== null &&
    previous.averageLatencyMs > 0 &&
    current.averageLatencyMs >= previous.averageLatencyMs * 1.5 &&
    current.averageLatencyMs - previous.averageLatencyMs >= 300
  ) {
    alerts.push({
      kind: "latency-change",
      detail: `Average latency rose from ${previous.averageLatencyMs}ms to ${current.averageLatencyMs}ms.`,
    });
  }

  return alerts;
}
