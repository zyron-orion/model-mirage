import type { Probe, ProbeExecution, ProviderConfig, ProviderProtocol } from "../types.js";
import { hostMatchesDomain, hostnameOf } from "../hostname.js";
import { executeAnthropicProbe } from "./anthropic.js";
import { executeGeminiProbe } from "./gemini.js";
import { executeOpenAiCompatibleProbe, type ExecuteOptions } from "./openAiCompatible.js";

export type { ExecuteOptions };

export function inferProtocol(provider: ProviderConfig): ProviderProtocol {
  if (provider.protocol) return provider.protocol;
  // Match on the parsed hostname only. Substring matching on the raw URL
  // misroutes lookalikes such as `evil.example/anthropic.com/v1` or
  // `anthropic.com.evil.example` to the native adapters.
  const host = hostnameOf(provider.baseUrl);
  if (hostMatchesDomain(host, "anthropic.com")) return "anthropic";
  if (hostMatchesDomain(host, "generativelanguage.googleapis.com")) return "gemini";
  return "openai-compatible";
}

export async function executeProbe(
  provider: ProviderConfig,
  probe: Probe,
  options: ExecuteOptions = {},
): Promise<ProbeExecution> {
  switch (inferProtocol(provider)) {
    case "anthropic":
      return executeAnthropicProbe(provider, probe, options);
    case "gemini":
      return executeGeminiProbe(provider, probe, options);
    case "openai-compatible":
    default:
      return executeOpenAiCompatibleProbe(provider, probe, options);
  }
}
