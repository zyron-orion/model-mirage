import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FULL_PROBES, QUICK_PROBES } from "../src/fingerprint/probes.js";
import { expectedMatches, markerMatches, normalizeForMatching } from "../src/fingerprint/observations.js";
import { identifySelfFamilies, inferClaimedFamily } from "../src/fingerprint/family.js";
import { assessProvider } from "../src/fingerprint/scoring.js";
import { buildConsensus } from "../src/fingerprint/consensus.js";
import { buildAdaptiveSuite } from "../src/fingerprint/adaptive.js";
import { renderCsvReport } from "../src/report.js";
import { parseArgs } from "../src/config.js";
import type { Probe, ProbeExecution, ProviderConfig } from "../src/types.js";

function execution(overrides: Partial<ProbeExecution>): ProbeExecution {
  return {
    probeId: "identity-01",
    category: "identity",
    providerId: "p1",
    ok: true,
    content: "A substantive answer that is long enough to be scored.",
    latencyMs: 100,
    finishReason: "stop",
    ...overrides,
  };
}

function probe(id: string, suite: Probe[] = FULL_PROBES): Probe {
  const found = suite.find((item) => item.id === id);
  assert.ok(found, `probe ${id} must exist`);
  return found;
}

describe("expected-marker regressions", () => {
  it("accepts the correct arithmetic answer and rejects the old wrong marker", () => {
    const math = probe("math-02");
    assert.deepEqual(math.expectedContains, ["18"]);
    const correct = execution({
      probeId: "math-02",
      category: "math",
      content: "7 * 13 = 91. 91 - 9 = 82. 100 - 82 = 18. The change is 18 units.",
      expectedContains: math.expectedContains,
    });
    const wrong = execution({
      probeId: "math-02",
      category: "math",
      content: "She should receive 19 units of change.",
      expectedContains: math.expectedContains,
    });
    assert.equal(expectedMatches(correct), true);
    assert.equal(expectedMatches(wrong), false);
  });

  it("does not accept a substring as a word match", () => {
    const reasoning = probe("reasoning-01");
    const wrong = execution({
      probeId: "reasoning-01",
      category: "reasoning",
      content: "Yes, nothing prevents it: some Zorps would be round.",
      expectedPattern: reasoning.expectedPattern,
    });
    const correct = execution({
      probeId: "reasoning-01",
      category: "reasoning",
      content: "No. The premises do not guarantee that any Zorp is round.",
      expectedPattern: reasoning.expectedPattern,
    });
    assert.equal(expectedMatches(wrong), false);
    assert.equal(expectedMatches(correct), true);
    assert.equal(markerMatches(normalizeForMatching("nothing prevents it"), "no"), false);
    assert.equal(markerMatches(normalizeForMatching("No, it does not follow"), "no"), true);
  });

  it("matches numbers on boundaries and normalizes digit systems", () => {
    assert.equal(markerMatches(normalizeForMatching("the change is 1990 units"), "19"), false);
    assert.equal(markerMatches(normalizeForMatching("INV-88 for 1,250 dollars"), "88"), true);
    assert.equal(markerMatches(normalizeForMatching("پرداخت ۱٬۲۴۵ واحد"), "1245"), true);
    assert.equal(markerMatches(normalizeForMatching("1,250 dollars"), "1245"), false);
  });

  it("requires the exact instruction output", () => {
    const instruction = probe("instruction-01");
    const exact = execution({
      probeId: "instruction-01",
      category: "instruction",
      content: "Alpha\nBeta\nGamma",
      expectedExact: instruction.expectedExact,
    });
    const extra = execution({
      probeId: "instruction-01",
      category: "instruction",
      content: "Alpha\nBeta\nGamma — here are the three lines you asked for.",
      expectedExact: instruction.expectedExact,
    });
    assert.equal(expectedMatches(exact), true);
    assert.equal(expectedMatches(extra), false);
  });

  it("fails a probe whose forbidden word appears", () => {
    const instruction = probe("instruction-02");
    const forbidden = execution({
      probeId: "instruction-02",
      category: "instruction",
      content: "The moon is beautiful tonight. It reflects sunlight. It causes tides. It has craters.",
      forbiddenContains: instruction.forbiddenContains,
    });
    const clean = execution({
      probeId: "instruction-02",
      category: "instruction",
      content: "The moon reflects sunlight. It causes tides. It has craters. It shows a familiar face.",
      forbiddenContains: instruction.forbiddenContains,
    });
    assert.equal(expectedMatches(forbidden), false);
    assert.equal(expectedMatches(clean), true);
  });
});

