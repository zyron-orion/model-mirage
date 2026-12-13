# ModelMirage engineering upgrade status

Status date: 2026-12-13
Baseline audited: v0.1.4 (`main` at 31f5e62), 83 passing tests before this pass.

Statuses: **Implemented and tested** = real logic plus automated tests.
**Implemented, needs real-world validation** = logic exists, no real
provider/environments run yet. **Partial** = a bounded slice of the request
is real; the rest is honestly open. **Unsupported** = not implemented.

## Findings from the audit (before fixes)

1. Reference profiles carried only naming metadata; there was no versioned
   fingerprint database with provenance rules, CRUD, or import/export.
2. The Stress Lab suite existed in code but had no GUI/CLI selector.
3. No Benchmark Lab metrics, Provider Trust aggregation, monitoring alerts,
   adversarial variant generation, or SDK facade existed.
4. URL validation only checked syntax/protocol: credential-embedded URLs,
   cloud metadata addresses, and private LAN targets were accepted, adapter
   fetches followed redirects, and response bodies were unbounded.
5. Probes had no name/description/evaluation/limitations metadata and no
   function-calling or long-context categories.
6. No CHANGELOG; capability status lived only in PHASE4/GAP docs.

## Implemented in this pass

| Capability | Status | Where | Tests |
|---|---|---|---|
| Reference fingerprint database with CRUD, JSON import/export, file persistence, legacy migration | Implemented and tested | `src/reference/fingerprintDatabase.ts` | `tests/engineering.test.ts` (seed honesty, validated-profile guards, round-trip, file save/load, schema rejection) |
| Advanced probe metadata + 4 advanced probes (long-context retrieval, simulated multi-turn, text-simulated function calling, benign-refusal check) | Implemented and tested | `src/types.ts`, `src/fingerprint/stressProbes.ts` | phase4 suite bounds/uniqueness (12 probes), engineering SDK/stress parsing |
| Stress Lab in GUI run selector and CLI `--stress` | Implemented and tested | `ui/App.tsx`, `src/config.ts`, `src/fingerprint/probes.ts` | engineering parse test; browser run (see below) |
| Benchmark Lab metrics (latency, tokens/s, throughput, error rate, JSON/instruction/function rates, caller-priced cost, documented price/performance ranking) | Implemented and tested | `src/benchmark/benchmark.ts`, Results panel in `ui/App.tsx` | engineering benchmark test |
| Provider Trust Score with components + confidence | Implemented and tested | `src/intelligence/providerTrust.ts`, Results panel | engineering trust test (null without evidence) |
| Monitoring: baseline alerts (incl. token drift), timeline, schedule planning, webhook delivery | Implemented and tested (core) | `src/monitoring/monitor.ts` | engineering monitoring/webhook tests |
| Adversarial equivalent-prompt variants + inconsistency analysis | Implemented and tested | `src/fingerprint/adversarial.ts` | deterministic variants, mixed-outcome finding |
| SSRF URL policy, `redirect: "error"`, bounded response reads | Implemented and tested | `src/security/urlPolicy.ts`, `src/providers/httpClient.ts`, adapters, CLI/GUI validation | engineering policy/cap/redirect tests |
| TypeScript SDK facade + CLI `--fail-on-mismatch` (exit 3) | Implemented and tested | `src/sdk/client.ts`, `src/cli.ts` | engineering SDK + parse tests |

## Partial / unsupported (explicitly not claimed)

- **Real reference dataset & calibration:** no labeled behavioral dataset
  exists, so `calibratedProbability`/`classifierConfidence` remain `null`
  and metrics in `src/evaluation/metrics.ts` stay caller-supplied helpers.
  Seed profiles remain `seed-unvalidated` with zero samples.
- **Real-provider acceptance:** verified against the local deterministic
  mock (HTTP + GUI) only. No real keys/endpoints were available; multi-family
  real-provider runs still need credentials and permission.
- **Native Function Calling / streaming / vision / parallel tools:** not
  implemented in adapters. The function-calling probe is text-simulated and
  labelled as such; TTFT is therefore reported as unavailable, never invented.
- **Persistent SQLite history:** GUI snapshots live in localStorage and the
  fingerprint database persists as versioned JSON. A desktop SQLite store
  with migrations is a later phase; no data is silently dropped today.
- **Scheduled monitoring daemon / alert inbox UI:** planning and alert
  evaluation are core logic; running a scheduler and rendering an inbox are
  host responsibilities (OS scheduler, CI cron, desktop timer).
- **OS credential store:** web keys stay in tab memory, CLI keys come from
  env/config, nothing secret is written to storage or reports. Windows
  Credential Manager/Keychain/Secret Service integration is not implemented.
- **Signed installers:** releases are unsigned; SmartScreen may warn.
- **Persian PDF text:** standard PDF fonts cannot shape Persian; the GUI PDF
  renders the Markdown report and cannot faithfully typeset Persian. JSON
  remains the lossless forensic format.
- **Python SDK / hosted API:** unsupported. The TypeScript SDK is the
  supported programmatic surface; CI gating works via the CLI exit codes.

## Verification

- `npm run check`, `npm run check:ui`: pass.
- `npm test`: 98 passing (83 before + 15 new engineering tests).
- Production builds for core and UI pass; GUI verified in the browser with a
  completed mock run (Stress selector, Trust and Benchmark panels render).

## Next priorities

1. Collect a real labeled reference dataset (known endpoints, held-out
   splits) and only then enable calibrated probabilities.
2. Native tool-calling and streaming adapters to unlock TTFT/function metrics.
3. Desktop SQLite store (Tauri) for durable history/evidence, plus OS
   credential storage via a Tauri plugin.
4. A scheduler host for monitoring (desktop timer or CI cron examples).
5. Code-signed installers and Persian-capable PDF rendering (embedded font
   plus shaping), or keep PDF as an English-rendered export with limitations.
