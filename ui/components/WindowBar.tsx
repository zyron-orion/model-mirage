import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Locale } from "../navigation";

export async function toggleFullscreen(): Promise<void> {
  if (isTauri()) {
    const win = getCurrentWindow();
    await win.setFullscreen(!(await win.isFullscreen()));
  } else if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}

export function WindowBar({ locale }: { locale: Locale }) {
  const native = isTauri();
  const [maximized, setMaximized] = useState(false);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    if (!native) return;
    const win = getCurrentWindow();
    let disposed = false;
    let cleanup: (() => void) | undefined;
    const update = () => { void win.isMaximized().then(value => { if (!disposed) setMaximized(value); }).catch(() => {}); };
    update();
    void win.onResized(update).then(unlisten => { if (disposed) unlisten(); else cleanup = unlisten; }).catch(() => {});
    return () => { disposed = true; cleanup?.(); };
  }, [native]);
  const act = (action: "minimize" | "toggleMaximize" | "close") => {
    void getCurrentWindow()[action]().catch(() => setFailure(locale === "fa" ? "کنترل پنجره در دسترس نیست" : "Window control unavailable"));
  };
  return <div className="window-bar" dir="ltr">
    <div className="window-drag" data-tauri-drag-region>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V6l9 9 9-9v12M7 18v-5m10 5v-5" /></svg>
      <span data-tauri-drag-region>MODELMIRAGE</span><span className="window-divider" />
      <span className="window-caption" data-tauri-drag-region>{locale === "fa" ? "فضای تحلیل هوش مصنوعی" : "AI intelligence workspace"}</span>
    </div>
    {failure ? <span role="alert">{failure}</span> : null}
    <span className="window-runtime">{native ? "WINDOWS DESKTOP" : "DESKTOP PREVIEW"}</span>
    {native ? <div className="window-controls">
      <button type="button" onClick={() => act("minimize")} aria-label={locale === "fa" ? "کوچک کردن" : "Minimize"} title={locale === "fa" ? "کوچک کردن" : "Minimize"}><svg viewBox="0 0 16 16"><path d="M3 8h10" /></svg></button>
      <button type="button" onClick={() => act("toggleMaximize")} aria-label={locale === "fa" ? "تغییر اندازه پنجره" : maximized ? "Restore" : "Maximize"} title={locale === "fa" ? "تغییر اندازه پنجره" : maximized ? "Restore" : "Maximize"}><svg viewBox="0 0 16 16">{maximized ? <path d="M5 3h8v8M3 5h8v8H3Z" /> : <path d="M3 3h10v10H3Z" />}</svg></button>
      <button type="button" className="window-close" onClick={() => act("close")} aria-label={locale === "fa" ? "بستن" : "Close"} title={locale === "fa" ? "بستن" : "Close"}><svg viewBox="0 0 16 16"><path d="m3 3 10 10M13 3 3 13" /></svg></button>
    </div> : null}
  </div>;
}
