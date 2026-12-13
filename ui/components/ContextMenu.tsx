import { useEffect, useRef } from "react";

export function ContextMenu({ x, y, label, actions, onClose }: { x: number; y: number; label: string; actions: { label: string; run: () => void }[]; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    element.style.left = `${Math.max(8, Math.min(x, window.innerWidth - bounds.width - 8))}px`;
    element.style.top = `${Math.max(40, Math.min(y, window.innerHeight - bounds.height - 8))}px`;
    element.querySelector<HTMLButtonElement>("button")?.focus();
    const outside = (event: PointerEvent) => { if (!element.contains(event.target as Node)) onClose(); };
    const close = () => onClose();
    document.addEventListener("pointerdown", outside);
    window.addEventListener("blur", close);
    window.addEventListener("scroll", close, true);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("blur", close); window.removeEventListener("scroll", close, true); };
  }, [x, y, onClose]);
  return <div ref={menu} className="desktop-context" style={{ left: x, top: y }} role="menu" aria-label={label} onKeyDown={event => {
    if (event.key === "Escape" || event.key === "Tab") { event.preventDefault(); onClose(); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const buttons = Array.from(menu.current!.querySelectorAll<HTMLButtonElement>("button"));
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    }
  }}>{actions.map(action => <button key={action.label} type="button" role="menuitem" onClick={() => { action.run(); onClose(); }}>{action.label}</button>)}</div>;
}
