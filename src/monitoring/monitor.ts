import { compareSnapshots, type RunSnapshot } from "../fingerprint/drift.js";
import { validateProviderUrl } from "../security/urlPolicy.js";

/**
 * Continuous monitoring helpers: baseline comparison, alert records,
 * schedule planning, and optional webhook delivery.
 *
 * Scheduling itself is the caller's job (OS scheduler, CI cron, or a
 * desktop timer); this module decides what is due and what changed so
 * the same logic works in every host. Alerts carry no secrets.
 */

export type AlertSeverity = "low" | "medium" | "high";

export interface MonitorAlert {
  kind: string;
  severity: AlertSeverity;
  detail: string;
  providerId: string;
  timestamp: string;
}

export interface MonitorThresholds {
  /** Minimum total-token change (absolute) before a token alert fires. */
  minTokenChange?: number;
  /** Minimum relative total-token change (0-1) before a token alert fires. */
  minTokenRelativeChange?: number;
  /** Behavioral similarity drop (points) that counts as drift. */
  behavioralDropPoints?: number;
}

const DEFAULT_THRESHOLDS: Required<MonitorThresholds> = {
  minTokenChange: 1000,
  minTokenRelativeChange: 0.5,
  behavioralDropPoints: 25,
};

export function evaluateBaseline(
  baseline: RunSnapshot,
  current: RunSnapshot,
  thresholds: MonitorThresholds = {},
): MonitorAlert[] {
  if (baseline.providerId !== current.providerId) return [];
  const limits = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const alerts: MonitorAlert[] = compareSnapshots(baseline, current).map((drift) => ({
    kind: drift.kind,
    severity: drift.kind === "top-family-change" || drift.kind === "status-change" ? "high" : "medium",
    detail: drift.detail,
    providerId: current.providerId,
    timestamp: current.timestamp,
  }));

  if (
    baseline.totalTokens !== null &&
    current.totalTokens !== null &&
    baseline.totalTokens > 0 &&
    Math.abs(current.totalTokens - baseline.totalTokens) >= limits.minTokenChange &&
    Math.abs(current.totalTokens - baseline.totalTokens) / baseline.totalTokens >= limits.minTokenRelativeChange
  ) {
    alerts.push({
      kind: "token-usage-change",
      severity: "medium",
      detail: `Total reported tokens changed from ${baseline.totalTokens} to ${current.totalTokens} between baseline and current run. Routing, pricing tier, or model changes can all contribute.`,
      providerId: current.providerId,
      timestamp: current.timestamp,
    });
  }

  if (
    baseline.behavioralSimilarity !== null &&
    current.behavioralSimilarity !== null &&
    baseline.behavioralSimilarity - current.behavioralSimilarity >= limits.behavioralDropPoints
  ) {
    alerts.push({
      kind: "behavioral-similarity-drop",
      severity: "medium",
      detail: `Behavioral similarity dropped from ${baseline.behavioralSimilarity} to ${current.behavioralSimilarity}. This is a drift signal, not proof the underlying model changed.`,
      providerId: current.providerId,
      timestamp: current.timestamp,
    });
  }

  return alerts;
}

export function buildTimeline(snapshots: RunSnapshot[], providerId?: string): RunSnapshot[] {
  return snapshots
    .filter((item) => !providerId || item.providerId === providerId)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export interface MonitoringSchedule {
  due: boolean;
  nextRunAt: string;
  intervalMinutes: number;
}

export function planMonitoringSchedule(input: {
  intervalMinutes: number;
  lastRunAt?: string | null;
  now?: Date;
}): MonitoringSchedule {
  const intervalMinutes = Math.max(1, Math.floor(input.intervalMinutes));
  const now = input.now ?? new Date();
  const last = input.lastRunAt ? new Date(input.lastRunAt) : null;
  if (!last || Number.isNaN(last.getTime())) {
    return { due: true, nextRunAt: now.toISOString(), intervalMinutes };
  }
  const next = new Date(last.getTime() + intervalMinutes * 60_000);
  return { due: now.getTime() >= next.getTime(), nextRunAt: next.toISOString(), intervalMinutes };
}

export interface WebhookResult {
  ok: boolean;
  status: number;
}

export async function sendAlertWebhook(
  url: string,
  payload: unknown,
  options: {
    fetchFn?: typeof fetch;
    timeoutMs?: number;
    allowPrivate?: boolean;
  } = {},
): Promise<WebhookResult> {
  const issue = validateProviderUrl(url, { allowPrivate: options.allowPrivate ?? false });
  if (issue) throw new Error(`Webhook URL rejected: ${issue}`);
  const doFetch = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Webhook failed with status ${response.status}.`);
    return { ok: true, status: response.status };
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw new Error(`Webhook timed out after ${timeoutMs}ms.`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
