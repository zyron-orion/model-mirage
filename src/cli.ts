#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { resolveProviders, parseArgs } from "./config.js";
import { getProbeSuite } from "./fingerprint/probes.js";
import { runFingerprint } from "./fingerprint/runner.js";
import { assessProvider } from "./fingerprint/scoring.js";
import { renderCsvReport, renderMarkdownReport } from "./report.js";

function usage(): string {
  return [
    "ModelMirage",
    "",
    "Usage:",
    "  model-mirage inspect --base-url https://provider.example/v1 --model endpoint-model-id [--claimed-model claimed-model] [--api-key KEY] [--quick|--full|--stress] [--rounds 1-5] [--max-requests N] [--fail-on-mismatch] [--format markdown|json|csv] [--output report.md]",
    "  model-mirage inspect --config providers.json [--quick|--full|--stress] [--rounds 1-5] [--max-requests N] [--fail-on-mismatch] [--format markdown|json|csv]",
    "",
    "Exit codes: 0 = at least one probe succeeded, 2 = no probe succeeded, 3 = --fail-on-mismatch and a mismatch/unknown verdict was found.",
    "",
    "Environment fallback: MODEL_MIRAGE_BASE_URL, MODEL_MIRAGE_MODEL, MODEL_MIRAGE_API_KEY, MODEL_MIRAGE_CLAIMED_MODEL",
    "Prefer the environment variable over --api-key so the key does not appear in shell history.",
  ].join("\n");
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage());
    return 0;
  }

  const options = parseArgs(args);
  if (options.command !== "inspect") {
    console.error(usage());
    return 1;
  }

  const providers = await resolveProviders(options);
  const probes = getProbeSuite(options.mode);
  const assessments = [];

  for (const provider of providers) {
    const executions = await runFingerprint(provider, probes, {
      timeoutMs: options.timeoutMs,
      rounds: options.rounds,
      maxRequests: options.maxRequests,
    });
    assessments.push(assessProvider(provider, executions));
  }

  const report =
    options.format === "json"
      ? `${JSON.stringify(assessments, null, 2)}\n`
      : options.format === "csv"
        ? renderCsvReport(assessments)
        : renderMarkdownReport(assessments);
  if (options.output) await writeFile(options.output, report, "utf8");
  else process.stdout.write(report);

  // CI gate: a claimed identity that resolves to mismatch/unknown should
  // fail the pipeline even when some probes technically succeeded.
  if (
    options.failOnMismatch &&
    assessments.some(
      (assessment) => assessment.status === "mismatch-detected" || assessment.status === "unknown-model",
    )
  ) {
    return 3;
  }
  const anySuccess = assessments.some((assessment) => assessment.executions.some((item) => item.ok));
  return anySuccess ? 0 : 2;
}

main()
  .then((code) => {
    // Propagate the run result: 0 = at least one probe succeeded, 2 = none did.
    // Returning the code from main() without assigning it made every run exit 0.
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
