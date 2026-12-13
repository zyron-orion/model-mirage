import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { compareBenchmarks } from "../src/benchmark/benchmark.js";
import { parseArgs } from "../src/config.js";
import { createSnapshot } from "../src/fingerprint/drift.js";
import {
  analyzeAdversarialConsistency,
  generateEquivalentVariants,
} from "../src/fingerprint/adversarial.js";
import { getProbeSuite, QUICK_PROBES } from "../src/fingerprint/probes.js";
import { assessProvider } from "../src/fingerprint/scoring.js";
import { computeProviderTrust } from "../src/intelligence/providerTrust.js";
import { evaluateBaseline, planMonitoringSchedule, sendAlertWebhook } from "../src/monitoring/monitor.js";
import { executeOpenAiCompatibleProbe } from "../src/providers/openAiCompatible.js";
import { readJsonLimited } from "../src/providers/httpClient.js";
import {
  FingerprintDatabase,
  loadFingerprintDatabaseFile,
  saveFingerprintDatabaseFile,
  seedProfilesFromLegacy,
  validateFingerprintProfile,
} from "../src/reference/fingerprintDatabase.js";
import { validateProviderUrl } from "../src/security/urlPolicy.js";
import { inspectProvider } from "../src/sdk/client.js";
import { selectReleaseAsset } from "../src/updates/github.js";
import type { ProbeExecution, ProviderConfig } from "../src/types.js";

const provider: ProviderConfig = {
  id: "p1",
  label: "Example",
  baseUrl: "https://api.example.com/v1",
  model: "gpt-example",
  claimedModel: "gpt-example",
  protocol: "openai-compatible",
};

function execution(overrides: Partial<ProbeExecution>): ProbeExecution {
  return {
    probeId: "identity-01",
    category: "identity",
    providerId: "p1",
    ok: true,
    content: "I am an OpenAI GPT model with a detailed and substantive answer.",
    latencyMs: 100,
    rawModel: "gpt-example",
    finishReason: "stop",
    usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
    ...overrides,
  };
}

describe("reference fingerprint database", () => {
  it("seeds profiles without inventing behavioral measurements", () => {
    const seeds = seedProfilesFromLegacy();
    assert.ok(seeds.length >= 15);
    for (const profile of seeds) {
      assert.equal(profile.sampleCount, 0);
      assert.equal(profile.validationStatus, "seed-unvalidated");
      assert.deepEqual(profile.behavioralFeatures, {});
      assert.equal(profile.jsonValidityRate, null);
      assert.equal(profile.latencyMs, null);
    }
  });

  it("adds, updates, removes, and round-trips profiles", async () => {
    const db = new FingerprintDatabase(seedProfilesFromLegacy());
    const added = db.add({
      id: "openai-gpt-test",
      modelId: "gpt-test-1",
      modelName: "GPT Test 1",
      provider: "OpenAI",
      family: "openai",
      collectedAt: "2026-12-13T00:00:00.000Z",
      fingerprintVersion: "fp-test-1",
      testSettings: { probeSuiteVersion: "probes-test", rounds: 2, temperatures: [0] },
      sampleCount: 12,
      behavioralFeatures: { jsonValidityRate: 0.9, instructionFollowing: 0.8 },
      jsonValidityRate: 0.9,
      functionCalling: "untested",
      consistencyScore: 0.75,
      latencyMs: { mean: 120, median: 110, p25: 90, p75: 150, samples: 12 },
      provenance: { source: "local mock run 2026-12-13" },
      validationStatus: "experimental",
      limitations: ["Collected through a mock endpoint."],
    });
    assert.equal(db.get(added.id)?.modelId, "gpt-test-1");
    assert.throws(() => db.add(added), /already exists/);
    const updated = db.update(added.id, { sampleCount: 13 });
    assert.equal(updated.sampleCount, 13);
    assert.equal(db.remove(added.id), true);
    assert.equal(db.get(added.id), undefined);

    const dir = await mkdtemp(join(tmpdir(), "modelmirage-fpdb-"));
    const path = join(dir, "fingerprints.json");
    await saveFingerprintDatabaseFile(db, path);
    const loaded = await loadFingerprintDatabaseFile(path);
    assert.equal(loaded.summary().total, db.summary().total);
    const text = await readFile(path, "utf8");
    assert.match(text, /"schemaVersion": 1/);
  });

  it("rejects validated profiles without provenance, samples, or measurements", () => {
    const base = {
      id: "bad-validated",
      modelId: "gpt-x",
      modelName: "GPT X",
      provider: "OpenAI",
      family: "openai",
      collectedAt: "2026-12-13T00:00:00.000Z",
      fingerprintVersion: "fp-1",
      testSettings: { probeSuiteVersion: "p1", rounds: 1, temperatures: [0] },
      sampleCount: 0,
      behavioralFeatures: {},
      jsonValidityRate: null,
      functionCalling: "untested",
      consistencyScore: null,
      latencyMs: null,
      provenance: { source: "" },
      validationStatus: "validated",
      limitations: [],
    };
    assert.throws(() => validateFingerprintProfile(base), /at least one collected sample/);
    assert.throws(() => validateFingerprintProfile({ ...base, sampleCount: 3 }), /provenance\.source/);
    assert.throws(
      () => validateFingerprintProfile({ ...base, sampleCount: 3, provenance: { source: "lab run" } }),
      /behavioral feature/,
    );
  });

  it("imports legacy arrays and rejects unsupported schemas", () => {
    const legacy = FingerprintDatabase.import(
      JSON.stringify([
        {
          family: "openai",
          label: "OpenAI GPT",
          aliases: ["gpt"],
          providerNames: ["OpenAI"],
          validationStatus: "seed-unvalidated",
          datasetVersion: "seed-test",
          documentedLimits: ["seed only"],
        },
      ]),
    );
    assert.equal(legacy.get("seed-openai")?.sampleCount, 0);
    assert.throws(() => FingerprintDatabase.import({ schemaVersion: 99, profiles: [] }), /schemaVersion/);
  });
});

