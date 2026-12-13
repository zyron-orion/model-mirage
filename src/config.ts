import { readFile } from "node:fs/promises";
import type { ProviderConfig } from "./types.js";
import { allowPrivateUrlsFromEnv, assertSafeProviderUrl } from "./security/urlPolicy.js";

export interface CliOptions {
  command: string;
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  claimedModel?: string;
  configPath?: string;
  mode: "quick" | "full" | "stress";
  json: boolean;
  format: "markdown" | "json" | "csv";
  rounds: number;
  maxRequests?: number;
  failOnMismatch?: boolean;
  output?: string;
  timeoutMs: number;
}

function valueAfter(args: string[], flag: string): string | undefined {
  // Support both `--flag value` and `--flag=value`.
  const inlinePrefix = `${flag}=`;
  const inline = args.find((arg) => arg.startsWith(inlinePrefix));
  if (inline !== undefined) {
    const value = inline.slice(inlinePrefix.length);
    if (!value) throw new Error(`Missing value for ${flag}.`);
    return value;
  }
  const index = args.indexOf(flag);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`Missing value for ${flag}.`);
  return value;
}

export function parseArgs(argv: string[]): CliOptions {
  const [command = "inspect", ...rest] = argv;
  const timeoutRaw = valueAfter(rest, "--timeout-ms");
  const timeoutMs = timeoutRaw ? Number(timeoutRaw) : 30_000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("--timeout-ms must be a positive number.");
  }

  const formatValue = valueAfter(rest, "--format")?.toLowerCase();
  let format: CliOptions["format"];
  if (formatValue !== undefined) {
    if (formatValue !== "markdown" && formatValue !== "json" && formatValue !== "csv") {
      throw new Error("--format must be markdown, json, or csv.");
    }
    format = formatValue;
  } else {
    format = rest.includes("--csv") ? "csv" : rest.includes("--json") ? "json" : "markdown";
  }
  const roundsRaw = valueAfter(rest, "--rounds");
  const rounds = roundsRaw ? Number(roundsRaw) : 1;
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5) {
    throw new Error("--rounds must be an integer between 1 and 5.");
  }
  const maxRequestsRaw = valueAfter(rest, "--max-requests");
  const maxRequests = maxRequestsRaw ? Number(maxRequestsRaw) : undefined;
  if (maxRequests !== undefined && (!Number.isInteger(maxRequests) || maxRequests < 1)) {
    throw new Error("--max-requests must be a positive integer.");
  }

  return {
    command,
    baseUrl: valueAfter(rest, "--base-url") ?? process.env.MODEL_MIRAGE_BASE_URL,
    model: valueAfter(rest, "--model") ?? process.env.MODEL_MIRAGE_MODEL,
    apiKey: valueAfter(rest, "--api-key") ?? process.env.MODEL_MIRAGE_API_KEY,
    claimedModel:
      valueAfter(rest, "--claimed-model") ??
      process.env.MODEL_MIRAGE_CLAIMED_MODEL ??
      valueAfter(rest, "--model") ??
      process.env.MODEL_MIRAGE_MODEL,
    configPath: valueAfter(rest, "--config"),
    mode: rest.includes("--stress") ? "stress" : rest.includes("--full") ? "full" : "quick",
    json: format === "json",
    format,
    rounds,
    maxRequests,
    failOnMismatch: rest.includes("--fail-on-mismatch"),
    output: valueAfter(rest, "--output"),
    timeoutMs,
  };
}

function normalizeProvider(raw: unknown, index: number): ProviderConfig {
  if (!raw || typeof raw !== "object") throw new Error(`Provider at index ${index} must be an object.`);
  const item = raw as Record<string, unknown>;
  const baseUrl = typeof item.baseUrl === "string" ? item.baseUrl : typeof item.base_url === "string" ? item.base_url : undefined;
  const rawModel = typeof item.model === "string" && item.model.trim() ? item.model : undefined;
  const claimedModel =
    typeof item.claimedModel === "string"
      ? item.claimedModel
      : typeof item.claimed_model === "string"
        ? item.claimed_model
        : rawModel;
  if (!baseUrl) throw new Error(`Provider at index ${index} is missing baseUrl.`);
  if (!rawModel) {
    throw new Error(
      `Provider at index ${index} is missing the model id sent to the endpoint. "unknown" is not a usable model id.`,
    );
  }
  assertSafeProviderUrl(baseUrl, { allowPrivate: allowPrivateUrlsFromEnv() });
  const protocol =
    item.protocol === "anthropic" || item.protocol === "gemini" || item.protocol === "openai-compatible"
      ? item.protocol
      : undefined;

  return {
    id: typeof item.id === "string" ? item.id : `provider-${index + 1}`,
    label: typeof item.label === "string" ? item.label : typeof item.name === "string" ? item.name : `Provider ${index + 1}`,
    baseUrl,
    // rawModel is guaranteed non-empty by the guard above; never fall back
    // to a fabricated "unknown" model id.
    model: rawModel,
    claimedModel,
    claimedProvider:
      typeof item.claimedProvider === "string"
        ? item.claimedProvider
        : typeof item.claimed_provider === "string"
          ? item.claimed_provider
          : undefined,
    apiKey: typeof item.apiKey === "string" ? item.apiKey : typeof item.api_key === "string" ? item.api_key : undefined,
    protocol,
    headers:
      item.headers && typeof item.headers === "object" && !Array.isArray(item.headers)
        ? (item.headers as Record<string, string>)
        : undefined,
  };
}

export async function resolveProviders(options: CliOptions): Promise<ProviderConfig[]> {
  if (options.configPath) {
    const text = await readFile(options.configPath, "utf8");
    const parsed = JSON.parse(text) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { providers?: unknown }).providers)
        ? (parsed as { providers: unknown[] }).providers
        : undefined;
    if (!list || list.length === 0) throw new Error("Config must contain a non-empty providers array.");
    return list.map(normalizeProvider);
  }

  if (!options.baseUrl) throw new Error("Missing --base-url or MODEL_MIRAGE_BASE_URL.");
  if (!options.model) {
    throw new Error(
      "Missing --model: the model id sent to the endpoint is required. --claimed-model stays optional and defaults to the model id.",
    );
  }
  assertSafeProviderUrl(options.baseUrl, { allowPrivate: allowPrivateUrlsFromEnv() });

  return [
    {
      id: "provider-1",
      label: "Target provider",
      baseUrl: options.baseUrl,
      model: options.model,
      claimedModel: options.claimedModel,
      apiKey: options.apiKey,
      // No protocol forced here: executeProbe infers Anthropic/Gemini from
      // the base URL when the caller did not pick one explicitly.
    },
  ];
}
