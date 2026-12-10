import type {
  FallbackAttempt,
  FallbackResult,
  Probe,
  ProbeExecution,
  ProviderConfig,
} from "../types.js";
import { FALLBACK_ERROR_KINDS } from "./errors.js";
import { executeProbe } from "./executeProbe.js";

export type ProviderCaller = (
  provider: ProviderConfig,
  probe: Probe,
) => Promise<ProbeExecution>;

/**
 * Normal request mode with sequential fallback.
 * Fingerprint mode intentionally does NOT use this function: every provider
 * must be tested separately so results cannot be contaminated by fallback.
 */
export async function executeWithFallback(
  providers: ProviderConfig[],
  probe: Probe,
  caller: ProviderCaller = (provider, currentProbe) => executeProbe(provider, currentProbe),
): Promise<FallbackResult> {
  const attempts: FallbackAttempt[] = [];

  for (const provider of providers) {
    const execution = await caller(provider, probe);
    attempts.push({ providerId: provider.id, execution });

    if (execution.ok) {
      return { execution, providerUsed: provider, attempts };
    }

    const kind = execution.error?.kind;
    if (!kind || !FALLBACK_ERROR_KINDS.has(kind)) {
      return { execution, attempts };
    }
  }

  return { execution: attempts.at(-1)?.execution, attempts };
}
