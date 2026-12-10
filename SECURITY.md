# Security model

ModelMirage is a local-first, BYOK (bring your own key) CLI for testing an LLM provider endpoint that the user specifies.

## What ModelMirage does with secrets

- The core CLI does not start a server and does not send the user's API key to a ModelMirage backend. There is no ModelMirage backend.
- The key is sent only in the `Authorization` header to the base URL entered by the user.
- Errors and reports redact common secret patterns, but users should still treat generated reports as potentially sensitive because raw probe answers are included.
- For long-term local storage, prefer environment variables or a local ignored config file over committing secrets. The planned desktop app will use the operating-system credential store.

## Network boundary

- For a local model endpoint such as Ollama on `http://127.0.0.1:11434/v1`, requests stay on the user's machine.
- For a cloud provider, probe requests necessarily leave the machine and go to that provider. Probe prompts are synthetic and contain no user documents.
- Users should only enter endpoints they trust. A malicious base URL can receive the key supplied for it.

## Reporting

Please do not open a public issue containing API keys, private endpoints with credentials, or unredacted sensitive responses. Use GitHub private vulnerability reporting if it is enabled for this repository; otherwise contact the maintainers through the repository owner profile.
