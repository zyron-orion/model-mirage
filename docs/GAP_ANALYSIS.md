# ModelMirage architecture and gap analysis

Status date: 2026-12-11  
Scope: existing TypeScript CLI + Vite/React GUI prototype in this repository.

## 1. Current architecture

```text
Browser GUI (ui/*)
  -> fingerprint probes
  -> OpenAI-compatible HTTP client
  -> target provider endpoint chosen by the user

CLI (src/cli.ts)
  -> config/env providers
  -> fingerprint runner
  -> local scoring
  -> Markdown/JSON report

Mock provider (examples/mock-provider.mjs)
  -> deterministic local OpenAI-compatible responses for demos/tests
```

Main modules:

- `src/types.ts`: provider, probe, execution, family, and assessment contracts.
- `src/providers/openAiCompatible.ts`: OpenAI-compatible chat-completions client.
- `src/providers/router.ts`: sequential fallback for normal request mode.
- `src/fingerprint/probes.ts`: deterministic quick/full probe suites.
- `src/fingerprint/runner.ts`: per-provider fingerprint execution.
- `src/fingerprint/scoring.ts`: claimed-family inference and heuristic scoring.
- `src/report.ts`: Markdown report rendering.
- `src/updates/github.ts`: manual GitHub release update check.
- `ui/App.tsx`: Persian/English diagnostic GUI with provider management, run controls, results, comparison, fallback test, and update check.

## 2. Capability status

Legend: **Implemented and tested** means automated tests cover the behavior. **Implemented** means real logic exists but coverage is partial. **Experimental** means heuristic and uncalibrated. **UI/Mock** means presentation or demo logic only. **Unsupported** means not implemented.

| Capability | Status | Notes |
|---|---|---|
| OpenAI-compatible endpoint probing | Implemented and tested | URL normalization, request execution, timeout, error classification, mock integration. |
| Local endpoint probing such as Ollama | Implemented | Works through the same OpenAI-compatible shape when the local runtime exposes it. Browser CORS remains endpoint-dependent. |
| Fallback across providers | Implemented and tested | Sequential fallback on quota/rate-limit/billing/server/timeout/network errors. Fingerprint runs intentionally do not use fallback. |
| Quick/full deterministic probes | Implemented and tested | 8 quick and 16 full probes. |
| Claimed-family inference from model name | Implemented and tested | Alias patterns for GPT, Claude, Gemini, Qwen, DeepSeek, Kimi, GLM, Llama, Mistral, Cohere, Grok, and Nova. |
| Behavioral family scoring | Experimental | Heuristic softmax over claimed-name prior, self-identification, JSON success, and substantive answers. Not calibrated. |
| Exact model/version identification | Unsupported as proof | Current output must not be treated as calibrated probability or exact-model proof. |
| Anthropic native adapter | Implemented and tested | Native Messages adapter with response-parsing tests and a max_tokens reasoning retry; no real-provider run yet. |
| Google Gemini native adapter | Implemented and tested | Native generateContent adapter with response-parsing tests and a MAX_TOKENS thought retry; absent modelVersion is no longer masked as returned metadata. |
| Reference-profile database | Experimental | Versioned seed registry (`seed-2026-12-10-unvalidated`); profiles remain unvalidated until benchmark data exists. |
| Anti-spoofing evidence records | Implemented and tested | Metadata and identity inconsistencies (including reasoning-only self-identification) are recorded separately from family similarity. Classifications remain experimental signals, not proof. |
| Statistical fingerprinting | Partial / experimental | Latency and token observations are collected; repeated-run statistics are limited. |
| Infrastructure fingerprinting | Unsupported | No reliable hardware/backend identification is claimed. |
| Adaptive/multi-round testing | Partial after this upgrade | Deterministic shuffle, paraphrase variants, and repeat rounds are added without claiming calibrated adaptation. |
| Unknown-model discovery | Partial | Claimed model becomes optional in the core/UI flow; open-set output returns unknown/inconclusive when evidence is weak. |
| Historical drift monitoring | Partial | Runs can be exported and compared manually; scheduled monitoring is not implemented. |
| PDF report | Implemented (GUI) | The GUI exports a native PDF rendered from the Markdown report via `ui/pdfReport.ts`. Arabic-script (Persian) lines are shaped by the browser canvas and embedded as images because pdf-lib standard fonts cannot encode or shape them; those lines are visually correct but not extractable as text. Pure-Latin lines remain selectable text. JSON/CSV remain the lossless outputs. CLI formats are Markdown, JSON, and CSV. |
| Desktop packaging | Unsupported | GUI is a Vite browser prototype. Tauri packaging remains a later phase. |
| OS credential-store storage | Unsupported | Browser prototype keeps keys in tab memory; CLI relies on env/config. Desktop phase must use the OS store. |

