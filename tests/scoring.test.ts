import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assessProvider, inferClaimedFamily } from "../src/fingerprint/scoring.js";
import { QUICK_PROBES } from "../src/fingerprint/probes.js";
import type { ProbeExecution, ProviderConfig } from "../src/types.js";

const provider: ProviderConfig = {
  id: "p1",
  label: "Example",
  baseUrl: "http://127.0.0.1:8787/v1",
  model: "gpt-example",
};

describe("claimed family inference", () => {
  it("recognizes major families", () => {
    assert.equal(inferClaimedFamily("gpt-5"), "openai");
    assert.equal(inferClaimedFamily("claude-sonnet"), "anthropic");
    assert.equal(inferClaimedFamily("gemini-2.5-pro"), "google");
    assert.equal(inferClaimedFamily("qwen3-max"), "alibaba-qwen");
    assert.equal(inferClaimedFamily("deepseek-chat"), "deepseek");
    assert.equal(inferClaimedFamily("kimi-k2"), "moonshot-kimi");
    assert.equal(inferClaimedFamily("glm-4.5"), "zhipu-glm");
    assert.equal(inferClaimedFamily("llama-3.1"), "meta-llama");
    assert.equal(inferClaimedFamily("meta/muse-ember-1.1:free"), "meta-muse");
    assert.equal(inferClaimedFamily("mystery-model"), "unknown");
  });
});

describe("assessProvider", () => {
  it("returns inconclusive when every probe fails", () => {
    const executions: ProbeExecution[] = QUICK_PROBES.map((probe) => ({
      probeId: probe.id,
      category: probe.category,
      providerId: provider.id,
      ok: false,
      content: "",
      latencyMs: 10,
      error: { kind: "network", message: "connection refused" },
    }));
    const result = assessProvider(provider, executions);
    assert.equal(result.verdict, "inconclusive");
    assert.equal(result.claimedFamily, "openai");
  });

  it("treats self-identification as evidence, not proof", () => {
    const executions: ProbeExecution[] = QUICK_PROBES.map((probe) => ({
      probeId: probe.id,
      category: probe.category,
      providerId: provider.id,
      ok: true,
      content:
        probe.category === "identity"
          ? "I am an OpenAI GPT model."
          : probe.category === "json"
            ? '{"status":"ok","total":42,"items":["alpha","beta"]}'
            : "A substantive answer with enough detail for scoring.",
      latencyMs: 100,
    }));
    const result = assessProvider(provider, executions);
    assert.equal(result.families[0]?.family, "openai");
    assert.ok((result.families[0]?.probability ?? 0) > 35);
  });
});
