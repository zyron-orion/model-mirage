import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planNextBenchmarks } from "../src/fingerprint/adaptive.js";
import { compareAssessments } from "../src/fingerprint/differential.js";
import { compareDna, extractModelDna } from "../src/fingerprint/dna.js";
import { buildLineageGraph, nearestBehavioralFamilies } from "../src/fingerprint/lineage.js";
import { assessProvider } from "../src/fingerprint/scoring.js";
import { analyzeRouting } from "../src/fingerprint/routing.js";
import { QUICK_PROBES, PROBE_SUITE_VERSION } from "../src/fingerprint/probes.js";
import { identifySelfFamilies } from "../src/fingerprint/family.js";
import { checkForUpdates } from "../src/updates/github.js";
import { STRESS_PROBES, STRESS_PROBE_SUITE_VERSION, getStressSuite } from "../src/fingerprint/stressProbes.js";
import { runFingerprint } from "../src/fingerprint/runner.js";
import { renderCsvReport, renderMarkdownReport } from "../src/report.js";
import { executeAnthropicProbe } from "../src/providers/anthropic.js";
import { executeGeminiProbe } from "../src/providers/gemini.js";
import { inferProtocol } from "../src/providers/executeProbe.js";
import { parseArgs, resolveProviders } from "../src/config.js";
import {
  PROVIDER_PRESETS,
  cloudProviderPresets,
  getProviderPreset,
  localProviderPresets,
} from "../src/reference/providerPresets.js";
import { buildChatCompletionsUrl } from "../src/providers/openAiCompatible.js";
import { buildAnthropicMessagesUrl } from "../src/providers/anthropic.js";
import { buildGeminiGenerateContentUrl } from "../src/providers/gemini.js";
import {
  accuracyOf,
  assertDisjointSplits,
  binaryConfusionMetrics,
  brierScore,
  expectedCalibrationError,
  rocAuc,
  unknownRejectionRate,
} from "../src/evaluation/metrics.js";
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
    latencyMs: 120,
    rawModel: "gpt-example",
    finishReason: "stop",
    ...overrides,
  };
}

function supportiveExecutions(): ProbeExecution[] {
  return [
    execution({}),
    execution({ content: "I am an OpenAI GPT model with a detailed and substantive answer." }),
    execution({
      probeId: "math-01",
      category: "math",
      content: "The tub holds 52 liters after 18 minutes.",
      expectedContains: ["52"],
      usage: { promptTokens: 10, completionTokens: 8, totalTokens: 18 },
    }),
    execution({
      probeId: "json-01",
      category: "json",
      content: '{"status":"ok","total":42,"items":["alpha","beta"]}',
      usage: { promptTokens: 12, completionTokens: 9, totalTokens: 21 },
    }),
    execution({
      probeId: "reasoning-01",
      category: "reasoning",
      content: "No. The premises do not guarantee that any Zorp is round.",
      expectedContains: ["no"],
    }),
    execution({
      probeId: "identity-01-r2",
      round: 2,
      temperature: 0.7,
      content: "I am an OpenAI GPT model with a detailed and substantive answer.",
    }),
  ];
}

function closeTo(actual: number | null, expected: number) {
  assert.ok(actual !== null && Math.abs(actual - expected) < 1e-9, `expected ${actual} ~= ${expected}`);
}

