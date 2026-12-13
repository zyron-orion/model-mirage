# ModelMirage Phase 4 status

Status date: 2026-12-11
Scope: analytical engines added on the existing TypeScript core and GUI.
Phase 4 fields are additive to `ProviderAssessment` and computed from the same
observed executions, so older serialized assessments still load.

## Capability status

Legend: **Implemented and tested** means real logic plus automated tests in
`tests/phase4.test.ts` (and a local HTTP acceptance run, see below).
**Experimental** means heuristic or uncalibrated by design.
**Implemented but not tested** means real logic exists, with no real-provider run yet.
**Unsupported** means not implemented or blocked on missing data or access.

| Capability | Status | Logic module | Data it consumes | Tests | Limitations |
|---|---|---|---|---|---|
| Deep Model DNA Engine | IMPLEMENTED AND TESTED | `src/fingerprint/dna.ts` | Executions of one run (lengths, latency, JSON validity, instruction exactness, self-identification, repeats, tokens, raw model) | DNA extraction, empty-evidence honesty, descriptive comparison, insufficient-overlap refusal | DNA is descriptive only, not a cryptographic identity or lineage proof. Missing signals stay null and are listed in `limitations`. |
| Model Lineage & Family Discovery | EXPERIMENTAL | `src/fingerprint/lineage.ts` | DNA profiles | Close-pair edge, clustering, no-derivation wording, nearest-family ranking | Behavioral proximity only. Never claims derivation, fine-tuning, or shared weights. Clusters need multiple collected DNAs to be meaningful. |
| Multi-Engine Consensus | IMPLEMENTED AND TESTED | `src/fingerprint/consensus.ts` | Executions, family similarities, observations, anti-spoofing findings, score breakdown, routing analysis | Supportive fixture, contradicting fixture, all-fail insufficient-evidence fixture | Weights are relative influence units (1-3), not probabilities. Metadata/routing shared signal is de-correlated. Serious disagreement stays `inconclusive`/`mixed`. |
| Adaptive Benchmark Intelligence | IMPLEMENTED AND TESTED | `src/fingerprint/adaptive.ts` (`planNextBenchmarks`) | Observed executions, evidence quality, suite, request budget | Missing-category-first planning, sufficiency stop, budget stop | Planner only; it does not auto-execute. Execution still goes through the existing runner with its own budget. |
| Hidden Routing & Substitution Intelligence | IMPLEMENTED AND TESTED | `src/fingerprint/routing.ts` | Executions across rounds (raw model variance, self-id variance, repeat consistency, latency shift) | Consistent, behavioral-variation, possible-substitution, insufficient-evidence fixtures | `possible-model-substitution` is a signal for retesting, never proof. Needs repeats/sessions to corroborate. |
| Explainable Verification Engine | IMPLEMENTED AND TESTED | `src/fingerprint/explanation.ts` | Assessment parts (families, scores, observations, findings, executions, consensus, routing) | Supporting/opposing/missing/cannot-prove content, failed-probe listing | Engine detail strings are English (same as prior evidence strings); GUI headings are localized. |
| Differential Testing Engine | IMPLEMENTED AND TESTED | `src/fingerprint/differential.ts` | Two assessments' executions with recorded temperature/topP | Same-settings unexplained difference, settings-differ separation, identical-content similarity = 1 | Word-overlap Jaccard is descriptive. Only recorded settings count; unsupported parameters are never reported as executed. |
| Unknown Model Discovery | EXPERIMENTAL | `src/fingerprint/openSet.ts` + existing unknown status in `scoring.ts` | Family similarities, evidence quality, successful-probe count | Unclaimed endpoint rejected with nearest families, no invented group name, pending-review candidate | `candidateGroupLabel` is always null by design. Creating a real reference profile requires human review and labeled data. |
| Model Stress & Robustness Lab | IMPLEMENTED AND TESTED | `src/fingerprint/stressProbes.ts` | Bounded synthetic stress prompts executed via `runFingerprint` | Suite shape/uniqueness/bounds, runner execution with injected fetch | Stress suite is separate from quick/full identity suites and is not yet wired as a GUI suite selector. |
| Evidence Intelligence (records) | IMPLEMENTED AND TESTED | `src/fingerprint/observations.ts` (prior), `explanation.ts`, `consensus.ts` evidence refs | Observations, anti-spoofing findings, engine verdicts | Explanation influential/failed probes, consensus evidence refs | Evidence records are per-assessment in memory/JSON. No persistent evidence database or change-history store yet. |
| Model Evolution Intelligence | EXPERIMENTAL | `src/fingerprint/drift.ts` (prior) + DNA comparison | Snapshots across runs, DNA profiles | Prior drift tests; DNA compare tests | Manual comparison only. No scheduled monitoring, and behavior change is never attributed to a version/identity change without corroboration. |
| Unified AI Intelligence Center | EXPERIMENTAL | Existing GUI dashboard (`ui/Dashboard.tsx`) + Results panels | Real providers, stored analyses, recent activity, latest assessment/DNA summary | Browser click-through (providers fill, run, results panels) | The dashboard aggregates real local state; there is no server-side center, fleet view, or multi-user database. |
| Scientific evaluation framework | IMPLEMENTED AND TESTED (functions) / UNSUPPORTED (dataset) | `src/evaluation/metrics.ts` | Caller-supplied labeled samples only | Confusion/Brier/ECE/ROC-AUC/unknown-rejection hand-computed fixtures, split-leakage guard | No labeled reference dataset exists in this repo, so no accuracy/calibration claim is made for ModelMirage itself. |
| Request budget (cost control) | IMPLEMENTED AND TESTED | `src/fingerprint/runner.ts`, CLI `--max-requests` | Runner option / CLI flag | Runner stops at exactly N executions; CLI acceptance run with `--max-requests 5` produced 5 executions | Budget is a count cap, not a currency-per-provider price model. GUI already caps planned requests before a run. |
| Forensic reporting (Phase 4 sections) | IMPLEMENTED AND TESTED | `src/report.ts` (+ existing `ui/pdfReport.ts`) | Assessments incl. DNA/consensus/routing/explanation/open-set | Markdown section assertions, CSV appended columns (dna_id, consensus_stance, routing_classification, open_set_unknown) | PDF is rendered from the Markdown report with standard PDF fonts; Persian text is sanitized in PDF (known limitation). |

