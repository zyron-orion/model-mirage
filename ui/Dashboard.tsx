import type { RunSnapshot } from "../src/fingerprint/drift";
import { familyLabel } from "../src/fingerprint/family";
import { REFERENCE_PROFILES } from "../src/reference/profiles";
import type { ProviderAssessment, ProviderConfig } from "../src/types";
import { APP_VERSION } from "../src/version";
import { NeuralCore } from "./components/NeuralCore";
import {
  ActivityModelBadge,
  MiniSparkline,
  NeonFingerprint,
} from "./components/Visuals";
import {
  ActivityPulseIcon,
  ArrowRightIcon,
  BoxCubeIcon,
  DatabaseIcon,
  FingerprintIcon,
  HistoryClockIcon,
  PlaySolidIcon,
  RadarIcon,
  ScaleIcon,
  ServerStackIcon,
  ShieldCheckIcon,
} from "./components/Icons";

type Locale = "fa" | "en";
type DashboardSection = "run" | "results" | "providers" | "updates";

interface DashboardProps {
  effects: boolean;
  motion: boolean;
  isRunning: boolean;
  providers: ProviderConfig[];
  history: RunSnapshot[];
  assessments: ProviderAssessment[];
  selected?: ProviderAssessment;
  connectedCount: number;
  locale: Locale;
  onNavigate: (section: DashboardSection) => void;
  onCheckUpdates: () => void;
}

const LABELS = {
  en: {
    welcomePrefix: "See beyond",
    welcomeAccent: "the model.",
    heroSubtitle: "Verify identity. Understand behavior.",
    heroBody: "Turn black-box endpoints into inspectable evidence. Your intelligence workspace, entirely on your machine.",
    startAnalysis: "Start New Analysis",
    systemStatus: "System status",
    operational: "Local workspace ready",
    providers: "Providers",
    models: "Reference models",
    analysesToday: "Stored analyses",
    uptime: "Scoring mode",
    uptimeValue: "Experimental",
    statAnalyses: "Stored analyses",
    statIdentified: "Likely identified",
    statUnknown: "Unknown models",
    statLatency: "Avg. response time",
    noData: "No run yet",
    configured: "configured",
    connected: "connected",
    quickTitle: "Quick Analysis",
    quickBody: "Run the selected probe suite against your configured providers.",
    primaryProvider: "Primary target",
    noProviderModel: "No claimed model configured",
    startRun: "Run fingerprint",
    recentTitle: "Recent Activity",
    viewAll: "View all",
    noRecent: "No completed run is stored in this workspace yet.",
    statusStrong: "Strong match",
    statusLikely: "Likely match",
    statusPartial: "Partial",
    statusMismatch: "Mismatch",
    statusUnknown: "Unknown",
    statusInconclusive: "Inconclusive",
    dnaTitle: "Model DNA",
    dnaEmpty: "Run a fingerprint to build the behavioral profile.",
    viewDetails: "View details",
    claimedModel: "Claimed model",
    likelyFamily: "Likely family",
    evidenceQuality: "Evidence quality",
    toolsTitle: "Featured Tools",
    toolsBody: "Direct routes to the existing workspace tools.",
    toolRunTitle: "Run Test",
    toolRunBody: "Execute the probe suite",
    toolProvidersTitle: "Providers",
    toolProvidersBody: "Configure endpoints and keys",
    toolResultsTitle: "Evidence Center",
    toolResultsBody: "Review scores and findings",
    toolUpdatesTitle: "Updates",
    toolUpdatesBody: "Check the latest release",
    upgradeTitle: "Check for a new version",
    upgradeBody: "Current version",
    upgradeButton: "Check updates",
  },
  fa: {
    welcomePrefix: "فراتر از نام،",
    welcomeAccent: "هویت مدل.",
    heroSubtitle: "اعتبارسنجی هویت؛ شناخت رفتار.",
    heroBody: "سرویس‌های ناشناخته را به شواهد قابل بررسی تبدیل کنید؛ در فضای تحلیل اختصاصی، روی دستگاه خودتان.",
    startAnalysis: "شروع تحلیل جدید",
    systemStatus: "وضعیت سیستم",
    operational: "محیط لوکال آماده است",
    providers: "پروایدرها",
    models: "مدل‌های مرجع",
    analysesToday: "تحلیل‌های ذخیره‌شده",
    uptime: "حالت امتیازدهی",
    uptimeValue: "آزمایشی",
    statAnalyses: "تحلیل‌های ذخیره‌شده",
    statIdentified: "شناسایی محتمل",
    statUnknown: "مدل‌های ناشناخته",
    statLatency: "میانگین زمان پاسخ",
    noData: "هنوز اجرا نشده",
    configured: "تنظیم‌شده",
    connected: "متصل",
    quickTitle: "تحلیل سریع",
    quickBody: "مجموعه تست انتخاب‌شده را روی پروایدرهای تنظیم‌شده اجرا کن.",
    primaryProvider: "هدف اصلی",
    noProviderModel: "مدل ادعایی تنظیم نشده است",
    startRun: "اجرای تست مدل",
    recentTitle: "فعالیت‌های اخیر",
    viewAll: "مشاهده همه",
    noRecent: "هنوز اجرای کاملی در این فضای کاری ذخیره نشده است.",
    statusStrong: "تطابق قوی",
    statusLikely: "تطابق محتمل",
    statusPartial: "نسبی",
    statusMismatch: "ناسازگار",
    statusUnknown: "ناشناخته",
    statusInconclusive: "نامشخص",
    dnaTitle: "DNA مدل",
    dnaEmpty: "برای ساخت پروفایل رفتاری، یک تست کامل اجرا کن.",
    viewDetails: "مشاهده جزئیات",
    claimedModel: "مدل ادعایی",
    likelyFamily: "خانواده محتمل",
    evidenceQuality: "کیفیت شواهد",
    toolsTitle: "ابزارهای ویژه",
    toolsBody: "دسترسی مستقیم به بخش‌های موجود برنامه.",
    toolRunTitle: "اجرای تست",
    toolRunBody: "اجرای مجموعه تست‌ها",
    toolProvidersTitle: "پروایدرها",
    toolProvidersBody: "تنظیم Endpoint و کلید",
    toolResultsTitle: "مرکز شواهد",
    toolResultsBody: "بازبینی امتیازها و یافته‌ها",
    toolUpdatesTitle: "به‌روزرسانی‌ها",
    toolUpdatesBody: "بررسی آخرین انتشار",
    upgradeTitle: "نسخه جدید را بررسی کن",
    upgradeBody: "نسخه فعلی",
    upgradeButton: "بررسی آپدیت",
  },
} as const;