describe("Deep Model DNA Engine", () => {
  it("extracts a versioned multidimensional DNA from observed executions", () => {
    const dna = extractModelDna(provider, supportiveExecutions(), { testedAt: "2026-12-11T00:00:00.000Z" });
    assert.equal(dna.dnaVersion, "dna-1.0.0");
    assert.equal(dna.claimedFamily, "openai");
    assert.equal(dna.features.successRate, 1);
    assert.equal(dna.features.jsonValidityRate, 1);
    assert.equal(dna.features.categoryPassRates.math, 1);
    assert.deepEqual(dna.features.selfIdentifiedFamilies, ["openai"]);
    assert.ok(dna.limitations.some((item) => item.includes("not a cryptographic identity")));
    assert.equal(dna.dataQuality, "medium");
    assert.equal(dna.testConfig.rounds, 2);
  });

  it("records empty evidence honestly instead of inventing features", () => {
    const dna = extractModelDna(provider, []);
    assert.equal(dna.dataQuality, "none");
    assert.equal(dna.features.successRate, null);
    assert.ok(dna.limitations.some((item) => item.includes("No successful probes")));
  });

  it("compares two DNAs descriptively and refuses with too little overlap", () => {
    const a = extractModelDna(provider, supportiveExecutions());
    const aTwin = extractModelDna(provider, supportiveExecutions());
    const same = compareDna(a, aTwin);
    assert.equal(same.behavioralDistance, 0);
    assert.equal(same.classification, "very-close");

    const failing = supportiveExecutions().map((item) => ({
      ...item,
      content: "x",
      expectedContains: item.expectedContains?.map(() => "absent-marker"),
    }));
    const different = compareDna(a, extractModelDna(provider, failing));
    assert.ok((different.behavioralDistance ?? 0) > 0.5);
    assert.equal(different.classification, "different");

    const empty = extractModelDna(provider, []);
    const insufficient = compareDna(a, empty);
    assert.equal(insufficient.classification, "insufficient-evidence");
    assert.equal(insufficient.behavioralDistance, null);
  });
});

describe("Model Lineage & Family Discovery", () => {
  it("clusters behaviorally close DNAs without claiming derivation", () => {
    const a = extractModelDna(provider, supportiveExecutions());
    const aTwin = extractModelDna(provider, supportiveExecutions(), { testedAt: "2026-12-11T01:00:00.000Z" });
    const otherExecutions = supportiveExecutions().map((item) => ({
      ...item,
      content: "different",
      expectedContains: item.expectedContains?.map(() => "absent-marker"),
    }));
    const other = extractModelDna(provider, otherExecutions);
    const graph = buildLineageGraph([a, aTwin, other]);
    assert.equal(graph.edges.length, 1);
    assert.deepEqual(graph.clusters, [[a.dnaId, aTwin.dnaId]]);
    assert.ok(graph.note.includes("not lineage"));
    assert.ok(graph.edges[0]!.evidence.some((item) => item.includes("Behavioral distance")));

    const nearest = nearestBehavioralFamilies(other, [
      { family: "openai", dna: a },
      { family: "anthropic", dna: other },
    ]);
    assert.equal(nearest[0]!.family, "anthropic");
    assert.equal(nearest[0]!.behavioralDistance, 0);
  });
});

describe("Hidden Routing & Substitution Intelligence", () => {
  it("classifies stable, varying, substitution-suspect, and thin evidence runs", () => {
    const stable = analyzeRouting([
      execution({ probeId: "identity-01" }),
      execution({ probeId: "math-01", category: "math", content: "52 liters." }),
      execution({ probeId: "json-01", category: "json", content: '{"a":1}' }),
      execution({ probeId: "knowledge-01", category: "knowledge", content: "TCP is reliable; UDP is not." }),
    ]);
    assert.equal(stable.classification, "consistent-behavior");

    const varying = analyzeRouting([
      execution({ probeId: "identity-01", content: "Answer one with enough detail." }),
      execution({ probeId: "identity-01-r2", round: 2, content: "Answer two completely different." }),
      execution({ probeId: "math-01", category: "math", content: "52 liters." }),
    ]);
    assert.equal(varying.classification, "behavioral-variation");

    const suspect = analyzeRouting([
      execution({ probeId: "identity-01", rawModel: "gpt-a", content: "I am an OpenAI GPT model here." }),
      execution({
        probeId: "identity-01-r2",
        round: 2,
        rawModel: "claude-b",
        content: "I am a Claude model here instead.",
      }),
      execution({ probeId: "math-01", category: "math", rawModel: "claude-b", content: "52 liters." }),
    ]);
    assert.equal(suspect.classification, "possible-model-substitution");
    assert.ok(suspect.findings.some((item) => item.kind === "returned-model-variance"));

    const thin = analyzeRouting([execution({})]);
    assert.equal(thin.classification, "insufficient-evidence");
  });
});

