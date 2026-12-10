# ModelMirage

**Is your API provider really serving the model it claims?**

ModelMirage is a local-first, BYOK fingerprinting tool for LLM provider endpoints. You give it a target provider's base URL, API key, and claimed model name. It sends a small suite of synthetic probes, records the behavioral and operational signals locally, and estimates which model family is most likely behind the endpoint.

There is no ModelMirage server, account, telemetry, or maintainer-owned provider key. The app runs on your machine, talks only to the endpoint you choose, and keeps scoring and reports local.

> ModelMirage estimates likely families from behavior. It does not prove an exact model or version.

## Status

v0.1.0 project starter: TypeScript core, OpenAI-compatible client, deterministic quick/full probe suites, sequential fallback for normal requests, Markdown/JSON reports, a local mock provider for demos without a real API key, and a neon diagnostic GUI prototype in `ui/`.

Planned next: package the same frontend as a Tauri desktop app, OS credential-store integration, native Anthropic/Gemini adapters, and maintained multi-family reference profiles.

## Why this exists

Resold and routed LLM APIs make a simple trust problem:

- A provider advertises a frontier model.
- The endpoint may route to a cheaper sibling, a distilled variant, or a different family.
- The returned `model` field alone is not trustworthy evidence.

ModelMirage helps developers audit an endpoint they already pay for before trusting it in production.

## Supported endpoint style in v0.1

OpenAI-compatible chat completions:

```text
POST {baseUrl}/v1/chat/completions
```

This covers many hosted providers, aggregators, Chinese provider endpoints offered in OpenAI-compatible mode, and local runtimes such as Ollama or LM Studio. Native Anthropic and Gemini protocol adapters are roadmap items.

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

Open `http://127.0.0.1:5173/`. The default target is the local mock at `http://127.0.0.1:8787/v1` with claimed model `gpt-5`, so the full flow can be tried without a real API key.

The GUI can add, reorder, and remove OpenAI-compatible providers; test connections; run quick or full fingerprint suites per provider; test fallback routing separately; compare family probabilities; inspect evidence and raw probe answers; and export Markdown or copy JSON. It defaults to Persian with the bundled Shabnam font and an RTL layout, and can switch to English from the header. In this browser prototype, API keys stay in tab memory and are sent only to the Base URL entered by the user. The planned desktop build will move key storage to the operating-system credential store. See `DESIGN.md` for the visual direction.

### Updates

The GUI includes a one-click manual update check in the header and Updates panel. End users do not enter a repository: the official `owner/model-mirage` slug is built into the app through `GITHUB_REPOSITORY` in `src/version.ts` or the `VITE_MODEL_MIRAGE_REPOSITORY` build environment variable. The placeholder must be replaced once with the real slug before a public release. On click, the browser requests only `https://api.github.com/repos/{owner}/{repo}/releases/latest`; no check runs automatically on startup. If a newer release exists, the panel shows the current and latest versions and links to the matching release asset when available, plus the release page. For a packaged desktop build, this can later be replaced by signed in-app updates that download and install without opening the browser.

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

ModelMirage deliberately separates two behaviors:

- **Fingerprint mode:** tests each provider separately. Fallback is disabled so evidence cannot leak from one provider into another provider's score.
- **Fallback mode (core API):** tries providers sequentially and falls back on quota, rate-limit, billing, server, timeout, or network errors. Every attempt records which provider answered.

## Output

Reports include:

- claimed family inferred from the model name,
- ranked likely families with probabilities,
- verdict (`consistent`, `mixed`, `inconsistent`, or `inconclusive`),
- confidence,
- evidence snippets,
- per-probe latency, raw model field, status, and answer preview.

The percentage is a transparent heuristic estimate, not proof.

## Security model

- No ModelMirage backend, account, analytics, or telemetry.
- The API key is sent only to the base URL entered by the user.
- For cloud endpoints, probes necessarily travel to that provider; probe prompts are synthetic and contain no user documents.
- For localhost endpoints, the whole flow stays on your machine.
- Common secret patterns are redacted from errors and reports.
- Only enter a key for an endpoint you trust. A malicious base URL can receive whatever key you give it.

See `SECURITY.md` and `docs/ARCHITECTURE.md`.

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
- Native Anthropic and Gemini adapters.
- Maintained reference fingerprints for US, Chinese, and open-weight model families.
- Repeat-run consistency and drift reports.
- HTML/PDF report export.

## License

MIT. See `LICENSE`.