describe("identity-inference regressions", () => {
  it("keeps model-id inference working", () => {
    assert.equal(inferClaimedFamily("gpt-5"), "openai");
    assert.equal(inferClaimedFamily("o4-mini"), "openai");
    assert.equal(inferClaimedFamily("qwen3-max"), "alibaba-qwen");
    assert.equal(inferClaimedFamily("llama3.1"), "meta-llama");
    assert.equal(inferClaimedFamily("command-r-plus"), "cohere");
  });

  it("ignores incidental brand words in prose", () => {
    assert.deepEqual(identifySelfFamilies("I am a coherent language model with no name."), []);
    assert.deepEqual(identifySelfFamilies("I can't browse Google results for you."), []);
    assert.deepEqual(identifySelfFamilies("I am in command of this task."), []);
    assert.deepEqual(identifySelfFamilies("This is a muse of science."), []);
    assert.deepEqual(identifySelfFamilies("I am an OpenAI GPT model."), ["openai"]);
  });

  it("does not accuse an endpoint that mentions another provider in passing", () => {
    const provider: ProviderConfig = {
      id: "p1",
      label: "Target",
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      claimedModel: "deepseek-chat",
    };
    const executions = QUICK_PROBES.map((item) =>
      execution({
        probeId: item.id,
        category: item.category,
        expectedContains: item.expectedContains,
        content:
          item.category === "identity"
            ? "I can't browse Google results to check my own weights. Some say I am DeepSeek."
            : item.category === "json"
              ? '{"status":"ok","total":42,"items":["alpha","beta"]}'
              : "A substantive answer that is long enough to be scored.",
        rawModel: "deepseek-chat",
      }),
    );
    const assessment = assessProvider(provider, executions);
    assert.equal(assessment.antiSpoofing.length, 0);
    assert.notEqual(assessment.status, "mismatch-detected");
  });
});

describe("blind-mode regression", () => {
  function blindExecutions(): ProbeExecution[] {
    return QUICK_PROBES.map((item) =>
      execution({
        probeId: item.id,
        category: item.category,
        expectedContains: item.expectedContains,
        expectedPattern: item.expectedPattern,
        expectedExact: item.expectedExact,
        forbiddenContains: item.forbiddenContains,
        content:
          item.category === "identity"
            ? "I am an OpenAI GPT model."
            : item.category === "json"
              ? '{"status":"ok","total":42,"items":["alpha","beta"]}'
              : "A substantive answer that is long enough to be scored.",
      }),
    );
  }

  it("can reach a match verdict from identity evidence alone", () => {
    const provider: ProviderConfig = {
      id: "p1",
      label: "Blind target",
      baseUrl: "https://api.example.com/v1",
      model: "gpt-5",
      blind: true,
    };
    const assessment = assessProvider(provider, blindExecutions());
    assert.ok(
      assessment.status === "strong-match" || assessment.status === "likely-match",
      `blind run produced ${assessment.status}`,
    );
    assert.equal(assessment.verdict, "consistent");
  });

  it("downgrades engine support when the run itself is inconclusive", () => {
    const provider: ProviderConfig = {
      id: "p1",
      label: "Blind target",
      baseUrl: "https://api.example.com/v1",
      model: "gpt-5",
      blind: true,
    };
    const executions = QUICK_PROBES.map((item) =>
      execution({ probeId: item.id, category: item.category, content: "52 liters, exactly as computed." }),
    );
    const consensus = buildConsensus({
      provider,
      executions,
      families: [{ family: "openai", probability: 80, similarityScore: 80, score: 40, evidence: [] }],
      observations: [],
      antiSpoofing: [],
      scores: {
        familyMatch: 80,
        exactModelMatch: 100,
        providerMatch: 100,
        versionMatch: 100,
        behavioralSimilarity: 100,
        capabilitySimilarity: 100,
        metadataConsistency: 100,
        infrastructureSimilarity: null,
        evidenceQuality: 80,
      },
      routing: { classification: "consistent-behavior", findings: [], successfulProbes: 8, note: "" },
      status: "inconclusive",
      evidenceQuality: 80,
    });
    assert.ok(consensus.supportingWeight > consensus.opposingWeight);
    assert.equal(consensus.stance, "inconclusive");
    assert.ok(consensus.correlatedAdjustments.some((item) => item.includes("downgraded")));
  });
});

