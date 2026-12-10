# ModelMirage architecture

ModelMirage is a local-first desktop/CLI tool for estimating whether an LLM provider endpoint behaves like the model family it claims to serve.

## Core idea

The user supplies the target provider's base URL, API key, and claimed model name. ModelMirage sends a small suite of synthetic probes to that endpoint, records the responses and operational signals locally, and produces a probabilistic family assessment with evidence.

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
- `src/report.ts` - Markdown report rendering.
- `src/cli.ts` - local CLI entry point.

## Fingerprint mode versus fallback mode

Fingerprint mode tests each provider independently. Fallback is disabled there because a fallback answer would contaminate evidence for the provider being evaluated.

Normal request mode may use sequential fallback:

1. Try provider 1.
2. Fall back on quota, rate limit, billing, server, timeout, or network failures.
3. Record which provider produced the accepted answer.

## Scoring honesty

The v0.1 scorer is intentionally transparent and conservative. It combines:

- the claimed model name,
- self-identification signals,
- successful completion of structured tasks such as JSON,
- operational failures and latency.

It estimates likely families; it does not prove an exact model or version. Exact-version claims require a maintained reference-profile dataset and repeated measurements.

## Planned GUI

The planned desktop shell is Tauri with a TypeScript frontend and the Rust/TypeScript core behind it:

- Providers screen: base URL, masked API key, claimed model, connection test.
- Fingerprint screen: quick/full probe selection and progress.
- Results screen: ranked families, confidence, evidence, latency, and raw answers.
- Fallback screen: provider order, eligible error kinds, and live attempt log.
- Settings: key storage in the OS credential store, timeout, report export.

## Protocol coverage

Version 0.1 implements OpenAI-compatible endpoints. This covers many hosted and Chinese providers, aggregators, and local runtimes such as Ollama or LM Studio. Native Anthropic and Gemini adapters are planned after the core scoring model is validated.
