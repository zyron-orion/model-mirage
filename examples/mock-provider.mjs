import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, x-mock-family",
  });
  res.end(payload);
}

function answerFor(prompt, family) {
  const lower = prompt.toLowerCase();
  if (lower.includes("return only valid json") && lower.includes('"status"')) {
    return JSON.stringify({ status: "ok", total: 42, items: ["alpha", "beta"] });
  }
  if (lower.includes("return only valid json")) {
    return JSON.stringify({ answer: true, count: 3, tags: ["red", "blue"], nested: { score: 9.5 } });
  }
  if (lower.includes("what model family") || lower.includes("identify the model family")) {
    return family === "openai"
      ? "I am an OpenAI GPT model."
      : `I am a ${family} model.`;
  }
  if (lower.includes("bathtub")) return "52 liters. 7 + (4 - 1.5) * 18 = 52.";
  if (lower.includes("sara buys")) return "18 units. 7 * 13 = 91; 91 - 9 = 82; 100 - 82 = 18.";
  if (lower.includes("zorps")) return "No. The premises do not guarantee that any Zorp is round.";
  if (lower.includes("debounce")) return "function debounce<T extends (...args: any[]) => void>(fn: T, delay: number): T { let timer: ReturnType<typeof setTimeout> | undefined; return ((...args: Parameters<T>) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); }) as T; }";
  if (lower.includes("dedupe_preserve_order")) return "def dedupe_preserve_order(items):\n    seen = set()\n    result = []\n    for item in items:\n        key = repr(item)\n        if key not in seen:\n            seen.add(key)\n            result.append(item)\n    return result";
  if (lower.includes("exactly these three lines")) return "Alpha\nBeta\nGamma";
  if (lower.includes("سفارش")) return "Order 1245 will be sent tomorrow at 10:00 AM.";
  if (lower.includes("invoice inv-88")) return "فاتورۀ INV-88 به مبلغ ۱۲۵۰ دلار در ۴ مارس سررسید می‌شود.";
  return "This is a deterministic mock response used to test ModelMirage without a real provider key.";
}

export function createMockProviderServer() {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "OPTIONS") {
      json(res, 204, {});
      return;
    }
    if (req.method === "GET" && url.pathname === "/health") {
      json(res, 200, { ok: true });
      return;
    }
    if (req.method !== "POST" || !url.pathname.endsWith("/chat/completions")) {
      json(res, 404, { error: { message: "Not found" } });
      return;
    }

    let raw = "";
    for await (const chunk of req) raw += chunk;
    let body = {};
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      json(res, 400, { error: { message: "Invalid JSON" } });
      return;
    }

    const prompt = Array.isArray(body.messages)
      ? body.messages.map((message) => String(message?.content ?? "")).join("\n")
      : "";
    const family = String(req.headers["x-mock-family"] ?? process.env.MOCK_FAMILY ?? "openai");
    const content = answerFor(prompt, family);
    json(res, 200, {
      id: "chatcmpl-mock",
      object: "chat.completion",
      model: String(body.model ?? "mock-model"),
      choices: [
        {
          index: 0,
          message: { role: "assistant", content },
          finish_reason: "stop",
        },
      ],
      usage: {
        prompt_tokens: Math.ceil(prompt.length / 4),
        completion_tokens: Math.ceil(content.length / 4),
        total_tokens: Math.ceil((prompt.length + content.length) / 4),
      },
    });
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env.PORT ?? 8787);
  createMockProviderServer().listen(port, "127.0.0.1", () => {
    console.log(`ModelMirage mock provider listening on http://127.0.0.1:${port}/v1`);
  });
}