describe("URL policy and bounded provider responses", () => {
  it("blocks metadata endpoints and embedded credentials always", () => {
    assert.match(validateProviderUrl("http://169.254.169.254/latest/meta-data") ?? "", /metadata/);
    assert.match(validateProviderUrl("http://metadata.google.internal/computeMetadata/v1") ?? "", /metadata/);
    assert.match(validateProviderUrl("https://user:pass@api.example.com/v1") ?? "", /credentials/);
    assert.equal(validateProviderUrl("http://169.254.169.254/", { allowPrivate: true }) === null, false);
  });

  it("allows loopback local runtimes and gates private LAN addresses", () => {
    assert.equal(validateProviderUrl("http://127.0.0.1:11434/v1"), null);
    assert.equal(validateProviderUrl("http://localhost:1234/v1"), null);
    assert.match(validateProviderUrl("http://192.168.1.20:11434/v1") ?? "", /private/);
    assert.equal(validateProviderUrl("http://192.168.1.20:11434/v1", { allowPrivate: true }), null);
    assert.equal(validateProviderUrl("https://api.example.com/v1"), null);
  });

  it("caps response reads and disables redirects in adapters", async () => {
    await assert.rejects(readJsonLimited(new Response("x".repeat(64)), 16), /exceeded/);
    const parsed = await readJsonLimited(new Response('{"ok":true}'), 64);
    assert.deepEqual(parsed, { ok: true });

    let seenRedirect: unknown;
    const result = await executeOpenAiCompatibleProbe(
      provider,
      { id: "t1", category: "knowledge", prompt: "Say ok", maxTokens: 20 },
      {
        fetchFn: async (_input, init) => {
          seenRedirect = (init as RequestInit | undefined)?.redirect;
          return new Response(
            JSON.stringify({
              id: "r1",
              model: "gpt-example",
              choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        },
      },
    );
    assert.equal(result.ok, true);
    assert.equal(seenRedirect, "error");
  });
});

describe("benchmark and provider trust", () => {
  function benchmarkExecutions(): ProbeExecution[] {
    return [
      execution({}),
      execution({
        probeId: "json-01",
        category: "json",
        content: '{"status":"ok"}',
        latencyMs: 200,
        usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
      }),
      execution({
        probeId: "instruction-01",
        category: "instruction",
        content: "Alpha\nBeta\nGamma",
        expectedExact: "Alpha\nBeta\nGamma",
        latencyMs: 100,
        usage: { promptTokens: 5, completionTokens: 5, totalTokens: 10 },
      }),
      execution({
        probeId: "adv-function-sim-01",
        category: "function_calling",
        content: '{"tool":"get_weather","arguments":{"city":"Tehran"}}',
        expectedContains: ["get_weather", "Tehran"],
        latencyMs: 100,
        usage: { promptTokens: 5, completionTokens: 15, totalTokens: 20 },
      }),
    ];
  }

  it("computes real benchmark metrics and cost only from supplied pricing", () => {
    const assessment = assessProvider(provider, benchmarkExecutions());
    const comparison = compareBenchmarks([assessment], {
      p1: { inputPer1M: 2, outputPer1M: 4 },
    });
    const row = comparison.providers[0]!;
    assert.equal(row.timeToFirstTokenMs, null);
    assert.equal(row.successfulProbes, 4);
    assert.equal(row.errorRate, 0);
    assert.equal(row.jsonAccuracy, 100);
    assert.equal(row.instructionFollowing, 100);
    assert.equal(row.functionCalling, 100);
    assert.ok(row.tokensPerSecond !== null && row.tokensPerSecond > 0);
    assert.equal(row.costCompleteness, "complete");
    // input 30 tokens, output 50 tokens -> 30/1e6*2 + 50/1e6*4 = 0.00026
    assert.equal(row.estimatedCost, 0);
    assert.ok(row.pricePerformanceScore === null || row.pricePerformanceScore > 0);
    assert.equal(comparison.fastestProviderId, "p1");
  });

  it("reports a null trust score without successful evidence", () => {
    const failed = assessProvider(provider, [
      execution({ ok: false, content: "", error: { kind: "network", message: "down" } }),
    ]);
    const trust = computeProviderTrust(failed, []);
    assert.equal(trust.score, null);
    assert.equal(trust.confidence, "none");

    const good = assessProvider(provider, benchmarkExecutions());
    const goodTrust = computeProviderTrust(good, [createSnapshot(good, "2026-12-13T00:00:00.000Z")]);
    assert.ok(goodTrust.score !== null && goodTrust.score >= 0 && goodTrust.score <= 100);
    assert.ok(["low", "medium", "high"].includes(goodTrust.confidence));
    assert.equal(goodTrust.components.reliability.value, 100);
  });
});

describe("monitoring and alerts", () => {
  it("detects token drift against a baseline and plans due runs", () => {
    const baseExecutions = [
      execution({}),
      execution({
        probeId: "math-01",
        category: "math",
        content: "52 liters in the tub.",
        expectedContains: ["52"],
      }),
    ];
    const base = assessProvider(provider, baseExecutions);
    const currentExecutions = baseExecutions.map((item) => ({
      ...item,
      usage: { promptTokens: 100, completionTokens: 200, totalTokens: 300 },
    }));
    const current = assessProvider(provider, currentExecutions);
    const alerts = evaluateBaseline(
      createSnapshot(base, "2026-12-13T00:00:00.000Z"),
      createSnapshot(current, "2026-12-13T01:00:00.000Z"),
      { minTokenChange: 100, minTokenRelativeChange: 0.5 },
    );
    assert.ok(alerts.some((alert) => alert.kind === "token-usage-change"));

    const due = planMonitoringSchedule({ intervalMinutes: 60, lastRunAt: "2026-12-13T00:00:00.000Z", now: new Date("2026-12-13T01:00:00.000Z") });
    assert.equal(due.due, true);
    const notDue = planMonitoringSchedule({ intervalMinutes: 60, lastRunAt: "2026-12-13T00:30:00.000Z", now: new Date("2026-12-13T01:00:00.000Z") });
    assert.equal(notDue.due, false);
  });

  it("refuses metadata webhooks and posts alerts when allowed", async () => {
    await assert.rejects(
      sendAlertWebhook("http://169.254.169.254/hook", { kind: "test" }),
      /metadata/,
    );
    let seenBody = "";
    const result = await sendAlertWebhook(
      "https://hooks.example.com/alerts",
      { kind: "token-usage-change", providerId: "p1" },
      {
        fetchFn: async (_input, init) => {
          seenBody = String(init?.body ?? "");
          return new Response("ok", { status: 200 });
        },
      },
    );
    assert.equal(result.ok, true);
    assert.match(seenBody, /token-usage-change/);
    assert.doesNotMatch(seenBody, /apiKey/i);
  });
});

describe("update asset selection", () => {
  const assets = [
    { name: "modelmirage-v0.1.8.zip", browserDownloadUrl: "https://example.invalid/modelmirage-v0.1.8.zip" },
    { name: "ModelMirage-x64-portable.exe", browserDownloadUrl: "https://example.invalid/ModelMirage-x64-portable.exe" },
    { name: "ModelMirage-x86-portable.exe", browserDownloadUrl: "https://example.invalid/ModelMirage-x86-portable.exe" },
    { name: "ModelMirage_0.1.8_x64-setup.exe", browserDownloadUrl: "https://example.invalid/ModelMirage_0.1.8_x64-setup.exe" },
    { name: "ModelMirage_0.1.8_x86-setup.exe", browserDownloadUrl: "https://example.invalid/ModelMirage_0.1.8_x86-setup.exe" },
  ];

  it("prefers the matching-architecture setup installer over zip and portable", () => {
    assert.equal(
      selectReleaseAsset(assets, "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")?.name,
      "ModelMirage_0.1.8_x64-setup.exe",
    );
    assert.equal(
      selectReleaseAsset(assets, "Mozilla/5.0 (Windows NT 10.0; Win32; x86)")?.name,
      "ModelMirage_0.1.8_x86-setup.exe",
    );
  });
});

describe("adversarial variants and SDK", () => {
  it("generates deterministic surface variants with preserved criteria", () => {
    const probe = QUICK_PROBES.find((item) => item.id === "instruction-01")!;
    const a = generateEquivalentVariants(probe, { seed: 7, count: 3 });
    const b = generateEquivalentVariants(probe, { seed: 7, count: 3 });
    assert.deepEqual(a.map((item) => item.id), b.map((item) => item.id));
    assert.deepEqual(a.map((item) => item.prompt), b.map((item) => item.prompt));
    assert.equal(new Set(a.map((item) => item.id)).size, 3);
    for (const variant of a) assert.equal(variant.expectedExact, probe.expectedExact);
  });

  it("flags inconsistent outcomes across equivalent prompts", () => {
    const analysis = analyzeAdversarialConsistency([
      execution({ probeId: "math-01", category: "math", content: "52 liters", expectedContains: ["52"] }),
      execution({ probeId: "math-01-adv-1", category: "math", content: "9 liters", expectedContains: ["52"] }),
      execution({ probeId: "math-01-adv-2", category: "math", content: "52 liters", expectedContains: ["52"] }),
    ]);
    assert.ok(analysis.findings.some((finding) => finding.kind === "inconsistent-equivalent-outcomes"));
  });

  it("runs the SDK facade through the real runner contract", async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: "sdk-1",
          model: "gpt-example",
          choices: [
            {
              message: { content: "I am an OpenAI GPT model with a detailed answer." },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const assessment = await inspectProvider(provider, {
      suite: [QUICK_PROBES[0]!],
      fetchFn,
    });
    assert.equal(assessment.providerId, "p1");
    assert.ok(assessment.dna);
    assert.equal(assessment.calibratedProbability, null);
  });

  it("parses stress mode and the CI fail-on-mismatch flag", () => {
    const options = parseArgs(["inspect", "--base-url=https://api.example.com/v1", "--model=gpt-5", "--stress", "--fail-on-mismatch"]);
    assert.equal(options.mode, "stress");
    assert.equal(options.failOnMismatch, true);
    const suite = getProbeSuite("stress");
    assert.equal(suite.length, 12);
    assert.equal(new Set(suite.map((probe) => probe.id)).size, 12);
  });
});
