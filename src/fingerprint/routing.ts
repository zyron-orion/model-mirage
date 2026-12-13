import type { ProbeExecution, RoutingAnalysis, RoutingFinding } from "../types.js";
import { identifyMentionedFamily } from "./observations.js";
import { baseProbeIdOf } from "./dna.js";

function mean(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/**
 * Analyzes whether responses from one endpoint look stable across rounds,
 * or whether metadata/behavior shifts suggest routing or substitution.
 * Behavioral variation alone never proves that the model was substituted.
 */
export function analyzeRouting(executions: ProbeExecution[]): RoutingAnalysis {
  const successful = executions.filter((item) => item.ok);
  const findings: RoutingFinding[] = [];

  if (successful.length < 3) {
    return {
      classification: "insufficient-evidence",
      findings: [
        {
          kind: "insufficient-samples",
          detail: `Only ${successful.length} successful probe(s); routing cannot be assessed reliably.`,
          severity: "medium",
        },
      ],
      successfulProbes: successful.length,
      note: "At least 3 successful probes are required. Absence of a routing signal is not proof that routing is stable.",
    };
  }

  const rawModels = [...new Set(successful.flatMap((item) => (item.rawModel ? [item.rawModel] : [])))];
  const rawModelVariance = rawModels.length > 1;
  if (rawModelVariance) {
    findings.push({
      kind: "returned-model-variance",
      detail: `The endpoint returned different model identifiers across probes: ${rawModels.join(", ")}. Server metadata is an unverified claim, but variance is a routing signal.`,
      severity: "medium",
    });
  }

  const selfIdentified = new Set<string>();
  for (const execution of successful) {
    if (execution.category !== "identity") continue;
    const mentioned = identifyMentionedFamily(execution.content) ?? identifyMentionedFamily(execution.reasoningContent ?? "");
    if (mentioned) selfIdentified.add(mentioned);
  }
  const selfIdVariance = selfIdentified.size > 1;
  if (selfIdVariance) {
    findings.push({
      kind: "self-identification-variance",
      detail: `Self-identification differed across identity probes: ${[...selfIdentified].join(", ")}. Wrappers and system prompts can cause this, so it is not proof of substitution.`,
      severity: "medium",
    });
  }

  const repeated = new Map<string, ProbeExecution[]>();
  for (const execution of successful) {
    const key = baseProbeIdOf(execution.probeId);
    repeated.set(key, [...(repeated.get(key) ?? []), execution]);
  }
  let repeatGroups = 0;
  let identicalGroups = 0;
  let skippedGroups = 0;
  for (const group of repeated.values()) {
    if (group.length < 2) continue;
    // Answers produced with different sampling settings differ by construction;
    // counting that as routing variation would blame the endpoint for the
    // tool's own settings change.
    if (new Set(group.map((item) => `${item.temperature ?? "unset"}|${item.topP ?? "unset"}`)).size > 1) {
      skippedGroups += 1;
      continue;
    }
    repeatGroups += 1;
    if (new Set(group.map((item) => item.content.trim().toLowerCase())).size === 1) identicalGroups += 1;
  }
  const identicalRatio = repeatGroups ? identicalGroups / repeatGroups : null;
  const behaviorVariation = identicalRatio !== null && identicalRatio < 0.5;
  if (behaviorVariation) {
    findings.push({
      kind: "repeated-answer-variation",
      detail: `Repeated probes returned different normalized answers in most repeated groups (identical ratio ${identicalRatio.toFixed(2)} over ${repeatGroups} group(s)). Sampling temperature, routing, or model changes can all contribute.`,
      severity: "medium",
    });
  }
  if (skippedGroups > 0) {
    findings.push({
      kind: "repeats-not-comparable",
      detail: `${skippedGroups} repeated group(s) were skipped because their sampling settings differed; answer variation there cannot be attributed to routing.`,
      severity: "low",
    });
  }

  const round1 = successful.filter((item) => (item.round ?? 1) === 1).map((item) => item.latencyMs);
  const laterRounds = successful.filter((item) => (item.round ?? 1) > 1).map((item) => item.latencyMs);
  const meanRound1 = mean(round1);
  const meanLater = mean(laterRounds);
  const latencyShift =
    meanRound1 !== null &&
    meanLater !== null &&
    meanRound1 > 0 &&
    meanLater >= meanRound1 * 1.5 &&
    meanLater - meanRound1 >= 300;
  if (latencyShift) {
    findings.push({
      kind: "latency-shift",
      detail: `Average latency rose from ${Math.round(meanRound1!)}ms in round 1 to ${Math.round(meanLater!)}ms in later rounds. Load and routing can both cause latency shifts.`,
      severity: "low",
    });
  }

  const finishReasons = [...new Set(successful.flatMap((item) => (item.finishReason ? [item.finishReason] : [])))];
  if (finishReasons.length > 1) {
    findings.push({
      kind: "finish-reason-variance",
      detail: `Finish reasons varied across probes: ${finishReasons.join(", ")}. This is weak evidence on its own.`,
      severity: "low",
    });
  }

  let classification: RoutingAnalysis["classification"];
  if (rawModelVariance && (behaviorVariation || selfIdVariance)) {
    classification = "possible-model-substitution";
  } else if (rawModelVariance || latencyShift) {
    classification = "possible-routing-change";
  } else if (behaviorVariation || selfIdVariance) {
    classification = "behavioral-variation";
  } else {
    classification = "consistent-behavior";
  }

  return {
    classification,
    findings,
    successfulProbes: successful.length,
    note:
      classification === "consistent-behavior"
        ? "No routing or substitution signal was observed in this run. That is not proof that the endpoint never routes differently."
        : "This classification is a signal for further testing, not proof of substitution. Re-run the same suite in separate sessions to corroborate it.",
  };
}