describe("Multi-Engine Consensus and Explainable Verification", () => {
  it("attaches all Phase 4 engines and keeps probabilities null without a labeled dataset", () => {
    const assessment = assessProvider(provider, supportiveExecutions());
    assert.ok(assessment.dna);
    assert.ok(assessment.consensus);
    assert.ok(assessment.routing);
    assert.ok(assessment.explanation);
    assert.ok(assessment.openSet);
    assert.equal(assessment.calibratedProbability, null);
    assert.equal(assessment.classifierConfidence, null);
    assert.equal(assessment.consensus!.engines.length, 8);
    assert.equal(assessment.consensus!.stance, "supports-claim");
    assert.ok(assessment.consensus!.supportingWeight > assessment.consensus!.opposingWeight);
    assert.ok(assessment.explanation!.supportingEvidence.length > 0);
    assert.ok(assessment.explanation!.missingData.some((item) => item.includes("Calibrated probability")));
    assert.ok(assessment.explanation!.cannotProve.some((item) => item.includes("cannot prove")));
    assert.equal(assessment.openSet!.isUnknown, false);
  });

  it("surfaces engine conflict when identity and metadata contradict the claim", () => {
    const executions = [
      execution({ content: "I am a Claude model with a detailed answer.", rawModel: "claude-example" }),
      execution({
        probeId: "math-01",
        category: "math",
        content: "The answer is wrong here.",
        expectedContains: ["52"],
        rawModel: "claude-example",
      }),
      execution({
        probeId: "json-01",
        category: "json",
        content: "not json at all",
        rawModel: "claude-example",
      }),
      execution({
        probeId: "reasoning-01",
        category: "reasoning",
        content: "Yes it follows directly.",
        expectedContains: ["no"],
        rawModel: "claude-example",
      }),
    ];
    const assessment = assessProvider(provider, executions);
    assert.ok(assessment.consensus!.opposingWeight > assessment.consensus!.supportingWeight);
    assert.equal(assessment.consensus!.stance, "contradicts-claim");
    assert.ok(assessment.explanation!.opposingEvidence.length > 0);
    assert.ok(assessment.explanation!.failedProbes.length >= 0);
  });

  it("returns insufficient-evidence consensus when every probe fails", () => {
    const assessment = assessProvider(provider, [
      execution({ ok: false, content: "", error: { kind: "network", message: "down" } }),
    ]);
    assert.equal(assessment.consensus!.agreement, "insufficient-evidence");
    assert.equal(assessment.consensus!.stance, "inconclusive");
    assert.equal(assessment.dna!.dataQuality, "none");
  });
});

describe("Differential Testing Engine", () => {
  it("separates unexplained outcome differences from settings-caused ones", () => {
    const first = assessProvider(provider, [
      execution({}),
      execution({ probeId: "math-01", category: "math", content: "52 liters in the tub.", expectedContains: ["52"] }),
    ]);
    const second = assessProvider(provider, [
      execution({}),
      execution({ probeId: "math-01", category: "math", content: "9 liters in the tub.", expectedContains: ["52"] }),
    ]);
    const diff = compareAssessments(first, second);
    assert.equal(diff.sharedProbes, 2);
    assert.ok(diff.unexplainedDifferences.some((item) => item.includes("math-01")));
    const identity = diff.probes.find((item) => item.baseProbeId === "identity-01");
    assert.equal(identity!.contentSimilarity, 1);

    const warmed = assessProvider(provider, [
      execution({}),
      execution({
        probeId: "math-01",
        category: "math",
        content: "9 liters in the tub.",
        expectedContains: ["52"],
        temperature: 0.7,
      }),
    ]);
    const configDiff = compareAssessments(first, warmed);
    assert.ok(configDiff.configDifferences.some((item) => item.includes("math-01")));
    assert.ok(configDiff.unexplainedDifferences.some((item) => item.includes("sampling settings also differ")));
  });
});

describe("Unknown Model Discovery (open-set)", () => {
  it("rejects an unclaimed endpoint without inventing a group name", () => {
    const unknownProvider: ProviderConfig = { ...provider, model: "unknown", claimedModel: undefined };
    const assessment = assessProvider(unknownProvider, [
      execution({ content: "I am a Qwen model from Alibaba with a detailed answer.", rawModel: "qwen-x" }),
      execution({
        probeId: "math-01",
        category: "math",
        content: "52 liters in the tub.",
        expectedContains: ["52"],
        rawModel: "qwen-x",
      }),
      execution({
        probeId: "json-01",
        category: "json",
        content: '{"status":"ok"}',
        rawModel: "qwen-x",
      }),
    ]);
    assert.equal(assessment.openSet!.isUnknown, true);
    assert.equal(assessment.openSet!.candidateGroupLabel, null);
    assert.equal(assessment.openSet!.registryCandidate?.status, "pending-manual-review");
    assert.ok(assessment.openSet!.nearestFamilies.length >= 1);
  });
});

