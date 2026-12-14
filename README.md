# ModelMirage

![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)
![Node: 20+](https://img.shields.io/badge/node-20%2B-green?style=flat-square)
![Protocol: OpenAI / Anthropic / Gemini](https://img.shields.io/badge/protocol-OpenAI%20%7C%20Anthropic%20%7C%20Gemini-3FE39A?style=flat-square)
![Privacy: local-first, BYOK](https://img.shields.io/badge/local--first-BYOK-3FE39A?style=flat-square)

ModelMirage is a local-first, BYOK fingerprinting tool for LLM endpoints. It checks whether an endpoint behaves like the model it claims to serve. You give it the provider's base URL, an API key, and the claimed model name. It sends a small suite of synthetic probes, records the behavioral and operational signals, and estimates which model family is most likely behind the endpoint.

There is no ModelMirage server, account, telemetry, or maintainer-owned provider key. The app talks only to the endpoint you choose, and scoring and reports stay on your machine.

> ModelMirage estimates likely families from behavior. It does not prove an exact model or version.

## Status

ModelMirage v0.2.1 uses a TypeScript core with OpenAI-compatible, native Anthropic, and native Gemini adapters behind one probe contract. It includes deterministic quick and full probe suites, a bounded stress suite, sequential fallback for normal requests (never inside fingerprint runs), Markdown/JSON/CSV/PDF reports, a local mock provider for development without an API key, a Persian/English diagnostic GUI in `ui/`, and Windows desktop apps (Tauri, 64-bit and 32-bit) built from the same frontend.

Phase 4 adds an analytical layer on top of every assessment: versioned behavioral DNA with descriptive comparison, lineage/proximity clustering, 8-engine consensus with conflict reporting, hidden-routing analysis, explainable verification records, differential comparison, open-set unknown-model handling, adaptive benchmark planning, and a scientific-metrics library. Scores remain uncalibrated experimental similarities until a labeled dataset is validated. See `docs/PHASE4.md`.

Planned next: OS credential-store integration, a labeled reference dataset with proper held-out calibration, scheduled drift monitoring, and maintained multi-family reference profiles.

## Download (Windows app)

[ModelMirage v0.2.1 for Windows](https://github.com/zyron-orion/model-mirage/releases/tag/v0.2.1) includes five redesigned illustrations across six workspaces. The DNA helix, radar, verification shield, provider stack and update cube follow the app and system motion settings.

| Windows | Installer | Portable |
| --- | --- | --- |
| 64-bit (recommended) | [Setup](https://github.com/zyron-orion/model-mirage/releases/download/v0.2.1/ModelMirage_0.2.1_x64-setup.exe) | [Portable](https://github.com/zyron-orion/model-mirage/releases/download/v0.2.1/ModelMirage-x64-portable.exe) |
| 32-bit | [Setup](https://github.com/zyron-orion/model-mirage/releases/download/v0.2.1/ModelMirage_0.2.1_x86-setup.exe) | [Portable](https://github.com/zyron-orion/model-mirage/releases/download/v0.2.1/ModelMirage-x86-portable.exe) |

Files with `-setup` install the app (Start menu shortcut and uninstall entry); files with `-portable` run directly with no installation. The portable builds require the Microsoft Edge WebView2 runtime, which ships with current Windows 10/11 builds. The 32-bit build also runs on 64-bit Windows, but prefer the 64-bit build there.

The installer is not code-signed, so Windows SmartScreen may warn on first launch (choose **More info → Run anyway**). The desktop app is the same local-first GUI: it opens no ModelMirage server connection and sends probes only to the endpoint you configure.

## Screenshots — v0.2.1

[View the five new illustrations together](docs/screenshots/prism-cards.png)

Full-page captures of all twelve workspaces, using a 1920×1080 desktop viewport. These are actual captures of the v0.2.1 web frontend, not native Windows window screenshots. Populated evidence comes from two verification runs against the repository’s deterministic **local test provider**, not a commercial model or fabricated production activity. No API key is included.

[Download all 24 full-resolution PNGs (English + Persian)](https://raw.githubusercontent.com/zyron-orion/model-mirage/main/docs/ModelMirage-v0.2.1-screenshots.zip)

### Command center

![Command center — ModelMirage v0.2.1](docs/screenshots/v0.2.1/dashboard-en.png)

<details>
<summary>فارسی — مرکز فرماندهی</summary>

![مرکز فرماندهی — ModelMirage v0.2.1](docs/screenshots/v0.2.1/dashboard-fa.png)

</details>

### Model verification

![Model verification — ModelMirage v0.2.1](docs/screenshots/v0.2.1/run-en.png)

<details>
<summary>فارسی — اعتبارسنجی مدل</summary>

![اعتبارسنجی مدل — ModelMirage v0.2.1](docs/screenshots/v0.2.1/run-fa.png)

</details>

### Fingerprint database

![Fingerprint database — ModelMirage v0.2.1](docs/screenshots/v0.2.1/database-en.png)

<details>
<summary>فارسی — پایگاه اثر انگشت</summary>

![پایگاه اثر انگشت — ModelMirage v0.2.1](docs/screenshots/v0.2.1/database-fa.png)

</details>

### Benchmark lab

![Benchmark lab — ModelMirage v0.2.1](docs/screenshots/v0.2.1/benchmark-en.png)

<details>
<summary>فارسی — آزمایشگاه بنچمارک</summary>

![آزمایشگاه بنچمارک — ModelMirage v0.2.1](docs/screenshots/v0.2.1/benchmark-fa.png)

</details>

### Provider trust

![Provider trust — ModelMirage v0.2.1](docs/screenshots/v0.2.1/trust-en.png)

<details>
<summary>فارسی — اعتماد به ارائه‌دهنده</summary>

![اعتماد به ارائه‌دهنده — ModelMirage v0.2.1](docs/screenshots/v0.2.1/trust-fa.png)

</details>

### Monitoring

![Monitoring — ModelMirage v0.2.1](docs/screenshots/v0.2.1/monitoring-en.png)

<details>
<summary>فارسی — پایش عملکرد</summary>

![پایش عملکرد — ModelMirage v0.2.1](docs/screenshots/v0.2.1/monitoring-fa.png)

</details>

### Adversarial testing

![Adversarial testing — ModelMirage v0.2.1](docs/screenshots/v0.2.1/adversarial-en.png)

<details>
<summary>فارسی — آزمون خصمانه</summary>

![آزمون خصمانه — ModelMirage v0.2.1](docs/screenshots/v0.2.1/adversarial-fa.png)

</details>

### Stress lab

![Stress lab — ModelMirage v0.2.1](docs/screenshots/v0.2.1/stress-en.png)

<details>
<summary>فارسی — آزمایشگاه استرس</summary>

![آزمایشگاه استرس — ModelMirage v0.2.1](docs/screenshots/v0.2.1/stress-fa.png)

</details>

### Results and reports

![Results and reports — ModelMirage v0.2.1](docs/screenshots/v0.2.1/results-en.png)

<details>
<summary>فارسی — نتایج و گزارش‌ها</summary>

![نتایج و گزارش‌ها — ModelMirage v0.2.1](docs/screenshots/v0.2.1/results-fa.png)

</details>

### Providers

![Providers — ModelMirage v0.2.1](docs/screenshots/v0.2.1/providers-en.png)

<details>
<summary>فارسی — ارائه‌دهندگان</summary>

![ارائه‌دهندگان — ModelMirage v0.2.1](docs/screenshots/v0.2.1/providers-fa.png)

</details>

### Settings

![Settings — ModelMirage v0.2.1](docs/screenshots/v0.2.1/settings-en.png)

<details>
<summary>فارسی — تنظیمات</summary>

![تنظیمات — ModelMirage v0.2.1](docs/screenshots/v0.2.1/settings-fa.png)

</details>

### Updates

![Updates — ModelMirage v0.2.1](docs/screenshots/v0.2.1/updates-en.png)

<details>
<summary>فارسی — به‌روزرسانی‌ها</summary>

![به‌روزرسانی‌ها — ModelMirage v0.2.1](docs/screenshots/v0.2.1/updates-fa.png)

</details>

## Why this exists

Resold and routed LLM APIs create a trust problem:

- A provider advertises a frontier model.
- The endpoint may route to a cheaper sibling, a distilled variant, or a different family.
- The returned `model` field alone is not trustworthy evidence.

ModelMirage helps developers audit an endpoint they already pay for before trusting it in production.

## Supported endpoint style in v0.1

OpenAI-compatible chat completions:

```text
POST {baseUrl}/v1/chat/completions
```

This covers many hosted providers, aggregators, Chinese provider endpoints offered in OpenAI-compatible mode, and local runtimes such as Ollama or LM Studio. Native Anthropic Messages and Google Gemini `generateContent` protocol adapters are also implemented behind the same probe contract.

Families recognized by claimed-model inference include OpenAI GPT, Anthropic Claude, Google Gemini, Alibaba Qwen, DeepSeek, Moonshot Kimi, Zhipu GLM, Meta Llama, Mistral, Cohere, xAI Grok, Amazon Nova, and unknown/other. Behavioral family scoring will expand as reference profiles are added.

## Quick start with the mock provider

Install dependencies:

```bash
npm install
```

Start the mock provider in one terminal:

```bash
npm run dev:mock
```

In another terminal, build and inspect the mock endpoint:

```bash
npm run build
node dist/src/cli.js inspect --base-url http://127.0.0.1:8787/v1 --model gpt-5 --quick
```

The mock is deterministic and needs no API key or internet access.

## Run the GUI prototype

With the mock provider running, start the Vite UI in another terminal:

```bash
npm run dev:ui
```

Open `http://127.0.0.1:5173/`. The form starts with one blank target provider: enter the base URL and claimed model of the endpoint you want to audit (for local testing you may point it at the mock provider above). The Providers page also has a known-provider preset picker (OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Qwen, Kimi, GLM, Mistral, xAI, Cohere, Groq, Together, Fireworks, SiliconFlow, Perplexity, Hugging Face, DeepInfra, Cerebras, SambaNova) that pre-fills the label, base URL, and protocol from `src/reference/providerPresets.ts`. Presets never carry an API key or a claimed model; you enter both.

The GUI can add, reorder, and remove OpenAI-compatible providers, test connections, and run quick or full fingerprint suites per provider. Fallback routing has its own test, separate from a fingerprint run. Results show family similarity, evidence, raw probe answers, and a provider comparison. Exports are Markdown, CSV, and PDF, and the JSON report can be copied to the clipboard.

It defaults to Persian with the bundled Shabnam font and an RTL layout, and switches to English from the header. Endpoint configuration (base URL, model id, label, protocol) is saved in this browser's `localStorage` so a reload does not wipe the target; API keys are never written to storage and must be re-entered after a reload. Run results stay in memory for the session, with a compact snapshot kept for drift comparison. The planned desktop build will move key storage to the operating-system credential store. See `DESIGN.md` for the visual direction.

### Updates

The GUI includes a one-click manual update check in the header and Updates panel. End users do not enter a repository: the official `zyron-orion/model-mirage` slug is built into the app through `GITHUB_REPOSITORY` in `src/version.ts` and can be overridden at build time with `VITE_MODEL_MIRAGE_REPOSITORY`. On click, the browser requests only `https://api.github.com/repos/zyron-orion/model-mirage/releases/latest`; no check runs automatically on startup. If a newer release exists, the panel shows the current and latest versions and links to the matching release asset when available, plus the release page. For a packaged desktop build, this can later be replaced by signed in-app updates that download and install without opening the browser.

## Inspect a real or local endpoint

Prefer passing the key through an environment variable rather than a CLI flag:

```bash
export MODEL_MIRAGE_API_KEY="your-target-provider-key"
node dist/src/cli.js inspect \
  --base-url https://provider.example/v1 \
  --model claimed-model-name \
  --full \
  --output report.md
```

For a local Ollama endpoint, an API key is usually unnecessary:

```bash
node dist/src/cli.js inspect \
  --base-url http://127.0.0.1:11434/v1 \
  --model llama3.1 \
  --quick
```

For multiple providers, create a local ignored config file:

```json
{
  "providers": [
    {
      "id": "primary",
      "label": "Provider A",
      "baseUrl": "https://provider-a.example/v1",
      "model": "claimed-model",
      "apiKey": "replace-with-a-local-secret"
    },
    {
      "id": "backup",
      "label": "Provider B",
      "baseUrl": "https://provider-b.example/v1",
      "model": "claimed-model",
      "apiKey": "replace-with-a-local-secret"
    }
  ]
}
```

Run it with:

```bash
node dist/src/cli.js inspect --config providers.local.json --full --json
```

`providers.local.json` is ignored by Git. See `SECURITY.md` before storing real keys.

## Fingerprint mode vs fallback mode

ModelMirage separates two behaviors:

- **Fingerprint mode:** tests each provider separately. Fallback is disabled so evidence cannot leak from one provider into another provider's score.
- **Fallback mode (core API):** tries providers sequentially and falls back on quota, rate-limit, billing, server, timeout, or network errors. Every attempt records which provider answered.

## Output

Reports include:

- claimed family inferred from the model name,
- ranked likely families with similarity scores,
- verdict (`consistent`, `mixed`, `inconsistent`, or `inconclusive`),
- confidence,
- evidence snippets,
- per-probe latency, raw model field, status, and answer preview.

The percentage is a heuristic estimate, not proof.

## Security model

- No ModelMirage backend, account, analytics, or telemetry.
- The API key is sent only to the base URL entered by the user.
- For cloud endpoints, probes necessarily travel to that provider; probe prompts are synthetic and contain no user documents.
- For localhost endpoints, the whole flow stays on your machine.
- Common secret patterns are redacted from errors and reports.
- Only enter a key for an endpoint you trust. A malicious base URL can receive whatever key you give it.

See `SECURITY.md` and `docs/ARCHITECTURE.md`. For maintainers, see `docs/RELEASING.md`.

## Development

```bash
npm install
npm run check
npm test
npm run build
```

## Roadmap

- Package the Vite GUI as a Tauri desktop app with provider management, progress, comparisons, and fallback logs.
- OS credential-store key storage.
- Collected, labeled reference fingerprints for US, Chinese, and open-weight model families, with held-out calibration.
- Scheduled drift monitoring on stored endpoints.
- Persistent evidence/run database beyond per-run local files.

## License

MIT. See `LICENSE`.
