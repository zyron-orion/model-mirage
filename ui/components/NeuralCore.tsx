import { useEffect, useRef, useState } from "react";
import { FingerprintIcon } from "./Icons";

/** Three is fetched only for the mounted dashboard and a visible, enabled scene. */
export function NeuralCore({ enabled, motion, locale }: { enabled: boolean; motion: boolean; locale: "en" | "fa" }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const element = host.current;
    if (!element || !enabled) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(entries => {
      if (!entries[0]?.isIntersecting) return;
      observer.disconnect();
      void import("./coreRenderer").then(({ mountCore }) => {
        if (disposed) return;
        stop = mountCore(element, motion, () => { if (!disposed) setReady(false); });
        setReady(true);
      }).catch(() => { /* The accessible static fingerprint remains visible. */ });
    });
    observer.observe(element);
    return () => { disposed = true; observer.disconnect(); stop?.(); setReady(false); };
  }, [enabled, motion]);
  return <div className={`neural-core${ready ? " is-ready" : ""}`}>
    <div className="core-grid" />
    <div ref={host} className="core-canvas" aria-hidden="true" />
    <div className="core-fallback" aria-hidden="true"><FingerprintIcon /></div>
    <span className="core-coordinate mono" dir="ltr">MM / NEURAL SIGNATURE</span>
    <span className="core-label">{ready ? (locale === "fa" ? "هستهٔ بصری · برای چرخش بکشید" : "Visual core · drag to orbit") : (locale === "fa" ? "هستهٔ بصری · نمای ثابت" : "Visual core · static view")}</span>
  </div>;
}