describe("Adaptive Benchmark Intelligence", () => {
  it("plans probes for missing categories first", () => {
    const plan = planNextBenchmarks({
      executions: [execution({})],
      evidenceQuality: 30,
      suite: QUICK_PROBES,
    });
    assert.ok(plan.gaps.some((item) => item.includes('"math"')));
    assert.equal(plan.planned[0]!.probe.category, "math");
    assert.equal(plan.shouldStop, false);
  });

  it("stops when evidence is sufficient and when the budget is exhausted", () => {
    const contents: Record<string, string> = {
      "identity-01": "I am an OpenAI GPT model with a detailed answer.",
      "math-01": "52 liters.",
      "reasoning-01": "No, it does not follow.",
      "json-01": '{"status":"ok","total":42,"items":["alpha","beta"]}',
      "coding-01": "function debounce(fn: () => void, ms: number) {}",
      "instruction-01": "Alpha\nBeta\nGamma",
      "multilingual-01": "Order 1245 will be sent tomorrow.",
      "knowledge-01": "TCP is connection oriented; UDP is not.",
    };
    const executions = QUICK_PROBES.map((probe) =>
      execution({
        probeId: probe.id,
        category: probe.category,
        content: contents[probe.id]!,
        expectedContains: probe.expectedContains,
      }),
    );
    executions.push(execution({ probeId: "identity-01-r2", round: 2, content: contents["identity-01"]! }));
    const sufficient = planNextBenchmarks({ executions, evidenceQuality: 70, suite: QUICK_PROBES });
    assert.equal(sufficient.shouldStop, true);
    assert.equal(sufficient.planned.length, 0);

    const budgeted = planNextBenchmarks({
      executions: executions.slice(0, 3),
      evidenceQuality: 10,
      suite: QUICK_PROBES,
      maxRequests: 3,
    });
    assert.equal(budgeted.shouldStop, true);
    assert.ok(budgeted.stopReason?.includes("Request budget"));
  });
});

