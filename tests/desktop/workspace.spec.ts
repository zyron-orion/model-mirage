import { test, expect } from "@playwright/test";
import { NAVIGATION } from "../../ui/navigation";

for (const locale of ["en", "fa"] as const) {
  for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]]) {
    test(`${locale} desktop pages at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width: width!, height: height! });
      await page.addInitScript(language => {
        localStorage.setItem("modelmirage-lang", language);
        localStorage.setItem("modelmirage-desktop", JSON.stringify({ effects: false, motion: false }));
      }, locale);
      const failures: string[] = [];
      page.on("pageerror", error => failures.push(error.message));
      await page.goto("/");
      for (const item of NAVIGATION) {
        await page.locator(`.rail-nav a[href="#${item.key}"]`).click();
        await expect(page.locator(".app")).toHaveAttribute("data-section", item.key);
        await expect(page.locator("main h1")).toHaveCount(1);
        await expect(page.locator("main h1")).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("dir", locale === "fa" ? "rtl" : "ltr");
        await expect(page.locator(".rail-item[aria-current=page]")).toHaveCount(1);
        const geometry = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, main: document.querySelector("main")!.getBoundingClientRect().toJSON(), rail: document.querySelector(".rail")!.getBoundingClientRect().toJSON() }));
        expect(geometry.scroll, `${item.key}: unexpected horizontal overflow`).toBeLessThanOrEqual(geometry.width);
        expect(geometry.main.left).toBeGreaterThanOrEqual(0);
        expect(geometry.main.right).toBeLessThanOrEqual(width!);
        if (locale === "fa") expect(geometry.main.right).toBeLessThanOrEqual(geometry.rail.left + 1);
        else expect(geometry.main.left).toBeGreaterThanOrEqual(geometry.rail.right - 1);
      }
      expect(failures).toEqual([]);
    });
  }
}

test("search, history navigation and local appearance preferences", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("modelmirage-lang", "en"));
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.getByRole("combobox").fill("benchmark");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#benchmark$/);
  await page.keyboard.press("Alt+1");
  await expect(page).toHaveURL(/#dashboard$/);
  await page.goBack();
  await expect(page.locator(".app")).toHaveAttribute("data-section", "benchmark");
  await page.keyboard.press("Control+,");
  await page.getByRole("switch", { name: /Interactive 3D core/ }).uncheck();
  await page.getByRole("switch", { name: /Ambient motion/ }).uncheck();
  await page.reload();
  await expect(page.getByRole("switch", { name: /Interactive 3D core/ })).not.toBeChecked();
  await page.locator('.rail-nav a[href="#dashboard"]').click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator(".app")).toHaveAttribute("data-motion", "reduced");
});

test("database validates imports, sorts, inspects, exports and opens a keyboard context menu", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("modelmirage-lang", "en"));
  await page.goto("/#database");
  await expect(page.locator("tbody tr")).toHaveCount(16);
  await page.getByRole("columnheader", { name: "Model" }).getByRole("button").click();
  await expect(page.locator("th").first()).toHaveAttribute("aria-sort", "ascending");
  await page.getByPlaceholder("Search models, providers or aliases…").fill("OpenAI");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: /OpenAI GPT/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("seed-unvalidated");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: /OpenAI GPT/ }).focus();
  await page.keyboard.press("Shift+F10");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  expect((await download).suggestedFilename()).toBe("modelmirage-fingerprints.json");
  await page.locator('input[type="file"]').setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"schemaVersion":99,"profiles":[]}') });
  await expect(page.getByRole("status")).toContainText("Unsupported fingerprint database");
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("WebGL is lazy, interactive, released on navigation, and degrades without WebGL", async ({ page, browser }) => {
  await page.addInitScript(() => localStorage.setItem("modelmirage-lang", "en"));
  await page.goto("/#settings");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.locator('.rail-nav a[href="#dashboard"]').click();
  await expect(page.locator(".neural-core")).toHaveClass(/is-ready/);
  await expect(page.locator("canvas")).toHaveCount(1);
  const bounds = await page.locator(".core-canvas").boundingBox();
  await page.mouse.move(bounds!.x + 80, bounds!.y + 80);
  await page.mouse.down(); await page.mouse.move(bounds!.x + 160, bounds!.y + 120); await page.mouse.up();
  await page.locator("canvas").dispatchEvent("webglcontextlost");
  await expect(page.locator(".core-fallback")).toHaveCSS("opacity", "1");
  await page.locator('.rail-nav a[href="#settings"]').click();
  await expect(page.locator("canvas")).toHaveCount(0);
  const context = await browser.newContext();
  const fallback = await context.newPage();
  await fallback.addInitScript(() => { const getContext = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) { if (type.startsWith("webgl")) return null; return getContext.apply(this, [type, ...args] as never); } as typeof getContext; });
  await fallback.goto("http://127.0.0.1:3000");
  await expect(fallback.locator(".core-fallback")).toHaveCSS("opacity", "1");
  await expect(fallback.locator("main h1")).toBeVisible();
  await context.close();
});

for (const locale of ["en", "fa"] as const) {
  test(`${locale}: real adapter against local test provider feeds all analysis pages`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(language => {
      localStorage.setItem("modelmirage-lang", language);
      localStorage.setItem("modelmirage-providers", JSON.stringify([{ id: "desktop-test", label: "Local test endpoint", model: "gpt-test", baseUrl: "http://127.0.0.1:8787/v1", protocol: "openai-compatible" }]));
    }, locale);
    await page.goto("/#providers");
    await page.locator('input[id="desktop-test-key"]').fill("test-session-key");
    await page.locator('.rail-nav a[href="#run"]').click();
    await page.locator('input[name="probe-mode"]').first().check();
    await page.locator("#rounds").selectOption("2");
    await page.getByRole("button", { name: locale === "en" ? "Run fingerprint" : "اجرای تست مدل", exact: true }).click();
    await expect(page.locator(".app")).toHaveAttribute("data-section", "results");
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("modelmirage-run-history")!));
    expect(stored).toHaveLength(1);
    expect(stored[0].successfulProbes).toBe(16);
    expect(await page.evaluate(() => localStorage.getItem("modelmirage-providers"))).not.toContain("test-session-key");
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: locale === "en" ? "Copy JSON" : "کپی JSON", exact: true }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(copied)[0].executions).toHaveLength(16);
    for (const [label, extension] of [[locale === "en" ? "Export Markdown" : "خروجی Markdown", ".md"], [locale === "en" ? "Export CSV" : "خروجی CSV", ".csv"], [locale === "en" ? "Export PDF" : "خروجی PDF", ".pdf"]]) {
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: label, exact: true }).click();
      expect((await download).suggestedFilename()).toContain(extension);
    }
    await page.locator('.rail-nav a[href="#benchmark"]').click();
    await expect(page.locator("tbody")).toContainText("Local test endpoint");
    await page.locator('.rail-nav a[href="#trust"]').click();
    await expect(page.locator(".trust-component")).toHaveCount(5);
    await page.locator('.rail-nav a[href="#adversarial"]').click();
    expect(await page.locator("tbody tr").count()).toBeGreaterThan(0);
    await page.locator('.rail-nav a[href="#monitoring"]').click();
    await expect(page.locator(".probe-stream > div")).toHaveCount(16);
    await page.locator('.rail-nav a[href="#stress"]').click();
    await expect(page.locator('input[name="probe-mode"]').nth(2)).toBeChecked();
    await expect(page.locator(".probe-chip")).toHaveCount(12);
    await page.reload();
    await expect(page.locator('input[name="probe-mode"]').nth(2)).toBeChecked();
    await page.locator('.rail-nav a[href="#providers"]').click();
    await expect(page.locator('input[id="desktop-test-key"]')).toHaveValue("");
  });
}

test("native caption controls dispatch Tauri window commands", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("modelmirage-lang", "en");
    const host = window as unknown as Record<string, unknown>;
    const calls: string[] = [];
    host.isTauri = true;
    host.__captionCalls = calls;
    host.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    host.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" } },
      transformCallback: () => 1,
      unregisterCallback() {},
      invoke: async (command: string) => { calls.push(command); return command === "plugin:event|listen" ? 1 : false; },
    };
  });
  await page.goto("/#settings");
  await page.getByRole("button", { name: "Minimize", exact: true }).click();
  await page.getByRole("button", { name: "Maximize", exact: true }).click();
  await page.keyboard.press("F11");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const calls = await page.evaluate(() => (window as unknown as { __captionCalls: string[] }).__captionCalls);
  expect(calls).toEqual(expect.arrayContaining(["plugin:window|minimize", "plugin:window|toggle_maximize", "plugin:window|is_fullscreen", "plugin:window|set_fullscreen", "plugin:window|close"]));
  await expect(page.locator(".window-drag")).toHaveAttribute("data-tauri-drag-region", "true");
});

test("WebGL buffer respects high DPI budget and reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ deviceScaleFactor: 2, reducedMotion: "reduce", viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3000");
  await expect(page.locator(".neural-core")).toHaveClass(/is-ready/);
  await expect(page.locator(".app")).toHaveAttribute("data-motion", "reduced");
  const ratio = await page.locator("canvas").evaluate(canvas => (canvas as HTMLCanvasElement).width / canvas.getBoundingClientRect().width);
  expect(ratio).toBeLessThanOrEqual(1.5);
  expect(ratio).toBeGreaterThan(1.4);
  await context.close();
});
