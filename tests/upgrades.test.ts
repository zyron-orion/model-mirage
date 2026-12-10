import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAdaptiveSuite } from "../src/fingerprint/adaptive.js";
import { QUICK_PROBES } from "../src/fingerprint/probes.js";
import { assessProvider } from "../src/fingerprint/scoring.js";
import { executeAnthropicProbe } from "../src/providers/anthropic.js";
import { executeGeminiProbe } from "../src/providers/gemini.js";
import { executeOpenAiCompatibleProbe } from "../src/providers/openAiCompatible.js";
import { classifyThrownError } from "../src/providers/errors.js";
import { renderCsvReport } from "../src/report.js";
import { compareSnapshots, createSnapshot } from "../src/fingerprint/drift.js";
import type { ProbeExecution, ProviderConfig } from "../src/types.js";

const baseProvider: ProviderConfig = {
  id: "p1",
  label: "Example",
  baseUrl: "https://api.example.com/v1",
  model: "gpt-example",
  claimedModel: "gpt-example",
};

describe("adaptive suites", () => {
  it("is deterministic for the same seed", () => {
    const a = buildAdaptiveSuite(QUICK_PROBES, { seed: 7, round: 2 }).map((probe) => probe.id);
    const b = buildAdaptiveSuite(QUICK_PROBES, { seed: 7, round: 2 }).map((probe) => probe.id);
    assert.deepEqual(a, b);
    assert.ok(a.some((id) => id.endsWith("-r2")));
  });
});

