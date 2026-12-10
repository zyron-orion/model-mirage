import type { Probe, ProbeExecution, ProviderConfig } from "../types.js";
import { executeProbe, type ExecuteOptions } from "../providers/executeProbe.js";
import { buildAdaptiveSuite } from "./adaptive.js";

export interface RunnerOptions extends ExecuteOptions {
  rounds?: number;
  seed?: number;
  onProgress?: (info: {
    providerId: string;
    round: number;
    probe: Probe;
    completed: number;
    total: number;
  }) => void;
}

/**
 * Fingerprint mode tests providers separately on purpose.
 * It never uses fallback, because a fallback answer would contaminate the
 * evidence collected for the provider being evaluated.
 */
export async function runFingerprint(
  provider: ProviderConfig,
  probes: Probe[],
  options: RunnerOptions = {},
): Promise<ProbeExecution[]> {
  const rounds = Math.max(1, options.rounds ?? 1);
  const executions: ProbeExecution[] = [];
  let completed = 0;
  const total = probes.length * rounds;

  for (let round = 1; round <= rounds; round++) {
    const suite = buildAdaptiveSuite(probes, { seed: options.seed ?? 42, round });
    for (const probe of suite) {
      options.onProgress?.({ providerId: provider.id, round, probe, completed, total });
      const execution = await executeProbe(provider, probe, options);
      executions.push({
        ...execution,
        expectedContains: probe.expectedContains,
        round,
        temperature: execution.temperature ?? probe.temperature,
        topP: execution.topP ?? probe.topP,
      });
      completed += 1;
    }
  }

  return executions;
}
