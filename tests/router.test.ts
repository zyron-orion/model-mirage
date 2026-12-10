import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildChatCompletionsUrl } from "../src/providers/openAiCompatible.js";
import { executeWithFallback } from "../src/providers/router.js";
import type { Probe, ProviderConfig } from "../src/types.js";

const probe: Probe = {
  id: "test-01",
  category: "knowledge",
  prompt: "Say ok",
  maxTokens: 20,
};

const primary: ProviderConfig = {
  id: "primary",
  label: "Primary",
  baseUrl: "https://primary.example/v1",
  model: "example-model",
};
const backup: ProviderConfig = {
  id: "backup",
  label: "Backup",
  baseUrl: "https://backup.example/v1",
  model: "example-model",
};

describe("buildChatCompletionsUrl", () => {
  it("normalizes common base URLs", () => {
    assert.equal(
      buildChatCompletionsUrl("https://api.example.com/v1/"),
      "https://api.example.com/v1/chat/completions",
    );
    assert.equal(
      buildChatCompletionsUrl("https://api.example.com"),
      "https://api.example.com/v1/chat/completions",
    );
    assert.equal(
      buildChatCompletionsUrl("https://api.example.com/v1/chat/completions"),
      "https://api.example.com/v1/chat/completions",
    );
  });
});

describe("executeWithFallback", () => {
  it("falls back after a quota error", async () => {
    const result = await executeWithFallback([primary, backup], probe, async (provider) => ({
      probeId: probe.id,
      category: probe.category,
      providerId: provider.id,
      ok: provider.id === "backup",
      content: provider.id === "backup" ? "ok" : "",
      latencyMs: 1,
      error:
        provider.id === "primary"
          ? { kind: "quota", status: 429, message: "insufficient_quota" }
          : undefined,
    }));

    assert.equal(result.providerUsed?.id, "backup");
    assert.equal(result.attempts.length, 2);
    assert.equal(result.execution?.ok, true);
  });

  it("does not hide a bad request behind fallback", async () => {
    const result = await executeWithFallback([primary, backup], probe, async (provider) => ({
      probeId: probe.id,
      category: probe.category,
      providerId: provider.id,
      ok: false,
      content: "",
      latencyMs: 1,
      error: { kind: "bad_request", status: 400, message: "invalid request" },
    }));

    assert.equal(result.providerUsed, undefined);
    assert.equal(result.attempts.length, 1);
  });
});