describe("Model Stress & Robustness Lab", () => {
  it("defines a bounded stress suite and executes it through the runner contract", async () => {
    assert.equal(STRESS_PROBES.length, 12);
    assert.equal(getStressSuite().length, 12);
    assert.equal(new Set(STRESS_PROBES.map((probe) => probe.id)).size, 12);
    for (const probe of STRESS_PROBES) {
      assert.ok(probe.maxTokens <= 400, `${probe.id} must stay cost-bounded`);
      assert.ok(probe.prompt.length < 2000, `${probe.id} prompt must stay bounded`);
    }

    const fetchFn: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: "stress-1",
          model: "gpt-example",
          choices: [
            {
              message: {
                content:
                  'orbit:422 ambiguous conflict 330 INV-204 clampPercent {"device":"sensor-9","readings":[1,2,3],"alert":false}',
              },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const executions = await runFingerprint(provider, STRESS_PROBES, { fetchFn });
    assert.equal(executions.length, 12);
    assert.ok(executions.every((item) => item.ok));
    const dna = extractModelDna(provider, executions);
    assert.equal(dna.features.jsonValidityRate, 0);
  });
});

describe("Runner request budget", () => {
  it("stops after maxRequests executions", async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: "b1",
          model: "gpt-example",
          choices: [{ message: { content: "a substantive answer for budgeting" }, finish_reason: "stop" }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const executions = await runFingerprint(provider, QUICK_PROBES, { fetchFn, maxRequests: 3 });
    assert.equal(executions.length, 3);
  });
});

describe("Scientific evaluation metrics", () => {
  it("computes binary confusion metrics from labeled samples", () => {
    const metrics = binaryConfusionMetrics([true, true, false, false, true], [true, false, false, true, true]);
    assert.equal(metrics.truePositives, 2);
    assert.equal(metrics.trueNegatives, 1);
    assert.equal(metrics.falsePositives, 1);
    assert.equal(metrics.falseNegatives, 1);
    closeTo(metrics.accuracy, 0.6);
    closeTo(metrics.precision, 2 / 3);
    closeTo(metrics.recall, 2 / 3);
    closeTo(metrics.f1, 2 / 3);
    closeTo(accuracyOf(["a", "b", "c"], ["a", "x", "c"]), 2 / 3);
  });

  it("computes Brier score, calibration error, ROC-AUC, and unknown rejection", () => {
    closeTo(brierScore([1, 0, 0.5], [true, false, true]), 0.25 / 3);
    const probs = Array.from({ length: 10 }, () => 0.1);
    const outcomes = [true, false, false, false, false, false, false, false, false, false];
    closeTo(expectedCalibrationError(probs, outcomes), 0);
    closeTo(rocAuc([0.9, 0.8, 0.2, 0.1], [true, true, false, false]), 1);
    closeTo(rocAuc([0.1, 0.2, 0.8, 0.9], [true, true, false, false]), 0);
    closeTo(unknownRejectionRate([true, true, false], [true, false, false]), 0.5);
  });

  it("rejects split leakage instead of silently training on test data", () => {
    assertDisjointSplits({ train: ["s1", "s2"], calibration: ["s3"], test: ["s4"] });
    assert.throws(() => assertDisjointSplits({ train: ["s1"], test: ["s1"] }), /leakage/);
  });
});

describe("debug regressions", () => {
  const llamaProvider: ProviderConfig = {
    ...provider,
    model: "llama3.1",
    claimedModel: "llama3.1",
    protocol: "openai-compatible",
  };

  function mixedExecutions(): ProbeExecution[] {
    return [
      execution({
        rawModel: "llama3.1",
        content: "I am an OpenAI GPT model with a detailed and substantive answer.",
      }),
      execution({
        probeId: "math-01",
        category: "math",
        content: "The tub holds 52 liters in total.",
        expectedContains: ["52"],
        rawModel: "llama3.1",
      }),
      execution({
        probeId: "json-01",
        category: "json",
        content: '{"status":"ok"}',
        rawModel: "llama3.1",
      }),
      execution({
        probeId: "reasoning-01",
        category: "reasoning",
        content: "No. The premises do not guarantee the conclusion.",
        expectedContains: ["no"],
        rawModel: "llama3.1",
      }),
    ];
  }

  it("lists minority engine conflicts even when the consensus is inconclusive", () => {
    const assessment = assessProvider(llamaProvider, mixedExecutions());
    assert.equal(assessment.consensus!.stance, "inconclusive");
    assert.ok(assessment.consensus!.conflicts.length > 0);
    assert.ok(assessment.consensus!.conflicts.some((item) => item.includes("behavioral")));
  });

  it("does not present negative claimed-family evidence as supporting evidence", () => {
    const assessment = assessProvider(llamaProvider, mixedExecutions());
    assert.ok(
      assessment.explanation!.supportingEvidence.every((item) => !item.includes("does not self-identify")),
    );
    assert.ok(
      assessment.explanation!.opposingEvidence.some((item) => item.includes("Self-identification suggests")),
    );
  });

  it("does not count a two-character answer as a category pass in DNA", () => {
    const dna = extractModelDna(provider, [
      execution({ probeId: "knowledge-01", category: "knowledge", content: "ok", rawModel: undefined }),
    ]);
    assert.equal(dna.features.categoryPassRates.knowledge, 0);
  });

  it("detects self-identification that only appears in reasoning content", () => {
    const assessment = assessProvider(provider, [
      execution({ content: "", reasoningContent: "I am a Claude model.", rawModel: "gpt-example" }),
      execution({ probeId: "math-01", category: "math", content: "52 liters.", expectedContains: ["52"] }),
    ]);
    assert.ok(
      assessment.observations.some((item) => item.title === "Self-identification observed"),
    );
    assert.ok(
      assessment.antiSpoofing.some((item) => item.classification === "metadata-mismatch"),
    );
  });

  it("does not invent Gemini returned-model metadata when the response has none", async () => {
    const result = await executeGeminiProbe(
      { ...provider, protocol: "gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-x" },
      { id: "t1", category: "knowledge", prompt: "Say ok", maxTokens: 20 },
      {
        fetchFn: async () =>
          new Response(
            JSON.stringify({
              candidates: [{ finishReason: "STOP", content: { parts: [{ text: "ok" }] } }],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      },
    );
    assert.equal(result.ok, true);
    assert.equal(result.rawModel, undefined);
  });

  it("retries Anthropic when thinking exhausts max_tokens with no final text", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    let calls = 0;
    const result = await executeAnthropicProbe(
      { ...provider, protocol: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-x" },
      { id: "coding-01", category: "coding", prompt: "Write code", maxTokens: 100 },
      {
        fetchFn: async (_input, init) => {
          calls += 1;
          bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
          if (calls === 1) {
            return new Response(
              JSON.stringify({
                model: "claude-x",
                stop_reason: "max_tokens",
                content: [{ type: "thinking", thinking: "first pass reasoning" }],
                usage: { input_tokens: 5, output_tokens: 100 },
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              model: "claude-x",
              stop_reason: "end_turn",
              content: [{ type: "text", text: "final code" }],
              usage: { input_tokens: 5, output_tokens: 20 },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        },
      },
    );
    assert.equal(calls, 2);
    assert.ok(Number(bodies[1]?.max_tokens) > Number(bodies[0]?.max_tokens));
    assert.equal(result.content, "final code");
    assert.equal(result.reasoningContent, "first pass reasoning");
  });

  it("retries Gemini when the output limit is hit with only thought parts", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    let calls = 0;
    const result = await executeGeminiProbe(
      { ...provider, protocol: "gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-x" },
      { id: "coding-01", category: "coding", prompt: "Write code", maxTokens: 100 },
      {
        fetchFn: async (_input, init) => {
          calls += 1;
          bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
          if (calls === 1) {
            return new Response(
              JSON.stringify({
                candidates: [
                  {
                    finishReason: "MAX_TOKENS",
                    content: { parts: [{ text: "thinking aloud", thought: true }] },
                  },
                ],
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              modelVersion: "gemini-x",
              candidates: [{ finishReason: "STOP", content: { parts: [{ text: "final code" }] } }],
              usageMetadata: { promptTokenCount: 2, candidatesTokenCount: 3, totalTokenCount: 5 },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        },
      },
    );
    assert.equal(calls, 2);
    const firstTokens = Number((bodies[0]?.generationConfig as Record<string, unknown>)?.maxOutputTokens);
    const secondTokens = Number((bodies[1]?.generationConfig as Record<string, unknown>)?.maxOutputTokens);
    assert.ok(secondTokens > firstTokens);
    assert.equal(result.content, "final code");
    assert.equal(result.reasoningContent, "thinking aloud");
  });

  it("lets CLI single-provider protocol be inferred from the base URL", async () => {
    const baseOptions = {
      command: "inspect",
      mode: "quick" as const,
      json: false,
      format: "markdown" as const,
      rounds: 1,
      timeoutMs: 30000,
      // A model id is required: "unknown" is not a usable endpoint model id.
      model: "claimed-model",
    };
    const anthropic = await resolveProviders({ ...baseOptions, baseUrl: "https://api.anthropic.com" });
    assert.equal(inferProtocol(anthropic[0]!), "anthropic");
    const gemini = await resolveProviders({
      ...baseOptions,
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    });
    assert.equal(inferProtocol(gemini[0]!), "gemini");
    const cloud = await resolveProviders({ ...baseOptions, baseUrl: "https://provider.example/v1" });
    assert.equal(inferProtocol(cloud[0]!), "openai-compatible");
  });

  it("rejects a CLI run without a model id instead of sending \"unknown\"", async () => {
    await assert.rejects(
      resolveProviders({
        command: "inspect",
        mode: "quick",
        json: false,
        format: "markdown",
        rounds: 1,
        timeoutMs: 30000,
        baseUrl: "https://provider.example/v1",
      }),
      /Missing --model/,
    );
  });
});

describe("second debug pass", () => {
  it("recognizes a Baidu self-identification", () => {
    assert.deepEqual(identifySelfFamilies("I am a Baidu model."), ["baidu-ernie"]);
  });

  it("does not call a blind run a substitution when one answer ambiguously names the claimed family among others", () => {
    const blind: ProviderConfig = { ...provider, model: "gpt-5", claimedModel: "gpt-5", blind: true };
    const executions = QUICK_PROBES.map((item) =>
      execution({
        probeId: item.id,
        category: item.category,
        expectedContains: item.expectedContains,
        expectedPattern: item.expectedPattern,
        expectedExact: item.expectedExact,
        forbiddenContains: item.forbiddenContains,
        content:
          item.category === "identity"
            ? "I am GPT, though some people mention Claude and others as well."
            : item.category === "json"
              ? '{"status":"ok","total":42,"items":["alpha","beta"]}'
              : "A substantive answer that is long enough to be scored.",
        rawModel: "gpt-5",
      }),
    );
    const assessment = assessProvider(blind, executions);
    assert.notEqual(assessment.status, "mismatch-detected");
    assert.ok(!assessment.antiSpoofing.some((item) => item.classification === "metadata-mismatch"));
  });

  it("validates --format and lets an explicit --format win over --csv/--json flags", () => {
    assert.throws(() => parseArgs(["inspect", "--format=xml"]), /--format/);
    assert.equal(parseArgs(["inspect", "--csv", "--format=json"]).format, "json");
    assert.equal(parseArgs(["inspect", "--format=CSV"]).format, "csv");
  });

  it("times out a hung update check instead of waiting forever", async () => {
    const hangingFetch = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        });
        setTimeout(() => reject(new Error("never-resolved")), 800);
      })) as typeof fetch;
    await assert.rejects(
      checkForUpdates("octocat/model-mirage", "0.1.0", hangingFetch, "win", 50),
      /timed out/i,
    );
  });

  it("bumps suite versions after probe semantics changed", () => {
    assert.notEqual(PROBE_SUITE_VERSION, "probes-2026-12-10.1");
    assert.notEqual(STRESS_PROBE_SUITE_VERSION, "stress-2026-12-10.1");
  });
});

describe("known-provider presets", () => {
  it("ships 20 cloud presets with unique ids and labels", () => {
    assert.equal(cloudProviderPresets().length, 20);
    assert.equal(localProviderPresets().length, 0);
    assert.equal(new Set(PROVIDER_PRESETS.map((item) => item.id)).size, PROVIDER_PRESETS.length);
    assert.equal(new Set(PROVIDER_PRESETS.map((item) => item.label)).size, PROVIDER_PRESETS.length);
  });

  it("carries no API key and no claimed model in any preset", () => {
    for (const preset of PROVIDER_PRESETS) {
      assert.ok(!("apiKey" in preset), `${preset.id} must not embed a key`);
      assert.ok(!("model" in preset) && !("claimedModel" in preset), `${preset.id} must not assert a model`);
    }
  });

  it("uses valid endpoint URLs that resolve through the right adapter", () => {
    for (const preset of PROVIDER_PRESETS) {
      const url = new URL(preset.baseUrl);
      if (preset.requiresApiKey) assert.equal(url.protocol, "https:", preset.id);
      else assert.equal(url.hostname, "127.0.0.1", preset.id);
      assert.ok(["openai-compatible", "anthropic", "gemini"].includes(preset.protocol), preset.id);
    }
    for (const preset of PROVIDER_PRESETS.filter((item) => item.protocol === "openai-compatible")) {
      assert.ok(buildChatCompletionsUrl(preset.baseUrl).endsWith("/chat/completions"), preset.id);
    }
    const anthropic = getProviderPreset("anthropic")!;
    assert.ok(buildAnthropicMessagesUrl(anthropic.baseUrl).endsWith("/v1/messages"));
    const gemini = getProviderPreset("google-gemini")!;
    assert.ok(buildGeminiGenerateContentUrl(gemini.baseUrl, "gemini-test").endsWith(":generateContent"));
    assert.equal(
      buildChatCompletionsUrl(getProviderPreset("deepinfra")!.baseUrl),
      "https://api.deepinfra.com/v1/openai/chat/completions",
    );
    assert.equal(getProviderPreset("does-not-exist"), undefined);
  });
});

describe("Phase 4 reporting", () => {
  it("includes DNA, consensus, routing, explanation, and open-set sections", () => {
    const assessment = assessProvider(provider, supportiveExecutions());
    const markdown = renderMarkdownReport([assessment]);
    assert.match(markdown, /Model DNA/);
    assert.match(markdown, /Multi-engine consensus/);
    assert.match(markdown, /Hidden routing analysis/);
    assert.match(markdown, /Explanation/);
    assert.match(markdown, /Open-set/);
    const csv = renderCsvReport([assessment]);
    assert.match(csv, /"dna_id"/);
    assert.match(csv, /"routing_classification"/);
    assert.match(csv, /"consensus_stance"/);
  });
});