## 3. Main weaknesses found

### Scientific honesty

The v0.1 scorer converts heuristic points into percentages with softmax. That output can be misread as calibrated probability. The upgrade separates similarity scores from calibrated probability and labels uncalibrated output as experimental.

### Protocol coverage

Only OpenAI-compatible endpoints are executed. Anthropic and Gemini native APIs need separate request/response adapters, even though many aggregators expose them through OpenAI-compatible routes.

### Reference data

There is no validated reference dataset of known endpoints. Family inference therefore relies mainly on claimed names and self-identification, which are weak signals.

### Test design

The probe suite is fixed and small. It does not yet use paraphrase families, repeated rounds, randomized instances, or a train/evaluation split. Capability success is not identity proof.

### Metadata

Only the returned model name and token usage are captured. Finish reason and safe response headers are not yet treated as first-class evidence.

### Security boundaries

The browser prototype holds API keys in tab memory. Redaction exists, but there is no OS keychain, request-cost budget, concurrency limit, or SSRF policy beyond URL validation in the UI. Desktop packaging must address credential storage before production claims are made.

### Reporting

Reports are useful summaries, but they do not yet include a complete verification record with calibration method, dataset version, confidence intervals, and reproducibility bundle.

## 4. Risks

- **False confidence:** a provider can spoof the returned model field and self-identification.
- **Provider wrappers:** system prompts, routing, quantization, and provider-specific post-processing can change behavior without changing the base model.
- **Stale profiles:** new models and minor revisions appear faster than a static fingerprint database can be validated.
- **Endpoint differences:** timeouts, rate limits, regional availability, and cost differ by provider.
- **Browser constraints:** CORS can block cloud probes from the Vite prototype even when the endpoint is valid.
- **Credential handling:** any local-first tool that accepts keys must be conservative in storage, logging, and exports.

## 5. Prioritized execution plan

1. **Honesty and contracts:** add verification statuses, score breakdowns, observations, anti-spoofing findings, and unknown/inconclusive outcomes.
2. **Protocol adapters:** add Anthropic Messages and Gemini generateContent behind the same probe contract.
3. **Reference registry:** add versioned family profiles with aliases and validation status; keep unvalidated fields empty rather than inventing data.
4. **Fingerprint modules:** derive behavioral, capability, statistical, metadata, and infrastructure observations from executions.
5. **Adaptive runner:** add seeded shuffling, paraphrase variants, optional repeat rounds, and temperature variation where supported.
6. **Unknown discovery:** make claimed model optional and return unknown when evidence is insufficient.
7. **Reports:** add JSON and CSV outputs beside Markdown; keep PDF explicitly unsupported until a real generator is implemented.
8. **GUI alignment:** show experimental/uncalibrated labels and separate similarity, evidence quality, and anti-spoofing indicators.
9. **Tests:** add adapter, scoring, anti-spoofing, adaptive-suite, report, and unknown-model tests.
10. **Research verification:** verify each cited paper's bibliographic record and black-box applicability before adopting a method from it.

## 6. Phase 4 additions (2026-12-11)

Phase 4 added a modular analytical layer over the existing executions.
Full per-capability status, files, tests, and limitations are recorded in
`docs/PHASE4.md`. Summary:

