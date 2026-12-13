import type { ReactElement, ReactNode } from "react";

type PageTone = "blue" | "violet" | "green";
type StatTone = "blue" | "green" | "orange" | "cyan";

/**
 * Page hero for every non-dashboard page: same footprint, gradient rule and
 * primary action as the dashboard hero, with one bespoke scene per page.
 */
export function PageHero({
  tone,
  icon,
  kicker,
  titleId,
  title,
  lead,
  art,
  children,
}: {
  tone: PageTone;
  icon: ReactElement;
  kicker: string;
  titleId: string;
  title: string;
  lead: string;
  art: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`pg-hero tone-${tone}`}>
      <div className="pg-hero-copy">
        <p className="pg-kicker">
          {icon}
          <span>{kicker}</span>
        </p>
        <h1 id={titleId}>{title}</h1>
        <p className="pg-lead">{lead}</p>
        {children ? <div className="pg-hero-actions">{children}</div> : null}
      </div>
      <div className="pg-hero-art">{art}</div>
    </div>
  );
}

/**
 * One metric tile. Reuses the dashboard's `ref-stat` card so both read as the
 * same component; `ratio` adds a real progress line (never a decorative one).
 */
export function PageStat({
  tone = "blue",
  icon,
  label,
  value,
  note,
  noteTone,
  ratio,
  mono = false,
}: {
  tone?: StatTone;
  icon: ReactElement;
  label: string;
  value: string;
  note: string;
  noteTone?: "good" | "bad";
  ratio?: number;
  mono?: boolean;
}) {
  const bounded = ratio === undefined ? undefined : Math.max(0, Math.min(1, ratio));
  return (
    <article className={`ref-card ref-stat pg-stat ${tone}${mono ? " mono-value" : ""}`}>
      <span className="ref-stat-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="ref-stat-copy">
        <p>{label}</p>
        <strong dir={mono ? "ltr" : undefined}>{value}</strong>
      </div>
      <span className={`ref-trend${noteTone ? ` ${noteTone}` : ""}`}>{note}</span>
      {bounded !== undefined ? (
        <span className="pg-stat-bar" aria-hidden="true">
          <span style={{ width: `${Math.round(bounded * 100)}%` }} />
        </span>
      ) : null}
    </article>
  );
}