function formatNumber(locale: Locale, value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits,
  }).format(value);
}

function formatPercent(locale: Locale, value: number): string {
  return formatNumber(locale, value, 0) + (locale === "fa" ? "٪" : "%");
}

function statusLabel(status: RunSnapshot["status"] | ProviderAssessment["status"], locale: Locale): string {
  const labels = LABELS[locale];
  switch (status) {
    case "strong-match":
      return labels.statusStrong;
    case "likely-match":
      return labels.statusLikely;
    case "partial-match":
      return labels.statusPartial;
    case "mismatch-detected":
      return labels.statusMismatch;
    case "unknown-model":
      return labels.statusUnknown;
    default:
      return labels.statusInconclusive;
  }
}

function badgeKind(snapshot: RunSnapshot): "claude" | "llama" | "gpt" | "gemini" {
  const model = `${snapshot.claimedModel} ${snapshot.topFamily}`.toLowerCase();
  if (model.includes("claude")) return "claude";
  if (model.includes("llama") || model.includes("muse")) return "llama";
  if (model.includes("gemini")) return "gemini";
  return "gpt";
}

function SystemStatus({
  providers,
  connectedCount,
  history,
  latencySeries,
  locale,
}: {
  providers: ProviderConfig[];
  connectedCount: number;
  history: RunSnapshot[];
  latencySeries: number[];
  locale: Locale;
}) {
  const t = LABELS[locale];
  return (
    <section className="ref-card ref-status" aria-labelledby="system-status-title">
      <h2 id="system-status-title">{t.systemStatus}</h2>
      <p className="ref-operational"><span />{t.operational}</p>
      <dl>
        <div><dt><ServerStackIcon />{t.providers}</dt><dd>{formatNumber(locale, connectedCount)} / {formatNumber(locale, providers.length)} {t.connected}</dd></div>
        <div><dt><BoxCubeIcon />{t.models}</dt><dd>{formatNumber(locale, REFERENCE_PROFILES.length)}</dd></div>
        <div><dt><ActivityPulseIcon />{t.analysesToday}</dt><dd>{formatNumber(locale, history.length)}</dd></div>
        <div><dt><HistoryClockIcon />{t.uptime}</dt><dd>{t.uptimeValue}</dd></div>
      </dl>
      {latencySeries.length > 1 ? (
        <MiniSparkline points={latencySeries} color="#10B981" height={43} />
      ) : (
        <p className="ref-empty-line">{t.noData}</p>
      )}
    </section>
  );
}