| Capability | Status | Notes |
|---|---|---|
| Deep Model DNA (versioned, comparable) | Implemented and tested | `src/fingerprint/dna.ts`; descriptive features only, insufficiency is reported instead of guessed. |
| Lineage/behavioral clustering graph | Experimental | `src/fingerprint/lineage.ts`; proximity edges explicitly do not claim derivation or shared weights. |
| Multi-Engine Consensus (8 engines) | Implemented and tested | `src/fingerprint/consensus.ts`; conflicts are reported, shared signals are de-correlated, disagreement stays inconclusive. |
| Adaptive Benchmark Intelligence (planner) | Implemented and tested | `planNextBenchmarks` in `adaptive.ts`; missing-category-first planning with sufficiency and budget stops. |
| Hidden Routing & Substitution analysis | Implemented and tested | `src/fingerprint/routing.ts`; possible-substitution is a retest signal, never proof. |
| Explainable Verification | Implemented and tested | `src/fingerprint/explanation.ts`; supporting/opposing/missing/config-sensitive/cannot-prove records. |
| Differential Testing | Implemented and tested | `src/fingerprint/differential.ts`; settings-caused differences separated from unexplained ones. |
| Unknown Model Discovery (open-set) | Experimental | `src/fingerprint/openSet.ts`; nearest families + pending-review candidate, never an invented name. |
| Stress & Robustness Lab suite | Implemented and tested | `src/fingerprint/stressProbes.ts`; bounded suite executed through the existing runner. |
| Scientific metrics library | Implemented and tested | `src/evaluation/metrics.ts`; pure functions + split-leakage guard. |
| Labeled calibration dataset / calibrated probabilities | Unsupported | No labeled dataset exists yet; `calibratedProbability` and `classifierConfidence` remain `null`. |
| Real-provider multi-family acceptance | Not tested | Verified against the local deterministic mock over HTTP and in the GUI; no real keys/endpoints were available. |
| Request budget | Implemented and tested | Runner `maxRequests` + CLI `--max-requests`; exact-count stop verified. |
| Persistent evidence database / scheduled drift runs | Unsupported | Evidence and snapshots remain per-run/local; scheduling is still a later phase. |

## 6b. Engineering upgrade additions (2026-12-13)

A second audit pass added core modules beside the existing engine. Full
statuses are recorded in `docs/UPGRADE_STATUS.md`. Summary:

| Capability | Status | Notes |
|---|---|---|
| Reference fingerprint database (CRUD/import/export) | Implemented and tested | `src/reference/fingerprintDatabase.ts`; validated status requires samples + provenance + measured features, so seed data can never masquerade as validated. No real behavioral reference dataset exists yet. |
| Stress Lab suite selector (GUI + CLI `--stress`) | Implemented and tested | Run page third option; CLI `--stress`; advanced probes carry metadata (name/evaluation/required capabilities/limitations). |
| Benchmark Lab metrics | Implemented and tested | `src/benchmark/benchmark.ts`; cost only from caller-supplied pricing, TTFT null without streaming. |
| Provider Trust Score | Implemented and tested | `src/intelligence/providerTrust.ts`; null without successful evidence, confidence from sample counts. |
| Monitoring alerts + schedule planning + webhook | Implemented and tested | `src/monitoring/monitor.ts`; no built-in scheduler daemon, no secrets in payloads. |
| Adversarial equivalent-prompt variants | Implemented and tested | `src/fingerprint/adversarial.ts`; surface-only variants, findings are signals not proof. |
| URL/SSRF policy + redirect/response caps | Implemented and tested | `src/security/urlPolicy.ts`; metadata endpoints always blocked, private LAN needs explicit opt-in. |
| TypeScript SDK + CI fail-on-mismatch | Implemented and tested | `src/sdk/client.ts`; CLI `--fail-on-mismatch` exits 3. Python SDK unsupported. |
| OS credential store / signed installers / real calibration | Unsupported | Keys remain tab-memory (web) / in-process (CLI); no labeled dataset, so probabilities stay null. |
| Persistent SQLite history | Partial | GUI keeps snapshots in localStorage and the fingerprint DB persists as versioned JSON; a desktop SQLite store is a later phase. |

## 7. Compatibility

The existing CLI, GUI, mock provider, update checker, fallback separation, and
tests keep working. Phase 4 modules sit beside them, and only scoring labels and
contracts changed. Older serialized assessments still load because the new
fields are optional.
