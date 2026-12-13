# ModelMirage — Obsidian intelligence

ModelMirage is a Windows desktop evidence workspace. The interface combines graphite glass surfaces, electric violet focus, cyan visualization accents, quiet depth, and a custom geometric M. Status colors always have text labels. Analysis remains experimental: visual polish never upgrades a heuristic into a calibrated probability.

## Desktop shell

The frameless Tauri window starts maximized and supports resizing from 1024 × 600 logical pixels. A 36px title bar reserves its draggable region and puts native minimize, maximize/restore and close on the Windows edge. F11 uses the real Tauri fullscreen API; the browser preview uses the standard fullscreen API. Browser previews do not expose fake native window controls.

The fixed rail groups Workspace, Intelligence and System destinations. The header contains breadcrumbs, keyboard search, session notifications and language selection. The rail scrolls independently when vertical space is limited. The content keeps desktop columns at 1366 × 768, 1920 × 1080 and 2560 × 1440. There is no mobile navigation or mobile-first layout in the new desktop layer. The original CSS remains for compatibility; `desktop.css`, loaded last, owns the desktop shell and instrument styling.

## Visual vocabulary

- Background: `#090a10`; raised graphite surfaces: `#11121c` → `#181a27`.
- Text: `#f1f0f8`, secondary `#b4b5c7`, muted `#9294ab`.
- Violet marks navigation, primary actions and evidence; cyan links the core visualization and latency; mint, amber and rose carry semantic states.
- Borders provide elevation, with restrained inset highlights and ambient gradients. Blur is reserved for the header, dialogs and context menus.
- Cards use 10–13px corners; desktop controls use 5–8px corners.
- English uses bundled Manrope Variable; Persian uses bundled Shabnam; identifiers and machine values use bundled Geist Mono. No font request leaves the device.

## Workspaces and real data

| Destination | Data and behavior |
| --- | --- |
| Command center | Stored summaries, current assessments, configured endpoints, connection state and a visual core |
| Model verification | Existing adapters, adaptive suites, round settings, timeouts, request/token limits, cancellation and fallback testing |
| Fingerprint database | Existing database validation engine, original seed registry, search, sort, validated JSON imports, exports and profile inspection |
| Benchmark lab | `compareBenchmarks` metrics from current assessments |
| Provider trust | `computeProviderTrust` with stored history; missing components remain null |
| Monitoring | Provider-specific recorded latency, `compareSnapshots` drift and the real current probe stream |
| Adversarial testing | Comparable repeated probe groups and existing anti-spoofing findings; never claims unexecuted wording variants |
| Stress lab | The existing twelve stress probes through the same runner and safeguards |
| Results & reports | Existing verdicts, DNA, consensus, routing, open-set discovery, evidence, raw executions and Markdown/CSV/PDF/JSON exports |
| Providers | Existing presets, protocols, keys, ordering, connectivity and deletion confirmation |
| Settings | Persistent language, 3D/motion preferences, fullscreen, local data explanation and shortcut reference |
| Updates | Existing official GitHub release detection and download/open behavior |

Imports update the reference library only. They do not retrain, calibrate or replace the scoring engine's bundled seed registry. Continuous scheduled monitoring remains available through the existing CLI. Current assessments and full responses remain in session memory; the last 100 summaries and endpoint settings persist. API keys are excluded from local storage.

## Three-dimensional core

`NeuralCore` imports Three.js only when enabled and visible on the dashboard. The real WebGL scene uses bounded geometry, 190 neural points, nearby connections and three spatial orbits. Dragging changes its rotation. This is a labeled visual element, not an inferred model topology or a live GPU meter.

The renderer is capped at 30 fps and 1.5 device pixel ratio. Intersection and visibility observers stop animation offscreen and in background windows. ResizeObserver updates the camera and render buffer. Unmounting disposes all geometries, materials, listeners, observers and the WebGL context. Disabled effects, unsupported WebGL or context loss retain a static fingerprint.

The 3D and PDF chunks load separately. Intelligence pages also load lazily. The WebGL bundle remains roughly 133 KB gzip; Vite's default 500 KB raw chunk advisory is informational. No animation delays a control or a request.

## Input and accessibility

Ctrl K opens keyboard search; arrows navigate results, Enter opens a result, and Escape dismisses it. Alt 1/2/3 opens command center, verification and reports. Ctrl comma opens Settings. F11 toggles fullscreen. Profile context actions support right click and Shift F10, arrow navigation and Escape. Native modal dialogs provide focus containment and Escape dismissal.

RTL mirrors the rail, columns, inline spacing, alignment and directional arrows; Windows caption controls stay on their native edge. Persian display values use Persian numerals while identifiers and protocol data retain their literal representation. Both OS reduced-motion preferences and the explicit motion setting suppress ambient animation. Semantic markup, visible focus, labeled fields, sortable column headers and scrollable table regions are shared across workspaces.

## Verification

`npm run check`, `check:ui`, `check:desktop`, `npm test`, `build`, `build:ui` and `test:desktop` cover types, existing engines and desktop interactions. The Playwright suite traverses all twelve destinations in both locales at all three requested sizes, runs real adapters against a local test provider, checks database operations and exercises WebGL lifecycle and fallback. Production data never comes from that test provider automatically.

`scripts/validate-windows.ps1 -Launch` runs the checks, Windows backend tests, MSVC installer build and opens the executable. The Windows validation workflow runs on pull requests or manual dispatch; it does not publish releases. Native title-bar behavior, mixed-monitor DPI, GPU drivers and Windows snap behavior still require a real Windows test session.