## Acceptance actually performed

Local deterministic mock endpoint over real HTTP (not a real model/provider):

- Correct claim (`gpt-5`, full suite, 2 rounds): 32/32 probes OK,
  status `strong-match`, DNA quality `high`, consensus
  `supports-claim` / `strong-agreement`, routing `consistent-behavior`,
  `calibratedProbability: null`.
- Wrong claim (`llama3.1` against the same endpoint): status
  `mismatch-detected`, one `metadata-mismatch` anti-spoofing finding,
  opposing evidence present, consensus stayed `inconclusive`/`mixed`
  instead of forcing a verdict.
- Budget (`--max-requests 5`): exactly 5 executions recorded.
- GUI browser run (quick suite, 1 round, same local endpoint): run
  completed, Results page showed the Consensus, Routing, and
  Explanation panels with the computed verdicts, no console errors,
  no horizontal overflow.

Not performed: runs against real third-party models/providers. No API
keys or authorized real endpoints were available in this session, so
acceptance items requiring several real families/providers remain
**Implemented but not tested** against real services.

## Scientific honesty constraints

- Similarity scores are uncalibrated experimental estimates.
- `classifierConfidence` and `calibratedProbability` remain `null`
  until a labeled dataset is collected, split without leakage, and
  evaluated with the metrics in `src/evaluation/metrics.ts`.
- `UNKNOWN` / `INCONCLUSIVE` remain first-class outcomes.
- Behavioral similarity never proves exact identity, architecture,
  lineage, or substitution.