function Statistics({
  assessments,
  history,
  locale,
}: {
  assessments: ProviderAssessment[];
  history: RunSnapshot[];
  locale: Locale;
}) {
  const t = LABELS[locale];
  const executions = assessments.flatMap((assessment) => assessment.executions);
  const successful = executions.filter((execution) => execution.ok);
  const identified = history.filter((item) => item.status === "strong-match" || item.status === "likely-match").length;
  const unknown = history.filter((item) => item.status === "unknown-model").length;
  const latencySeries = successful.map((item) => item.latencyMs).slice(-12);
  // Each count card gets its own honest series: cumulative totals over the
  // stored run history, in run order. Reusing the latency series everywhere
  // drew the same wave under four different metrics.
  const analysesSeries = history.map((_, index) => index + 1);
  const identifiedSeries: number[] = [];
  const unknownSeries: number[] = [];
  {
    let identifiedCount = 0;
    let unknownCount = 0;
    for (const item of history) {
      if (item.status === "strong-match" || item.status === "likely-match") identifiedCount += 1;
      if (item.status === "unknown-model") unknownCount += 1;
      identifiedSeries.push(identifiedCount);
      unknownSeries.push(unknownCount);
    }
  }
  const avgLatency = successful.length
    ? Math.round(successful.reduce((sum, item) => sum + item.latencyMs, 0) / successful.length)
    : null;
  const stats = [
    {
      label: t.statAnalyses,
      value: history.length ? formatNumber(locale, history.length) : "—",
      note: history.length ? `${formatNumber(locale, REFERENCE_PROFILES.length)} ${t.models}` : "",
      tone: "blue",
      icon: <BoxCubeIcon />,
      points: analysesSeries,
      color: "#10B981",
    },
    {
      label: t.statIdentified,
      value: history.length ? formatNumber(locale, identified) : "—",
      note: "",
      tone: "green",
      icon: <ShieldCheckIcon />,
      points: identifiedSeries,
      color: "#8B5CF6",
    },
    {
      label: t.statUnknown,
      value: history.length ? formatNumber(locale, unknown) : "—",
      note: "",
      tone: "orange",
      icon: <FingerprintIcon />,
      points: unknownSeries,
      color: "#F59E0B",
    },
    {
      label: t.statLatency,
      value: avgLatency === null ? "—" : `${formatNumber(locale, avgLatency)}ms`,
      note: "",
      tone: "cyan",
      icon: <HistoryClockIcon />,
      points: latencySeries,
      color: "#38BDF8",
    },
  ];

  return (
    <section className="ref-stats" aria-label={t.statAnalyses}>
      {stats.map((stat) => (
        <article className={`ref-card ref-stat ${stat.tone}`} key={stat.label}>
          <span className="ref-stat-icon">{stat.icon}</span>
          <div className="ref-stat-copy"><p>{stat.label}</p><strong>{stat.value}</strong></div>
          <span className="ref-trend">{stat.note}</span>
          {stat.points.length > 1 ? (
            <MiniSparkline points={stat.points} color={stat.color} />
          ) : stat.value === "—" ? (
            <span className="ref-stat-empty">{t.noData}</span>
          ) : null}
        </article>
      ))}
    </section>
  );
}

function QuickAnalysis({
  providers,
  locale,
  onNavigate,
}: {
  providers: ProviderConfig[];
  locale: Locale;
  onNavigate: DashboardProps["onNavigate"];
}) {
  const t = LABELS[locale];
  const primary = providers[0];
  const primaryModel = primary?.model.trim();
  const primaryBaseUrl = primary?.baseUrl.trim();
  return (
    <section className="ref-card ref-quick" aria-labelledby="quick-analysis-title">
      <div className="ref-panel-heading">
        <div className="ref-title-line"><RadarIcon /><div><h2 id="quick-analysis-title">{t.quickTitle}</h2><p>{t.quickBody}</p></div></div>
      </div>
      <div className="ref-dropzone has-provider">
        <RadarIcon />
        <strong dir={primaryModel ? "ltr" : undefined}>{primaryModel || t.noProviderModel}</strong>
        {primaryBaseUrl ? <p dir="ltr">{primaryBaseUrl}</p> : null}
        <span>{t.primaryProvider}</span>
        <div className="ref-quick-actions">
          <button className="ref-file-button" type="button" onClick={() => onNavigate("run")}>{t.startRun}<ArrowRightIcon /></button>
        </div>
      </div>
    </section>
  );
}

