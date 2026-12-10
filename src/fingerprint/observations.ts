import type {
  AntiSpoofFinding,
  EvidenceObservation,
  ProbeExecution,
  ProviderConfig,
} from "../types.js";
import { inferProviderFromBaseUrl } from "../reference/profiles.js";
import { inferClaimedFamily } from "./family.js";

export function isValidJson(content: string): boolean {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

export function expectedMatches(execution: ProbeExecution): boolean | undefined {
  if (!execution.expectedContains?.length) return undefined;
  const content = execution.content.toLowerCase();
  return execution.expectedContains.every((expected) => content.includes(expected.toLowerCase()));
}

export function identifyMentionedFamily(content: string): ReturnType<typeof inferClaimedFamily> | undefined {
  const family = inferClaimedFamily(content);
  return family === "unknown" ? undefined : family;
}

function average(values: number[]): number | undefined {
  if (!values.length) return undefined;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function baseProbeId(probeId: string): string {
  return probeId.replace(/-r\d+$/i, "");
}

export function buildObservations(
  provider: ProviderConfig,
  executions: ProbeExecution[],
): EvidenceObservation[] {
  const observations: EvidenceObservation[] = [];
  const assertedModel = provider.claimedModel ?? provider.model;
  const assertedFamily = inferClaimedFamily(assertedModel);
  const successes = executions.filter((item) => item.ok);

  for (const execution of executions) {
    if (!execution.ok) {
      observations.push({
        id: `failure:${execution.probeId}`,
        category: "capability",
        probeId: execution.probeId,
        title: "Probe failed",
        detail: execution.error?.message ?? "The endpoint did not return a successful response.",
        reliability: "medium",
      });
      continue;
    }

    const expected = expectedMatches(execution);
    if (execution.category === "json") {
      observations.push({
        id: `json:${execution.probeId}`,
        category: "behavioral",
        probeId: execution.probeId,
        title: isValidJson(execution.content) ? "Valid structured output" : "Invalid structured output",
        detail: isValidJson(execution.content)
          ? "The response parsed as JSON after removing an optional markdown fence."
          : "The response did not parse as JSON.",
        reliability: "medium",
      });
    }
    if (expected !== undefined) {
      observations.push({
        id: `expected:${execution.probeId}`,
        category: "capability",
        probeId: execution.probeId,
        title: expected ? "Expected marker found" : "Expected marker missing",
        detail: expected
          ? "All expected markers were present in the observed answer."
          : "At least one expected marker was absent from the observed answer.",
        reliability: "medium",
      });
    }
    if (execution.category === "identity") {
      const mentioned = identifyMentionedFamily(execution.content);
      observations.push({
        id: `identity:${execution.probeId}`,
        category: "behavioral",
        probeId: execution.probeId,
        title: mentioned ? "Self-identification observed" : "No recognizable self-identification",
        detail: mentioned
          ? `The answer mentioned the ${mentioned} family. Self-identification is weak evidence because wrappers can change it.`
          : "The answer did not contain a recognizable model-family name.",
        reliability: "low",
      });
    }
    if (execution.rawModel) {
      const rawFamily = inferClaimedFamily(execution.rawModel);
      observations.push({
        id: `raw-model:${execution.probeId}`,
        category: "metadata",
        probeId: execution.probeId,
        title: rawFamily !== "unknown" && rawFamily !== assertedFamily ? "Returned model family differs from claim" : "Returned model metadata observed",
        detail: `Endpoint returned model metadata: ${execution.rawModel}. Server-supplied metadata is treated as an unverified claim.`,
        reliability: rawFamily !== "unknown" && rawFamily !== assertedFamily ? "medium" : "low",
      });
    }
    if (execution.finishReason) {
      observations.push({
        id: `finish:${execution.probeId}`,
        category: "metadata",
        probeId: execution.probeId,
        title: "Finish reason observed",
        detail: `Finish reason: ${execution.finishReason}.`,
        reliability: "low",
      });
    }
  }

  const latencies = successes.map((item) => item.latencyMs);
  const lengths = successes.map((item) => item.content.length);
  const meanLatency = average(latencies);
  const meanLength = average(lengths);
  if (meanLatency !== undefined) {
    observations.push({
      id: "stats:latency",
      category: "statistical",
      title: "Latency summary",
      detail: `Successful probes averaged ${Math.round(meanLatency)}ms (min ${Math.min(...latencies)}ms, max ${Math.max(...latencies)}ms).`,
      reliability: "low",
    });
  }
  if (meanLength !== undefined) {
    observations.push({
      id: "stats:length",
      category: "statistical",
      title: "Response length summary",
      detail: `Successful answers averaged ${Math.round(meanLength)} characters in this run.`,
      reliability: "low",
    });
  }

  const repeated = new Map<string, ProbeExecution[]>();
  for (const execution of successes) {
    const key = baseProbeId(execution.probeId);
    repeated.set(key, [...(repeated.get(key) ?? []), execution]);
  }
  for (const [probeId, group] of repeated) {
    if (group.length < 2) continue;
    const distinct = new Set(group.map((item) => item.content.trim().toLowerCase()));
    observations.push({
      id: `consistency:${probeId}`,
      category: "statistical",
      probeId,
      title: distinct.size === 1 ? "Repeated answers were identical" : "Repeated answers varied",
      detail:
        distinct.size === 1
          ? "The same normalized answer was returned on repeated probes in this run."
          : "Repeated probes returned different normalized answers; sampling or routing may contribute.",
      reliability: "low",
    });
  }

  const inferredProvider = inferProviderFromBaseUrl(provider.baseUrl);
  if (inferredProvider) {
    observations.push({
      id: "metadata:provider-host",
      category: "metadata",
      title: "Provider host observed",
      detail: `The Base URL host suggests ${inferredProvider}. A custom gateway or proxy can make this inference unreliable.`,
      reliability: "low",
    });
  }

  const infrastructureSignals = successes
    .flatMap((item) => Object.entries(item.metadata ?? {}))
    .filter(([name]) => name === "server" || name === "cf-ray" || name === "x-vercel-id");
  if (infrastructureSignals.length) {
    observations.push({
      id: "infra:headers",
      category: "infrastructure",
      title: "Serving-layer headers observed",
      detail: `Observed headers: ${infrastructureSignals.map(([name, value]) => `${name}=${value}`).join(", ")}. These do not identify model weights.`,
      reliability: "low",
    });
  }

  return observations;
}

export function buildAntiSpoofingFindings(
  provider: ProviderConfig,
  executions: ProbeExecution[],
): AntiSpoofFinding[] {
  const findings: AntiSpoofFinding[] = [];
  const assertedModel = provider.claimedModel ?? provider.model;
  const assertedFamily = inferClaimedFamily(assertedModel);
  const mentionedFamilies = new Set<string>();

  for (const execution of executions) {
    if (!execution.ok) continue;

    if (execution.category === "identity") {
      const mentioned = identifyMentionedFamily(execution.content);
      if (mentioned) {
        mentionedFamilies.add(mentioned);
        if (assertedFamily !== "unknown" && mentioned !== assertedFamily) {
          findings.push({
            id: `spoof:self-id:${execution.probeId}`,
            classification: "metadata-mismatch",
            severity: "medium",
            probeId: execution.probeId,
            detail: `Self-identification suggests ${mentioned}, while the claimed family is ${assertedFamily}. System prompts or wrappers can cause this, so it is not proof of substitution.`,
          });
        }
      }
    }

    if (execution.rawModel) {
      const rawFamily = inferClaimedFamily(execution.rawModel);
      if (rawFamily !== "unknown" && assertedFamily !== "unknown" && rawFamily !== assertedFamily) {
        findings.push({
          id: `spoof:raw-family:${execution.probeId}`,
          classification: "metadata-mismatch",
          severity: "medium",
          probeId: execution.probeId,
          detail: `Returned model metadata (${execution.rawModel}) maps to ${rawFamily}, not the claimed ${assertedFamily} family.`,
        });
      } else if (
        assertedModel &&
        execution.rawModel.toLowerCase() !== assertedModel.toLowerCase() &&
        rawFamily === assertedFamily
      ) {
        findings.push({
          id: `spoof:raw-version:${execution.probeId}`,
          classification: "metadata-inconsistency",
          severity: "low",
          probeId: execution.probeId,
          detail: `Returned model metadata (${execution.rawModel}) does not exactly match the claimed model (${assertedModel}), although both map to the same family.`,
        });
      }
    }
  }

  if (mentionedFamilies.size > 1) {
    findings.push({
      id: "spoof:identity-inconsistency",
      classification: "metadata-inconsistency",
      severity: "medium",
      detail: `Self-identification was inconsistent across probes: ${[...mentionedFamilies].join(", ")}.`,
    });
  }

  return findings;
}