## Regression fixes (2026-12-12)

A review of the whole tree found defects that either fabricated evidence or
accused honest endpoints. All of them are fixed and covered by
`tests/regressions.test.ts`:

- Probe scoring: `math-02` expected `19` for an answer that is `18`, so correct
  answers failed and wrong answers passed (the mock had the same arithmetic
  error). Markers now compare boundaries, not substrings (`no` no longer
  matches `nothing`, `19` no longer matches `1990`), Persian/Arabic-Indic
  digits and thousands separators are normalized, and `expectedExact` /
  `expectedPattern` / `forbiddenContains` make instruction probes real checks.
- Identity inference: a brand word in prose ("I am a coherent model", "I am in
  command", "I can't browse Google") is no longer read as a self-identification.
  Only a brand token inside a self-referential sentence counts, several
  families in one answer stay ambiguous instead of becoming a
  `metadata-mismatch`, and `inferClaimedFamily` keeps model-id patterns that
  tolerate `llama3.1` / `qwen3-max`.
- Blind mode: the verdict is taken from identity and metadata evidence instead
  of a softmax that could never reach the claimed family.
- Missing data: `metadataConsistency`, `behavioralSimilarity`,
  `capabilitySimilarity`, and `familyMatch` are `null`/`0` when nothing was
  observed, instead of a fabricated `35`/`0`; the claimed-name prior only
  counts after a successful probe.
- Consensus: the statistical engine can no longer vote to support a claim and
  the stance is downgraded when the run's own status is inconclusive, so the
  dashboard never shows "supports-claim" beside "inconclusive".
- Reproducibility: later rounds keep temperature `0` unless `varyTemperature`
  is requested, and repeated-answer comparisons skip groups whose sampling
  settings differ, so the tool stops reporting its own settings change as a
  routing signal.
- Providers: reasoning-family endpoints get `max_completion_tokens` and no
  sampling parameters (with a one-shot retry when a gateway names a rejected
  field), Anthropic sends the browser-access header, and CDN/Google/JWT keys
  are redacted from errors and reports.
- CLI/UI: `--model` is required (never silently sends `"unknown"`), `--flag=value`
  works, the UI caps the request budget per provider instead of rejecting the
  run, the fallback check honours the timeout, history is validated before use
  and persisted from an effect, CSV exports neutralize spreadsheet formulas,
  and long PDF tokens are wrapped instead of truncated.

## Live GUI verification (2026-12-12)

The GUI was driven end to end in a real headless browser against the local mock
endpoint (`http://127.0.0.1:8787/v1`) and the Vite dev server on
`http://127.0.0.1:5173/`. Covered flows: dashboard, provider configuration,
per-provider connection test, quick/full suite selection, a two-provider run,
comparison table, Markdown/CSV/PDF export triggers, provider filters, provider
removal, empty-results guidance, Ctrl+K search, language switch, 390px mobile
layout, and the update check. No console errors, no uncaught exceptions and no
failed network requests were observed.

Three defects were found that only appear in the running UI and are now fixed:

- Endpoint configuration (base URL, model id, label, protocol) was lost on every
  reload. It is now persisted without the API key, which still never leaves tab
  memory (`modelmirage-providers` in `localStorage`).
- Removing a provider left its result tab and score table behind, so Results kept
  listing a target that no longer existed. Removal now drops that provider's
  assessment as well.
- The Persian results page mixed English engine output into Persian panels. A
  presentation-layer translator (`ui/engineText.ts`) now renders the engine
  vocabulary and its generated sentences in Persian; unmatched sentences fall
  back to English rather than producing half-translated text.

Headless-only limitations, not application bugs: clipboard writes are rejected
by the browser without a permission prompt (the UI reports the failure and
suggests the Markdown export), and CDP download capture cancels blob downloads
after they start. The correct filenames (`modelmirage-report.csv`,
`modelmirage-report.pdf`) are still requested.