function RecentActivity({
  history,
  locale,
  onNavigate,
}: {
  history: RunSnapshot[];
  locale: Locale;
  onNavigate: DashboardProps["onNavigate"];
}) {
  const t = LABELS[locale];
  return (
    <section className="ref-card ref-activity" aria-labelledby="recent-activity-title">
      <div className="ref-panel-heading">
        <div className="ref-title-line"><HistoryClockIcon /><h2 id="recent-activity-title">{t.recentTitle}</h2></div>
        <button className="ref-link" onClick={() => onNavigate("results")}>{t.viewAll} <ArrowRightIcon /></button>
      </div>
      {history.length ? (
        <div className="ref-activity-list">
          {[...history].slice(-5).reverse().map((snapshot) => (
            <button type="button" className="ref-activity-row" key={snapshot.verificationId} onClick={() => onNavigate("results")}>
              <ActivityModelBadge kind={badgeKind(snapshot)} />
              <span className="ref-activity-copy">
                <strong dir="ltr">{snapshot.claimedModel || snapshot.providerLabel}</strong>
                <small>{new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(snapshot.timestamp))}</small>
              </span>
              <span className={`ref-status-pill ${badgeKind(snapshot)}`}>{statusLabel(snapshot.status, locale)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="ref-panel-empty">
          <p>{t.noRecent}</p>
          <button type="button" className="ref-file-button" onClick={() => onNavigate("run")}>{t.startRun}</button>
        </div>
      )}
    </section>
  );
}

function ModelDna({
  selected,
  locale,
  onNavigate,
}: {
  selected?: ProviderAssessment;
  locale: Locale;
  onNavigate: DashboardProps["onNavigate"];
}) {
  const t = LABELS[locale];
  return (
    <section className="ref-card ref-dna" aria-labelledby="model-dna-title">
      <h2 id="model-dna-title">{t.dnaTitle}</h2>
      <div className="ref-dna-visual"><NeonFingerprint /></div>
      {selected ? (
        <div className="ref-dna-copy">
          <p dir="ltr">{selected.claimedModel || "—"}</p>
          <small>{t.likelyFamily}: {familyLabel(selected.families[0]?.family ?? "unknown")}</small>
          <small>{t.evidenceQuality}: {formatPercent(locale, selected.scores.evidenceQuality)}</small>
        </div>
      ) : (
        <p>{t.dnaEmpty}</p>
      )}
      <button type="button" onClick={() => onNavigate("results")}>{t.viewDetails} <ArrowRightIcon /></button>
    </section>
  );
}

export function Dashboard({
  effects,
  motion,
  isRunning,
  providers,
  history,
  assessments,
  selected,
  connectedCount,
  locale,
  onNavigate,
  onCheckUpdates,
}: DashboardProps) {
  const t = LABELS[locale];
  const latencySeries = assessments
    .flatMap((assessment) => assessment.executions)
    .filter((execution) => execution.ok)
    .map((execution) => execution.latencyMs)
    .slice(-16);
  const tools = [
    { title: t.toolRunTitle, description: t.toolRunBody, icon: <ScaleIcon />, tone: "violet", section: "run" as const },
    { title: t.toolProvidersTitle, description: t.toolProvidersBody, icon: <ServerStackIcon />, tone: "blue", section: "providers" as const },
    { title: t.toolResultsTitle, description: t.toolResultsBody, icon: <ShieldCheckIcon />, tone: "green", section: "results" as const },
    { title: t.toolUpdatesTitle, description: t.toolUpdatesBody, icon: <RadarIcon />, tone: "cyan", section: "updates" as const },
  ];

  return (
    <div className="ref-dashboard">
      <div className="workspace-heading dashboard-heading"><div><p className="desktop-eyebrow">{locale === "fa" ? "فضای تحلیل هوشمند" : "INTELLIGENCE WORKSPACE"}</p><h1>{locale === "fa" ? "مرکز فرماندهی" : "Command center"}</h1><p>{locale === "fa" ? "نمای یکپارچهٔ مدل‌ها، شواهد و سلامت سرویس‌های شما." : "A clear view of your models, evidence and endpoint health."}</p></div><span className={`data-badge ${isRunning ? "good" : ""}`}><i />{isRunning ? (locale === "fa" ? "تحلیل در حال اجرا" : "Analysis running") : (locale === "fa" ? "آمادهٔ تحلیل" : "Ready to analyze")}</span></div>
      <div className="ref-hero-grid">
        <section className="ref-hero" aria-labelledby="dashboard-hero-title">
          <div className="ref-hero-copy">
            <span className="hero-kicker"><span />{locale === "fa" ? "موتور اعتبارسنجی مدل" : "MODEL VERIFICATION ENGINE"}</span>
            <h2 id="dashboard-hero-title">{t.welcomePrefix}<br /><span>{t.welcomeAccent}</span></h2>
            <p>{t.heroBody}</p>
            <button type="button" className="ref-primary" onClick={() => onNavigate("run")}><PlaySolidIcon />{t.startAnalysis}</button>
            <span className="hero-footnote">{locale === "fa" ? "کلید شخصی شما · بدون حساب کاربری · بدون تله‌متری" : "Bring your own key · No account · No telemetry"}</span>
          </div>
          <div className="ref-brain"><NeuralCore enabled={effects} motion={motion} locale={locale} /></div>
        </section>
        <SystemStatus providers={providers} connectedCount={connectedCount} history={history} latencySeries={latencySeries} locale={locale} />
      </div>
      <Statistics assessments={assessments} history={history} locale={locale} />
      <div className="ref-content-grid">
        <QuickAnalysis providers={providers} locale={locale} onNavigate={onNavigate} />
        <RecentActivity history={history} locale={locale} onNavigate={onNavigate} />
        <ModelDna selected={selected} locale={locale} onNavigate={onNavigate} />
        <section className="ref-card ref-tools" aria-labelledby="featured-tools-title">
          <div className="ref-panel-heading">
            <div className="ref-title-line"><BoxCubeIcon /><div><h2 id="featured-tools-title">{t.toolsTitle}</h2><p>{t.toolsBody}</p></div></div>
            <button className="ref-link" onClick={() => onNavigate("run")}>{t.viewAll} <ArrowRightIcon /></button>
          </div>
          <div className="ref-tools-grid">
            {tools.map((tool) => (
              <button type="button" key={tool.title} className={`ref-tool ${tool.tone}`} onClick={() => onNavigate(tool.section)}>
                <span>{tool.icon}</span><strong>{tool.title}</strong><small>{tool.description}</small>
              </button>
            ))}
          </div>
        </section>
        <section className="ref-upgrade">
          <div>
            <h2>{t.upgradeTitle}</h2>
            <p>{t.upgradeBody}: <span dir="ltr">{APP_VERSION}</span></p>
            <button type="button" onClick={onCheckUpdates}>{t.upgradeButton} <ArrowRightIcon /></button>
          </div>
          <svg viewBox="0 0 300 150" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="upgrade-wave" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#22D3EE" stopOpacity="0"/><stop offset=".55" stopColor="#A855F7"/><stop offset="1" stopColor="#818CF8" stopOpacity=".1"/></linearGradient></defs><path d="M-20 152C75 100 138 175 318-8M-8 165C90 90 151 158 310 5M45 163C118 91 180 144 320 8M100 164C142 97 215 124 318 21" fill="none" stroke="url(#upgrade-wave)" strokeWidth="2"/><path d="M130 160C188 95 213 114 320-12L320 160Z" fill="url(#upgrade-wave)" opacity=".12"/></svg>
        </section>
      </div>
      <section className="endpoint-strip" aria-label={locale === "fa" ? "سرویس‌های تنظیم‌شده" : "Configured endpoints"}>
        <span className="endpoint-strip-label"><ServerStackIcon />{locale === "fa" ? "ارائه‌دهندگان" : "PROVIDERS"}</span>
        {providers.map(provider => <button type="button" key={provider.id} onClick={() => onNavigate("providers")} title={provider.baseUrl}><span className="endpoint-dot" /><span>{provider.label}</span><code>{provider.model || "—"}</code></button>)}
        <button className="endpoint-manage" onClick={() => onNavigate("providers")}>{locale === "fa" ? "مدیریت" : "Manage"}<ArrowRightIcon /></button>
      </section>
    </div>
  );
}
