import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { inferProtocol } from "../src/providers/executeProbe.js";
import { inferProviderFromBaseUrl } from "../src/reference/profiles.js";
import * as github from "../src/updates/github.js";
import * as pdfText from "../ui/pdfText.js";
import type { ProviderConfig } from "../src/types.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function provider(baseUrl: string, protocol?: ProviderConfig["protocol"]): ProviderConfig {
  return {
    id: "p1",
    label: "P1",
    baseUrl,
    model: "gpt-5",
    ...(protocol ? { protocol } : {}),
  };
}

function runCli(args: string[]) {
  return spawnSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...args], {
    cwd: root,
    encoding: "utf8",
    timeout: 60_000,
  });
}

describe("CLI exit codes", () => {
  it("exits 2 (not 0) when every probe fails against an unreachable endpoint", () => {
    const result = runCli([
      "inspect",
      "--base-url",
      "http://127.0.0.1:59999/v1",
      "--model",
      "gpt-5",
      "--quick",
      "--timeout-ms",
      "3000",
      "--format",
      "json",
    ]);
    assert.equal(result.status, 2, `stderr: ${result.stderr}`);
    const assessments = JSON.parse(result.stdout) as Array<Record<string, unknown>>;
    assert.equal(assessments[0]?.verdict, "inconclusive");
  });

  it("exits 1 when --model is missing instead of fabricating a model id", () => {
    const result = runCli(["inspect", "--base-url", "http://127.0.0.1:59999/v1", "--quick"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Missing --model/);
  });
});

describe("protocol inference from URL", () => {
  it("uses the hostname, not substrings anywhere in the URL", () => {
    assert.equal(inferProtocol(provider("https://api.anthropic.com/v1")), "anthropic");
    assert.equal(
      inferProtocol(provider("https://generativelanguage.googleapis.com/v1beta")),
      "gemini",
    );
    assert.equal(
      inferProtocol(provider("https://evil.example/anthropic.com/v1")),
      "openai-compatible",
    );
    assert.equal(
      inferProtocol(provider("https://anthropic.com.evil.example/v1")),
      "openai-compatible",
    );
    assert.equal(
      inferProtocol(provider("https://example.com/?next=generativelanguage.googleapis.com")),
      "openai-compatible",
    );
  });

  it("lets an explicit protocol win over URL inference", () => {
    assert.equal(
      inferProtocol(provider("https://api.anthropic.com/v1", "openai-compatible")),
      "openai-compatible",
    );
  });

  it("infers providers by hostname suffix, not substring", () => {
    assert.equal(inferProviderFromBaseUrl("https://api.openai.com/v1"), "OpenAI");
    assert.equal(inferProviderFromBaseUrl("https://notopenai.com.evil.example/v1"), undefined);
    assert.equal(inferProviderFromBaseUrl("https://openai.com@evil.example/v1"), undefined);
    assert.equal(inferProviderFromBaseUrl("https://api.deepseek.com/v1"), "DeepSeek");
  });
});

describe("update-check placeholder repository", () => {
  it("reports not-configured instead of calling GitHub for placeholder slugs", async () => {
    let fetchCalled = false;
    const fetchFn = (async () => {
      fetchCalled = true;
      throw new Error("must not be called");
    }) as unknown as typeof fetch;

    for (const slug of ["YOUR_GITHUB_USERNAME/model-mirage", "owner/model-mirage"]) {
      await assert.rejects(
        github.checkForUpdates(slug, "0.1.0", fetchFn),
        /not configured/i,
      );
    }
    assert.equal(fetchCalled, false);
    assert.equal(typeof github.isPlaceholderRepository, "function");
    assert.equal(github.isPlaceholderRepository("YOUR_GITHUB_USERNAME/model-mirage"), true);
    assert.equal(github.isPlaceholderRepository("owner/model-mirage"), true);
    assert.equal(github.isPlaceholderRepository("octocat/model-mirage"), false);
    assert.equal(github.isPlaceholderRepository("zyron-orion/model-mirage"), false);
  });
});

describe("PDF report text handling", () => {
  it("detects Arabic-script text that standard PDF fonts cannot render", () => {
    assert.equal(pdfText.needsCanvasRendering("plain English report"), false);
    assert.equal(pdfText.needsCanvasRendering("گزارش مدل نامرئی است"), true);
    assert.equal(pdfText.needsCanvasRendering("سفارش ۱۲۴۵ فردا"), true);
  });

  it("wraps by measured width and preserves every word", () => {
    const measure = (text: string) => text.length * 10;
    const lines = pdfText.wrapPdfLine("alpha beta gamma delta", 105, measure);
    for (const line of lines) assert.ok(measure(line) <= 105, line);
    assert.equal(lines.join(" "), "alpha beta gamma delta");
  });

  it("splits long unbroken tokens instead of truncating them", () => {
    const measure = (text: string) => text.length * 10;
    const token = "x".repeat(25);
    const lines = pdfText.wrapPdfLine(token, 105, measure);
    for (const line of lines) assert.ok(measure(line) <= 105, line);
    assert.equal(lines.join(""), token);
  });
});
