# Changelog

All notable changes to ModelMirage are documented here.
Versioning follows the tags in `package.json` / `src/version.ts`.

## [0.2.1] - 2026-12-14

### Changed

- Redesigned the Model DNA helix, verification and stress radar, results shield, provider stack and update cube. Motion follows app and system preferences.

## [0.2.0] - 2026-12-13

### Added

- Windows desktop redesign across twelve workspaces with Persian RTL and English LTR.
- Lazy interactive Three.js core with bounded GPU resources and static fallback.
- Native title bar, fullscreen shortcuts, searchable navigation and persistent appearance settings.
- Fingerprint library import/export, sorting, profile dialogs and context actions.
- Dedicated benchmark, trust, monitoring, adversarial and stress workspaces using existing engines.
- Desktop browser coverage and native Windows build validation.

## [0.1.9] - 2026-12-13

### Fixed

- The Updates refresh icon drew a broken partial arc with stray clock
  hands. It is now a clean circular refresh arrow, shared between the
  sidebar and the current-version card.

## [0.1.8] - 2026-12-13

### Fixed

- Desktop app: Download update / View release now open the system browser
  via the Tauri opener plugin (plain `target="_blank"` links do nothing
  inside a WebView2 window).
- Update asset selection now prefers the matching-architecture setup
  installer over the portable binary and ZIP.

## [0.1.7] - 2026-12-13

### Removed

- The manual GitHub repository override from the Updates page. The update
  check always uses the built-in official repository, so end users never
  need to type a repository slug.

## [0.1.6] - 2026-12-13

### Added

- Desktop HTTP proxy (`proxy_fetch` in `src-tauri/src/lib.rs`): the Tauri
  app now calls provider APIs from Rust (reqwest, no redirect following,
  1 MB response cap, metadata/credential URL rejection), so providers that
  send no CORS headers work in the desktop app even though a browser tab
  cannot reach them. The browser/CLI paths are unchanged.

## [0.1.5] - 2026-12-13

### Added

- Reference fingerprint database (`src/reference/fingerprintDatabase.ts`):
  versioned profiles with provenance and validation rules, CRUD, JSON
  import/export, file persistence, and legacy seed migration. Seed data
  stays explicitly unvalidated with zero samples.
- Benchmark Lab metrics (`src/benchmark/benchmark.ts`) computed from observed
  executions, with caller-supplied pricing only for cost estimates.
- Provider Trust Score with component breakdown and evidence confidence
  (`src/intelligence/providerTrust.ts`); null when there is no evidence.
- Monitoring core (`src/monitoring/monitor.ts`): baseline drift alerts
  (including token-usage change), timeline ordering, schedule planning, and
  webhook delivery without secrets in payloads.
- Adversarial testing (`src/fingerprint/adversarial.ts`): deterministic
  equivalent-prompt variants and cross-variant inconsistency analysis.
- Advanced probes with full metadata (long-context retrieval, simulated
  multi-turn, text-simulated function calling, benign-refusal check) and new
  `function_calling` / `long_context` probe categories.
- Stress Lab is now selectable in the GUI run page and via CLI `--stress`.
- SSRF URL policy (`src/security/urlPolicy.ts`): metadata endpoints and
  credential-embedded URLs blocked, private LAN requires explicit opt-in;
  adapters refuse redirects and cap response size.
- TypeScript SDK facade (`src/sdk/client.ts`) and CLI `--fail-on-mismatch`
  exit code 3 for CI gating.
- Results page: Provider Trust panel and Benchmark comparison table driven
  by the same core computations.

### Notes

- Calibrated probabilities remain unavailable (`null`) until a labeled
  reference dataset is collected and validated; similarity scores stay
  explicitly experimental.
