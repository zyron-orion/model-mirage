# ModelMirage architecture and gap analysis

Status date: 2026-12-10  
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
| Anthropic native adapter | Unsupported before this upgrade | Phase 2 adds a native Messages adapter. |
| Google Gemini native adapter | Unsupported before this upgrade | Phase 2 adds a native generateContent adapter. |
| Reference-profile database | Unsupported before this upgrade | Phase 6 adds a versioned seed registry; profiles remain unvalidated until benchmark data exists. |
| Anti-spoofing evidence records | Experimental after this upgrade | Metadata and identity inconsistencies are recorded separately from family similarity. |
| Statistical fingerprinting | Partial / experimental | Latency and token observations are collected; repeated-run statistics are limited. |
| Infrastructure fingerprinting | Unsupported | No reliable hardware/backend identification is claimed. |
| Adaptive/multi-round testing | Partial after this upgrade | Deterministic shuffle, paraphrase variants, and repeat rounds are added without claiming calibrated adaptation. |
| Unknown-model discovery | Partial | Claimed model becomes optional in the core/UI flow; open-set output returns unknown/inconclusive when evidence is weak. |
| Historical drift monitoring | Partial | Runs can be exported and compared manually; scheduled monitoring is not implemented. |
| PDF report | Unsupported | Markdown, JSON, and CSV are the implemented machine-readable/text outputs. A browser print-to-PDF path is not presented as native PDF generation. |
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

## 6. Preservation rule

Existing CLI, GUI, mock provider, update checker, fallback separation, and tests are retained. New modules are added beside them; only scoring labels and contracts are changed where needed for honesty and extensibility.
