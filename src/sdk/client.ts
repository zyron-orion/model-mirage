import type { Probe, ProviderAssessment, ProviderConfig } from "../types.js";
import { getProbeSuite, type ProbeSuiteMode } from "../fingerprint/probes.js";
import { runFingerprint, type RunnerOptions } from "../fingerprint/runner.js";
import { assessProvider } from "../fingerprint/scoring.js";
import { createSnapshot, type RunSnapshot } from "../fingerprint/drift.js";
import { evaluateBaseline, type MonitorAlert } from "../monitoring/monitor.js";

/**
 * Small TypeScript SDK facade over the fingerprinting engine.
 *
 * The same functions back the CLI and the GUI, so library callers get the
 * exact assessments, evidence records, and reports the apps produce.
 * Scores remain experimental and uncalibrated; see docs/PHASE4.md.
 */

export interface InspectOptions extends RunnerOptions {
  suite?: Probe[];
  mode?: ProbeSuiteMode;
}

export async function inspectProvider(
  provider: ProviderConfig,
  options: InspectOptions = {},
): Promise<ProviderAssessment> {
  const probes = options.suite ?? getProbeSuite(options.mode ?? "quick");
  const executions = await runFingerprint(provider, probes, options);
  return assessProvider(provider, executions);
}

export async function inspectProviders(
  providers: ProviderConfig[],
  options: InspectOptions = {},
): Promise<ProviderAssessment[]> {
  const assessments: ProviderAssessment[] = [];
  for (const provider of providers) {
    assessments.push(await inspectProvider(provider, options));
  }
  return assessments;
}

export function assessAgainstBaseline(
  assessment: ProviderAssessment,
  baseline: RunSnapshot,
): MonitorAlert[] {
  return evaluateBaseline(baseline, createSnapshot(assessment));
}
