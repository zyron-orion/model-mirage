# ModelMirage architecture

ModelMirage is a local-first desktop/CLI tool for estimating whether an LLM provider endpoint behaves like the model family it claims to serve.

## Core idea

The user supplies the target provider's base URL, API key, and claimed model name. ModelMirage sends a small suite of synthetic probes to that endpoint, records the responses and operational signals locally, and produces an experimental (uncalibrated) family-similarity assessment with evidence. It does not produce calibrated probabilities or exact-model proof.

There is no ModelMirage server. The maintainer does not need provider accounts or API credits for the tool to work.

## Request flow

```text
User machine
  ModelMirage CLI/GUI
    -> target provider endpoint chosen by the user
    <- responses, errors, latency, usage metadata
  Local scoring and report generation
```

For a cloud provider, the request to that provider is online by definition. Storage, scoring, and report generation remain local. For a local endpoint such as Ollama, the whole flow can stay on one machine.

## Modules

- `src/types.ts` - shared provider, probe, execution, and assessment types.
- `src/providers/openAiCompatible.ts` - OpenAI-compatible chat completions client.
- `src/providers/errors.ts` - error classification and secret redaction helpers.
- `src/providers/router.ts` - sequential fallback for normal request mode.
- `src/fingerprint/probes.ts` - deterministic quick/full probe suites.
- `src/fingerprint/runner.ts` - runs probes against one provider without fallback.
- `src/fingerprint/scoring.ts` - claimed-family inference and evidence scoring.
- `src/fingerprint/dna.ts` - Phase 4 Deep Model DNA extraction and descriptive comparison.
- `src/fingerprint/lineage.ts` - behavioral proximity graph and clustering over DNA profiles (not lineage proof).
- `src/fingerprint/consensus.ts` - Multi-Engine Consensus over independent signal families.
- `src/fingerprint/routing.ts` - Hidden Routing & Substitution analysis across rounds.
- `src/fingerprint/explanation.ts` - Explainable Verification record (supporting/opposing/missing/cannot-prove).
- `src/fingerprint/differential.ts` - controlled A/B differential comparison separating settings effects.
- `src/fingerprint/openSet.ts` - Unknown Model Discovery (open-set rejection, pending-review candidates).
- `src/fingerprint/stressProbes.ts` - bounded Stress & Robustness Lab suite, run through the same runner.
- `src/evaluation/metrics.ts` - pure scientific metrics (confusion, Brier, ECE, ROC-AUC, unknown rejection) and split-leakage guard.
- `src/reference/fingerprintDatabase.ts` - versioned reference fingerprint profiles with provenance/validation rules, JSON import/export, file persistence, and legacy-seed migration (statuses stay experimental until real samples exist).
- `src/benchmark/benchmark.ts` - Benchmark Lab metrics computed from observed executions (latency, tokens/s, error rate, JSON/instruction/function rates, optional caller-priced cost).
- `src/intelligence/providerTrust.ts` - transparent Provider Trust Score with per-component values and evidence confidence.
- `src/monitoring/monitor.ts` - baseline drift evaluation, alert records, schedule planning, and webhook delivery (no secrets in payloads).
- `src/fingerprint/adversarial.ts` - deterministic equivalent-prompt variants and cross-variant consistency analysis.
- `src/security/urlPolicy.ts` - SSRF URL policy (metadata endpoints always blocked, private LAN opt-in); adapters also use `redirect: "error"` and bounded response reads.
- `src/sdk/client.ts` - TypeScript SDK facade (`inspectProvider`, `inspectProviders`, baseline assessment) over the same engine the CLI/GUI use.
- `src-tauri/src/lib.rs` - desktop shell plus a `proxy_fetch` command: provider requests run in Rust (reqwest, redirects refused, 1 MB body cap, metadata/credential URLs rejected) so APIs without CORS headers work in the WebView. The TypeScript `executeProbe` dispatcher routes through it automatically when Tauri IPC is present; browsers and Node keep the direct fetch path.
- `src/report.ts` - Markdown report rendering.
- `src/cli.ts` - local CLI entry point.

## Fingerprint mode versus fallback mode

Fingerprint mode tests each provider independently. Fallback is disabled there because a fallback answer would contaminate evidence for the provider being evaluated.

Normal request mode may use sequential fallback:

1. Try provider 1.
2. Fall back on quota, rate limit, billing, server, timeout, or network failures.
3. Record which provider produced the accepted answer.

## Scoring honesty

The v0.1 scorer is simple and conservative. It combines:

- the claimed model name,
- self-identification signals,
- successful completion of structured tasks such as JSON,
- operational failures and latency.

It estimates likely families; it does not prove an exact model or version. Exact-version claims require a maintained reference-profile dataset and repeated measurements.

## GUI and planned desktop shell

A Vite/React web GUI already exists in `ui/` (Persian/English, providers, run controls, results, comparison, fallback test, updates). The planned desktop shell is Tauri with a TypeScript frontend and the Rust/TypeScript core behind it:

- Providers screen: base URL, masked API key, claimed model, connection test.
- Fingerprint screen: quick/full probe selection and progress.
- Results screen: ranked families, confidence, evidence, latency, and raw answers.
- Fallback screen: provider order, eligible error kinds, and live attempt log.
- Settings: key storage in the OS credential store, timeout, report export.

## Protocol coverage

OpenAI-compatible, native Anthropic Messages, and native Google Gemini endpoints are implemented behind one probe contract (`src/providers/executeProbe.ts`). This covers many hosted and Chinese providers, aggregators, and local runtimes such as Ollama or LM Studio.

## Phase 4 intelligence flow

Each assessment now also carries, computed from the same observed executions:

1. `dna` - versioned behavioral DNA profile (features, data quality, limitations).
2. `routing` - hidden-routing/substitution classification across rounds.
3. `consensus` - eight independent engine verdicts combined with conflict reporting and de-correlation of shared signals.
4. `explanation` - supporting/opposing evidence, influential and failed probes, missing data, config-sensitive factors, and what cannot be proven.
5. `openSet` - unknown-model decision with nearest reference families and a pending-manual-review candidate (never an invented name).

These fields are additive and optional in `ProviderAssessment`, so older serialized assessments remain readable. Scores remain uncalibrated experimental similarities (`calibratedProbability` and `classifierConfidence` stay `null`) until a labeled dataset is validated. See `docs/PHASE4.md` for per-capability status.
