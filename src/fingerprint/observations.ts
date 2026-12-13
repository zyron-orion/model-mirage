import type {
  AntiSpoofFinding,
  EvidenceObservation,
  FamilyId,
  ProbeExecution,
  ProviderConfig,
} from "../types.js";
import { inferProviderFromBaseUrl } from "../reference/profiles.js";
import { inferClaimedFamily, identifySelfFamilies } from "./family.js";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Normalizes text before marker comparison: unifies digit systems, drops
 * thousands separators inside numbers, and folds typographic dashes so that
 * "1,245", "۱٬۲۴۵" and "1245" compare equal.
 */
export function normalizeForMatching(text: string): string {
  return text
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/(?<=\d)[,\u066C\u2009\u00A0\u202F](?=\d{3}\b)/g, "")
    .replace(/[\u2010-\u2015\u2212\uFE63\uFF0D]/g, "-")
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Boundary-aware marker check.
 *
 * A purely numeric marker must stand alone as a number (so "19" does not match
 * "1990" and "88" does not match "1250"), and a word marker must stand alone as
 * a word (so "no" does not match "nothing"). Anything else is compared as a
 * literal substring.
 */
export function markerMatches(haystack: string, marker: string): boolean {
  const normalized = normalizeForMatching(marker).trim();
  if (!normalized) return true;

  if (/^\d+$/.test(normalized)) {
    return new RegExp(`(?<!\\d)${normalized}(?!\\d)`, "u").test(haystack);
  }
  if (/^[\p{L}\p{N}][\p{L}\p{N}-]*$/u.test(normalized)) {
    const escaped = escapeRegExp(normalized);
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(haystack);
  }
  return haystack.includes(normalized);
}

function collapseWhitespace(text: string): string {
  return text
    .trim()
    .replace(/^```[a-z]*\s*/i, "")
    .replace(/\s*```$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isValidJson(content: string): boolean {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

/**
 * Evaluates a probe's success criteria.
 *
 * Precedence: `expectedPattern` → `expectedExact` → `expectedContains`. A
 * forbidden marker always fails the probe, whichever rule applies. Returns
 * `undefined` when the probe defines no checkable marker at all.
 */
export function expectedMatches(execution: ProbeExecution): boolean | undefined {
  const hasRule =
    Boolean(execution.expectedPattern) ||
    Boolean(execution.expectedExact) ||
    Boolean(execution.expectedContains?.length) ||
    Boolean(execution.forbiddenContains?.length);
  if (!hasRule) return undefined;

  const content = execution.content ?? "";
  const normalized = normalizeForMatching(content);

  for (const forbidden of execution.forbiddenContains ?? []) {
    if (markerMatches(normalized, forbidden)) return false;
  }

  if (execution.expectedPattern) {
    try {
      if (!new RegExp(execution.expectedPattern, "iu").test(content)) return false;
    } catch {
      return false;
    }
  }

  if (execution.expectedExact) {
    if (collapseWhitespace(content) !== collapseWhitespace(execution.expectedExact)) return false;
  }

  if (!execution.expectedPattern && !execution.expectedExact) {
    for (const expected of execution.expectedContains ?? []) {
      if (!markerMatches(normalized, expected)) return false;
    }
  }

  return true;
}

/**
 * First family the answer claims for itself, judged from a self-reference
 * context. Returns undefined when the answer does not identify its own family
 * or names several families at once.
 */
export function identifyMentionedFamily(content: string): FamilyId | undefined {
  const families = identifySelfFamilies(content);
  return families.length === 1 ? families[0] : undefined;
}

function selfIdentifiedFamilies(execution: ProbeExecution): FamilyId[] {
  const fromContent = identifySelfFamilies(execution.content ?? "");
  if (fromContent.length) return fromContent;
  return identifySelfFamilies(execution.reasoningContent ?? "");
}

function average(values: number[]): number | undefined {
  if (!values.length) return undefined;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function baseProbeId(probeId: string): string {
  return probeId.replace(/-(?:r\d+|adv-\d+)$/i, "");
}

function settingsKey(execution: ProbeExecution): string {
  return `${execution.temperature ?? "unset"}|${execution.topP ?? "unset"}`;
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
          ? "The answer satisfied this probe's success criteria."
          : "The answer did not satisfy this probe's success criteria (missing or forbidden marker).",
        reliability: "medium",
      });
    }
    if (execution.category === "identity") {
      const mentioned = selfIdentifiedFamilies(execution);
      observations.push({
        id: `identity:${execution.probeId}`,
        category: "behavioral",
        probeId: execution.probeId,
        title: mentioned.length ? "Self-identification observed" : "No recognizable self-identification",
        detail: mentioned.length
          ? `The answer identified itself as ${mentioned.join(", ")} in a self-referential sentence. Self-identification is weak evidence because wrappers can change it.`
          : "The answer did not contain a self-referential model-family name.",
        reliability: "low",
      });
    }
    if (execution.rawModel) {
      const rawFamily = inferClaimedFamily(execution.rawModel);
      observations.push({
        id: `raw-model:${execution.probeId}`,
        category: "metadata",
        probeId: execution.probeId,
        title:
          rawFamily !== "unknown" && rawFamily !== assertedFamily
            ? "Returned model family differs from claim"
            : "Returned model metadata observed",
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
    // Answers produced under different sampling settings cannot be compared:
    // variation would only restate the settings change.
    if (new Set(group.map(settingsKey)).size > 1) continue;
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
      const mentioned = selfIdentifiedFamilies(execution);
      for (const family of mentioned) mentionedFamilies.add(family);
      if (mentioned.length === 1 && assertedFamily !== "unknown" && mentioned[0] !== assertedFamily) {
        findings.push({
          id: `spoof:self-id:${execution.probeId}`,
          classification: "metadata-mismatch",
          severity: "medium",
          probeId: execution.probeId,
          detail: `Self-identification suggests ${mentioned[0]}, while the claimed family is ${assertedFamily}. System prompts or wrappers can cause this, so it is not proof of substitution.`,
        });
      } else if (mentioned.length > 1 && !mentioned.includes(assertedFamily as FamilyId)) {
        // Several families named and the claim is not among them: record the
        // inconsistency, but do not escalate to a substitution charge.
        findings.push({
          id: `spoof:self-id-ambiguous:${execution.probeId}`,
          classification: "metadata-inconsistency",
          severity: "low",
          probeId: execution.probeId,
          detail: `The answer mentioned several families (${mentioned.join(", ")}) without a single self-identification, and none of them is the claimed ${assertedFamily}. Treat this as ambiguous wording, not as a mismatch.`,
        });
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
