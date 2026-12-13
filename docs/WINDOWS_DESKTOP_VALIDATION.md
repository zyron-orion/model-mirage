# Windows desktop redesign — validation record

بازطراحی در نسخهٔ ابری مخزن اعمال شده است. مسیر محلی `D:\ModelMirage` در این محیط قابل دسترسی نیست. فایل نصب ویندوز با cross-compilation ساخته شده، اما اجرای بومی پنجره و نصب روی Windows هنوز تأیید نشده است. تا انجام این مرحله، این نسخه تأیید نهایی انتشار ندارد.

## Source and scope

- Upstream: `zyron-orion/model-mirage`, base commit `b43d2b932733eaa3d5ee09005c3498f25a7d8831`.
- Working branch: `codex/windows-desktop-redesign`.
- Twelve desktop destinations, including every original provider, verification, results and updates flow.
- Shared graphite/violet design system, complete RTL/LTR shell, native window controls, keyboard navigation, sortable tables, database dialogs/context actions and a lazy real Three.js core.
- Backend scoring, adapters, reports, storage contracts and Tauri proxy retained. The reference database was split into a portable core and the original Node file adapters; public Node exports are unchanged.

## Passed checks

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm run check:ui` | Passed |
| `npm run check:desktop` | Passed |
| `npm test` | 99 existing tests passed |
| `npm run build` | Passed |
| `npm run build:ui` | Passed |
| Desktop browser scenarios | 13 scenarios passed across the full suite and focused follow-up runs |
| Production assets | All 12 destinations opened in both languages, without browser execution errors |
| Requested layouts | All destinations checked at 1366×768, 1920×1080 and 2560×1440 in Persian and English |
| Compact desktop | Additional 1024×640 checks for desktop scaling |
| Data flow | Existing adapters exercised against the repository's local test provider in both languages |
| Reports | Markdown, CSV and PDF downloads; JSON clipboard output |
| Keys | Endpoint settings persisted; API keys excluded from storage and cleared on reload |
| Database | Filtering, sorting, JSON validation/export, inspection dialog and keyboard context menu |
| Graphics | Lazy mount, drag interaction, disposal on navigation, missing WebGL fallback, context loss, reduced motion and 1.5× render-buffer cap at 2× device scale |
| Window bridge | Caption controls and F11 dispatch expected Tauri IPC commands in a simulated bridge |
| Windows cross-build | Tauri release executable and x64 NSIS installer produced successfully |

Test-provider responses exist only inside the test environment. The product does not seed fabricated results or activity. Empty production workspaces show empty states.

## Windows artifact

Command used on the Linux build host, with a separately installed cross toolchain:

```sh
npm run desktop:build -- --target x86_64-pc-windows-gnu
```

Output:

```text
src-tauri/target/x86_64-pc-windows-gnu/release/modelmirage.exe
src-tauri/target/x86_64-pc-windows-gnu/release/WebView2Loader.dll
src-tauri/target/x86_64-pc-windows-gnu/release/bundle/nsis/ModelMirage_0.1.9_x64-setup.exe
```

The installer is approximately 6.4 MiB and contains the WebView2 loader. A portable GNU executable must be accompanied by `WebView2Loader.dll`. The build used Rust stable 1.100.1, LLVM MinGW 20261202, GCC 14 support archives and NSIS 3.11. These toolchains are outside the repository. No private certificate or code signing was used.

Tauri explicitly labels cross-platform bundling experimental. This is a successful cross-build, not proof of successful installation or native Windows execution. Vite reports an informational raw-chunk size advisory for the lazy Three.js renderer; it is approximately 133 KB gzip and is excluded from initial page loading.

## Remaining native validation

The selected machine runs Linux. These items are pending on an actual Windows computer:

- MSVC build and execution of Rust backend tests. The supplied PR/manual Windows workflow performs these checks; that remote workflow was not dispatched from this session.
- Installer install, launch and uninstall; WebView2 runtime handling.
- Dragging, caption minimize/maximize/restore/close, Windows snap and F11.
- Mixed-monitor DPI changes, native 100/125/150/200% scaling, GPU driver compatibility and measured native RAM/GPU usage.
- Live external providers with the owner's credentials. Existing adapter tests and a local HTTP test endpoint passed; no paid provider was contacted.

On Windows, after applying this source to your checkout, install Node 22+, Rust with the MSVC toolchain, Visual Studio C++ Build Tools and WebView2. Then run from the project root:

```powershell
powershell -File .\scripts\validate-windows.ps1 -Launch
```

This script installs locked npm dependencies, checks all three TypeScript configurations, runs existing and browser tests, runs Windows backend tests, builds an MSVC NSIS installer and optionally opens the app. It stops on any failed command. Native visual checks still need a Windows session.