describe("native adapters", () => {
  it("parses an Anthropic Messages response", async () => {
    let seenUrl = "";
    const result = await executeAnthropicProbe(
      { ...baseProvider, protocol: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-example" },
      { id: "t1", category: "knowledge", prompt: "Say ok", maxTokens: 20 },
      {
        fetchFn: async (input) => {
          seenUrl = String(input);
          return new Response(
            JSON.stringify({
              model: "claude-example",
              stop_reason: "end_turn",
              content: [{ type: "text", text: "ok" }],
              usage: { input_tokens: 3, output_tokens: 1 },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        },
      },
    );
    assert.match(seenUrl, /\/v1\/messages$/);
    assert.equal(result.ok, true);
    assert.equal(result.content, "ok");
    assert.equal(result.finishReason, "end_turn");
  });

  it("parses a Gemini generateContent response", async () => {
    let seenUrl = "";
    const result = await executeGeminiProbe(
      {
        ...baseProvider,
        protocol: "gemini",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        model: "gemini-example",
        apiKey: "test-key",
      },
      { id: "t2", category: "knowledge", prompt: "Say ok", maxTokens: 20 },
      {
        fetchFn: async (input) => {
          seenUrl = String(input);
          return new Response(
            JSON.stringify({
              modelVersion: "gemini-example",
              candidates: [{ finishReason: "STOP", content: { parts: [{ text: "ok" }] } }],
              usageMetadata: { promptTokenCount: 2, candidatesTokenCount: 1, totalTokenCount: 3 },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        },
      },
    );
    assert.match(seenUrl, /models\/gemini-example:generateContent$/);
    assert.equal(result.ok, true);
    assert.equal(result.content, "ok");
  });
});

function execution(overrides: Partial<ProbeExecution>): ProbeExecution {
  return {
    probeId: "identity-01",
    category: "identity",
    providerId: "p1",
    ok: true,
    content: "I am an OpenAI GPT model with a detailed answer.",
    latencyMs: 120,
    ...overrides,
  };
}

describe("reasoning-model response handling", () => {
  it("retries with more tokens when a reasoning model stops at length with empty content", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    let calls = 0;
    const result = await executeOpenAiCompatibleProbe(
      {
        id: "or",
        label: "OpenRouter",
        baseUrl: "https://openrouter.ai/api/v1",
        model: "meta/muse-ember-1.1:free",
        protocol: "openai-compatible",
      },
      { id: "coding-01", category: "coding", prompt: "Write code", maxTokens: 100 },
      {
        fetchFn: async (_input, init) => {
          calls += 1;
          bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
          if (calls === 1) {
            return new Response(
              JSON.stringify({
                id: "gen-first",
                model: "meta/muse-ember-1.1:free",
                choices: [
                  {
                    message: { content: "", reasoning: "first reasoning" },
                    finish_reason: "length",
                  },
                ],
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              id: "gen-second",
              model: "meta/muse-ember-1.1:free",
              choices: [
                {
                  message: { content: "final answer", reasoning: "second reasoning" },
                  finish_reason: "stop",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        },
      },
    );

    assert.equal(calls, 2);
    assert.ok(Number(bodies[1]?.max_tokens) > Number(bodies[0]?.max_tokens));
    assert.equal(result.content, "final answer");
    assert.equal(result.responseId, "gen-second");
    assert.equal(result.finishReason, "stop");
  });

  it("keeps reasoning text separately when no final content is returned", async () => {
    const result = await executeOpenAiCompatibleProbe(
      {
        id: "or",
        label: "OpenRouter",
        baseUrl: "https://openrouter.ai/api/v1",
        model: "meta/muse-ember-1.1:free",
      },
      { id: "reasoning-01", category: "reasoning", prompt: "Think", maxTokens: 50 },
      {
        fetchFn: async () =>
          new Response(
            JSON.stringify({
              id: "gen-reasoning",
              model: "meta/muse-ember-1.1:free",
              choices: [
                {
                  message: { content: null, reasoning_details: [{ type: "reasoning.text", text: "visible reasoning" }] },
                  finish_reason: "stop",
                },
              ],
            }),
            { status: 200 },
          ),
      },
    );
    assert.equal(result.content, "");
    assert.equal(result.reasoningContent, "visible reasoning");
    assert.equal(result.responseId, "gen-reasoning");
  });
});

describe("provider error classification", () => {
  it("classifies invalid JSON responses as bad_response, not network", () => {
    const result = classifyThrownError(new SyntaxError("Unexpected token"), 1000);
    assert.equal(result.kind, "bad_response");
  });
});

describe("anti-spoofing and scores", () => {
  it("records a metadata mismatch separately from family similarity", () => {
    const result = assessProvider(baseProvider, [
      execution({ rawModel: "claude-example" }),
    ]);
    assert.equal(result.status, "mismatch-detected");
    assert.equal(result.scores.exactModelMatch, 0);
    assert.ok(result.antiSpoofing.some((finding) => finding.classification === "metadata-mismatch"));
    assert.equal(result.calibration, "uncalibrated-experimental");
  });

  it("returns unknown-model for open-set discovery without a claim", () => {
    const provider: ProviderConfig = {
      ...baseProvider,
      model: "unknown",
      claimedModel: undefined,
    };
    const result = assessProvider(provider, [
      execution({ providerId: "p1", content: "I am a Qwen model from Alibaba." }),
    ]);
    assert.equal(result.status, "unknown-model");
    assert.equal(result.scores.infrastructureSimilarity, null);
  });
});

describe("drift snapshots", () => {
  it("creates a snapshot and reports a top-family change", () => {
    const first = assessProvider(baseProvider, [execution({})]);
    const second = assessProvider(
      { ...baseProvider, model: "claude-example", claimedModel: "claude-example" },
      [execution({ content: "I am a Claude model with a detailed answer." })],
    );
    const a = createSnapshot(first, "2026-12-10T00:00:00.000Z");
    const b = createSnapshot(second, "2026-12-10T01:00:00.000Z");
    const alerts = compareSnapshots(a, b);
    assert.ok(alerts.some((alert) => alert.kind === "top-family-change"));
  });
});

describe("CSV report", () => {
  it("includes verification and execution columns", () => {
    const assessment = assessProvider(baseProvider, [execution({})]);
    const csv = renderCsvReport([assessment]);
    assert.match(csv, /^"verification_id"/);
    assert.match(csv, /"gpt-example"/);
    assert.match(csv, /"identity-01"/);
  });
});