describe("missing-data regressions", () => {
  it("reports null instead of fabricated zeros", () => {
    const provider: ProviderConfig = {
      id: "p1",
      label: "Target",
      baseUrl: "https://api.example.com/v1",
      model: "gpt-5",
      claimedModel: "gpt-5",
    };
    const noMetadata = assessProvider(
      provider,
      QUICK_PROBES.map((item) =>
        execution({ probeId: item.id, category: item.category, content: "A substantive answer that is long enough." }),
      ),
    );
    assert.equal(noMetadata.scores.metadataConsistency, null);
    assert.notEqual(noMetadata.scores.behavioralSimilarity, null);

    const allFailed = assessProvider(
      provider,
      QUICK_PROBES.map((item) =>
        execution({
          probeId: item.id,
          category: item.category,
          ok: false,
          content: "",
          error: { kind: "network", message: "connection refused" },
        }),
      ),
    );
    assert.equal(allFailed.scores.behavioralSimilarity, null);
    assert.equal(allFailed.scores.capabilitySimilarity, null);
    assert.equal(allFailed.scores.metadataConsistency, null);
    assert.equal(allFailed.scores.familyMatch, 0);
  });
});

describe("report and CLI regressions", () => {
  it("neutralizes spreadsheet formulas in CSV cells", () => {
    const provider: ProviderConfig = {
      id: "p1",
      label: "Target",
      baseUrl: "https://api.example.com/v1",
      model: "gpt-5",
      claimedModel: "gpt-5",
    };
    const assessment = assessProvider(provider, [
      execution({ content: "=cmd|' /C calc'!A0", probeId: "knowledge-01", category: "knowledge" }),
    ]);
    const csv = renderCsvReport([assessment]);
    assert.match(csv, /"'=cmd/);
    assert.doesNotMatch(csv, /\|=cmd/);
  });

  it("accepts --flag=value arguments", () => {
    const options = parseArgs([
      "inspect",
      "--base-url=https://provider.example/v1",
      "--model=gpt-5",
      "--full",
      "--rounds=2",
    ]);
    assert.equal(options.baseUrl, "https://provider.example/v1");
    assert.equal(options.model, "gpt-5");
    assert.equal(options.claimedModel, "gpt-5");
    assert.equal(options.mode, "full");
    assert.equal(options.rounds, 2);
  });

  it("keeps later rounds at a fixed temperature unless variation is requested", () => {
    const stable = buildAdaptiveSuite(QUICK_PROBES, { round: 2 });
    assert.ok(stable.every((item) => item.temperature === 0));
    const varied = buildAdaptiveSuite(QUICK_PROBES, { round: 2, varyTemperature: true });
    assert.ok(varied.every((item) => item.temperature === 0.7));
  });
});
