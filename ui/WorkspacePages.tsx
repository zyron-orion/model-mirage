import { useMemo, useRef, useState, useEffect, useCallback, type ReactNode } from "react";
import { FingerprintDatabase, seedProfilesFromLegacy, type FingerprintProfile } from "../src/reference/fingerprintDatabaseCore";
import { REFERENCE_DATASET_VERSION } from "../src/reference/profiles";
import { compareBenchmarks } from "../src/benchmark/benchmark";
import { computeProviderTrust } from "../src/intelligence/providerTrust";
import { analyzeAdversarialConsistency } from "../src/fingerprint/adversarial";
import { compareSnapshots, type RunSnapshot } from "../src/fingerprint/drift";
import type { ProviderAssessment } from "../src/types";
import { APP_VERSION } from "../src/version";
import { localizeEngineText, engineLabel } from "./engineText";
import { sectionLabel, type Locale, type NavSection, type DesktopPreferences, type WorkspaceSection } from "./navigation";
import { DataTable } from "./components/DataTable";
import { ContextMenu } from "./components/ContextMenu";
import { ActivityPulseIcon, ArrowRightIcon, DatabaseIcon, FingerprintIcon, ShieldCheckIcon } from "./components/Icons";
import { toggleFullscreen } from "./components/WindowBar";

function saveFile(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Panel({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return <section className={`instrument-panel ${className}`}><h2 className="instrument-title">{title}</h2>{children}</section>;
}
function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="instrument-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

function DatabasePage({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const [database, setDatabase] = useState(() => {
    try { const raw = localStorage.getItem("modelmirage-fingerprints"); if (raw) return FingerprintDatabase.import(raw); } catch { /* Use the original registry when storage is unavailable or invalid. */ }
    return new FingerprintDatabase(seedProfilesFromLegacy());
  });
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<FingerprintProfile | null>(null);
  const [context, setContext] = useState<{ x: number; y: number; profile: FingerprintProfile } | null>(null);
  const contextTrigger = useRef<HTMLButtonElement | null>(null);
  const closeContext = useCallback(() => { setContext(null); contextTrigger.current?.focus({ preventScroll: true }); }, []);
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (selected) dialog.current?.showModal(); }, [selected]);
  const summary = database.summary();
  const rows = database.list().filter(row => (status === "all" || row.validationStatus === status) && `${row.modelName} ${row.provider} ${row.aliases.join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  async function loadFile(input: File) {
    try {
      if (input.size > 5_000_000) throw new Error(fa ? "حداکثر اندازه فایل ۵ مگابایت است." : "Maximum file size is 5 MB.");
      const imported = FingerprintDatabase.import(await input.text());
      // Validate every record before changing the current database.
      const merged = new FingerprintDatabase(database.list());
      for (const profile of imported.list()) {
        if (merged.get(profile.id)) merged.update(profile.id, profile);
        else merged.add(profile);
      }
      localStorage.setItem("modelmirage-fingerprints", merged.serialize());
      setDatabase(merged);
      setMessage(fa ? "پروفایل‌ها اعتبارسنجی و ذخیره شدند." : "Profiles validated and saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); }
  }
  return <>
    <div className="instrument-metrics">
      <Metric label={fa ? "کل پروفایل‌ها" : "Reference profiles"} value={summary.total.toLocaleString(fa ? "fa-IR" : "en-US")} note={fa ? "از پایگاه واقعی پروژه" : "From the project registry"} />
      <Metric label={fa ? "اعتبارسنجی‌شده" : "Validated"} value={summary.byStatus.validated.toLocaleString(fa ? "fa-IR" : "en-US")} note={fa ? "با نمونه و منشأ مشخص" : "With samples and provenance"} />
      <Metric label={fa ? "آزمایشی" : "Experimental"} value={summary.byStatus.experimental.toLocaleString(fa ? "fa-IR" : "en-US")} note={fa ? "نیازمند شواهد بیشتر" : "Further evidence required"} />
      <Metric label={fa ? "مرجع اولیه" : "Unvalidated seeds"} value={summary.byStatus["seed-unvalidated"].toLocaleString(fa ? "fa-IR" : "en-US")} note={fa ? "فاقد نمونه رفتاری معتبر" : "No validated behavioral samples"} />
    </div>
    <Panel title={fa ? "کتابخانهٔ اثر انگشت" : "Fingerprint library"}>
      <div className="instrument-toolbar">
        <label className="library-search"><DatabaseIcon /><span className="sr-only">{fa ? "جست‌وجوی پروفایل" : "Search profiles"}</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={fa ? "جست‌وجوی مدل، ارائه‌دهنده یا نام جایگزین…" : "Search models, providers or aliases…"} /></label>
        <label><span className="sr-only">{fa ? "فیلتر وضعیت" : "Validation filter"}</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="all">{fa ? "همه وضعیت‌ها" : "All statuses"}</option>{["validated", "experimental", "seed-unvalidated"].map(value => <option key={value} value={value}>{engineLabel(value, locale)}</option>)}</select></label>
        <button className="btn btn-ghost" onClick={() => file.current?.click()}>{fa ? "ورود JSON" : "Import JSON"}</button>
        <button className="btn btn-primary" onClick={() => saveFile(database.export(), "modelmirage-fingerprints.json")}>{fa ? "خروجی JSON" : "Export JSON"}</button>
        <input ref={file} hidden type="file" accept="application/json,.json" onChange={e => { const input = e.target.files?.[0]; if (input) void loadFile(input); e.target.value = ""; }} />
      </div>
      {message ? <p className="instrument-note" role="status">{message}</p> : null}
      <DataTable rows={rows} rowKey={row => row.id} caption={fa ? "پروفایل‌های اثر انگشت؛ ستون‌ها قابل مرتب‌سازی‌اند" : "Fingerprint profiles; columns are sortable"} columns={[
        { key: "model", label: fa ? "مدل" : "Model", value: row => row.modelName, render: row => <button className="table-inspect" onClick={() => setSelected(row)} onContextMenu={e => { e.preventDefault(); contextTrigger.current = e.currentTarget; setContext({ x: e.clientX, y: e.clientY, profile: row }); }} onKeyDown={e => {
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { e.preventDefault(); const bounds = e.currentTarget.getBoundingClientRect(); contextTrigger.current = e.currentTarget; setContext({ x: bounds.left + 15, y: bounds.bottom, profile: row }); }
        }}><span className="model-monogram">{row.modelName.slice(0, 1)}</span><span dir="ltr">{row.modelName}<small>{row.modelId}</small></span><ArrowRightIcon /></button> },
        { key: "provider", label: fa ? "ارائه‌دهنده" : "Provider", value: row => row.provider },
        { key: "family", label: fa ? "خانواده" : "Family", value: row => row.family },
        { key: "status", label: fa ? "اعتبارسنجی" : "Validation", value: row => row.validationStatus, render: row => <span className={`data-badge ${row.validationStatus === "validated" ? "good" : ""}`}>{engineLabel(row.validationStatus, locale)}</span> },
        { key: "samples", label: fa ? "نمونه" : "Samples", value: row => row.sampleCount, render: row => row.sampleCount.toLocaleString(fa ? "fa-IR" : "en-US") },
        { key: "latency", label: fa ? "میانگین تأخیر (ms)" : "Mean latency (ms)", value: row => row.latencyMs?.mean ?? null, render: row => row.latencyMs ? row.latencyMs.mean.toLocaleString(fa ? "fa-IR" : "en-US") : "—" },
      ]} />
      {!rows.length ? <p className="instrument-note">{fa ? "پروفایلی با این فیلتر پیدا نشد." : "No profiles match these filters."}</p> : null}
      <p className="instrument-note">{fa ? "پروفایل‌های اولیه فقط اطلاعات نام‌گذاری دارند؛ اثر انگشت رفتاری اعتبارسنجی‌شده محسوب نمی‌شوند." : "Seed profiles contain naming metadata only. They are not validated behavioral fingerprints."}</p>
      <p className="instrument-note">{fa ? "ورود فایل، کتابخانهٔ محلی را به‌روزرسانی می‌کند. موتور امتیازدهی همچنان از مرجع اولیهٔ همراه برنامه استفاده می‌کند؛ ورود فایل آن را آموزش یا کالیبره نمی‌کند." : "Imports update this local library. Scoring continues to use the bundled seed registry; importing profiles does not train or calibrate the matcher."}</p>
    </Panel>
    {context ? <ContextMenu x={context.x} y={context.y} label={fa ? "عملیات پروفایل" : "Profile actions"} onClose={closeContext} actions={[
      { label: fa ? "بررسی پروفایل" : "Inspect profile", run: () => setSelected(context.profile) },
      { label: fa ? "کپی شناسه" : "Copy profile ID", run: () => { void navigator.clipboard.writeText(context.profile.id).then(() => setMessage(fa ? "شناسه کپی شد." : "Profile ID copied.")).catch(() => setMessage(fa ? "کپی در این میزبان در دسترس نیست." : "Clipboard unavailable in this host.")); } },
      { label: fa ? "ذخیرهٔ JSON" : "Save JSON", run: () => saveFile(JSON.stringify({ schemaVersion: 1, profiles: [context.profile] }, null, 2), `${context.profile.id}.json`) },
    ]} /> : null}
    <dialog ref={dialog} className="desktop-dialog" onClose={() => setSelected(null)} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      {selected ? <><div className="dialog-heading"><FingerprintIcon /><h2 dir="ltr">{selected.modelName}</h2><button className="icon-button" onClick={() => dialog.current?.close()} aria-label={fa ? "بستن" : "Close"}>×</button></div>
        <span className="data-badge">{engineLabel(selected.validationStatus, locale)}</span>
        <dl className="kv"><div><dt>{fa ? "منشأ" : "Provenance"}</dt><dd dir="ltr">{selected.provenance.source}</dd></div><div><dt>{fa ? "نسخه" : "Version"}</dt><dd dir="ltr">{selected.fingerprintVersion}</dd></div><div><dt>{fa ? "نام‌های جایگزین" : "Aliases"}</dt><dd dir="ltr">{selected.aliases.join(", ")}</dd></div></dl>
        <h3>{fa ? "محدودیت‌های مستند" : "Documented limitations"}</h3><ul className="evidence-list">{selected.limitations.map(item => <li key={item}>{localizeEngineText(item, locale)}</li>)}</ul>
        <button className="btn btn-primary" onClick={() => saveFile(JSON.stringify({ schemaVersion: 1, profiles: [selected] }, null, 2), `${selected.id}.json`)}>{fa ? "ذخیرهٔ پروفایل" : "Save profile"}</button></> : null}
    </dialog>
  </>;
}

function LatencyChart({ snapshots, locale }: { snapshots: RunSnapshot[]; locale: Locale }) {
  const samples = snapshots.filter(item => item.averageLatencyMs !== null);
  if (samples.length < 2) return <div className="chart-empty"><ActivityPulseIcon /><p>{locale === "fa" ? "برای نمایش روند، دو اجرای دارای تأخیر ثبت کنید." : "Complete two runs with latency data to reveal the trend."}</p></div>;
  const max = Math.max(1, ...samples.map(item => item.averageLatencyMs!));
  const points = samples.map((item, index) => `${40 + index / (samples.length - 1) * 700},${185 - item.averageLatencyMs! / max * 145}`).join(" ");
  return <svg className="latency-chart" viewBox="0 0 780 230" role="img" aria-label={locale === "fa" ? "روند تأخیر اجراهای ثبت‌شده بر حسب میلی‌ثانیه" : "Recorded run latency trend in milliseconds"}>
    {[0, 1, 2, 3].map(i => <g key={i}><path d={`M40 ${40 + i * 48}H740`} stroke="#ffffff0d" /><text x="2" y={44 + i * 48} fill="#8c94aa" fontSize="10">{Math.round(max * (1 - i / 3))}</text></g>)}
    <polyline points={points} fill="none" stroke="#8b79ff" strokeWidth="2.5" />
    {samples.map((item, index) => <circle key={item.verificationId} cx={40 + index / (samples.length - 1) * 700} cy={185 - item.averageLatencyMs! / max * 145} r="4" fill="#65e0e1"><title>{`${item.timestamp} · ${item.averageLatencyMs} ms`}</title></circle>)}
    <text x="40" y="218" fill="#8c94aa" fontSize="11">{new Date(samples[0]!.timestamp).toLocaleDateString(locale === "fa" ? "fa-IR" : "en-US")}</text><text x="740" y="218" textAnchor="end" fill="#8c94aa" fontSize="11">{new Date(samples.at(-1)!.timestamp).toLocaleDateString(locale === "fa" ? "fa-IR" : "en-US")}</text>
  </svg>;
}

export function WorkspacePages({ section, locale, assessments, history, isRunning, liveLog, preferences, onPreferences, onLocale, onNavigate }: {
  section: WorkspaceSection; locale: Locale; assessments: ProviderAssessment[]; history: RunSnapshot[]; isRunning: boolean;
  liveLog: { probeId: string; ok: boolean; latencyMs: number; time: string }[];
  preferences: DesktopPreferences; onPreferences: (next: DesktopPreferences) => void; onLocale: (locale: Locale) => void; onNavigate: (section: NavSection) => void;
}) {
  const fa = locale === "fa";
  const pick = (en: string, persian: string) => fa ? persian : en;
  const format = (value: number | null, suffix = "") => value === null ? "—" : new Intl.NumberFormat(fa ? "fa-IR" : "en-US", { maximumFractionDigits: 1 }).format(value) + suffix;
  const [provider, setProvider] = useState("");
  const [feedback, setFeedback] = useState("");
  const benchmark = useMemo(() => compareBenchmarks(assessments), [assessments]);
  const trust = useMemo(() => assessments.map(item => computeProviderTrust(item, history)), [assessments, history]);
  const adversarial = useMemo(() => assessments.map(item => ({ assessment: item, analysis: analyzeAdversarialConsistency(item.executions) })), [assessments]);
  const availableProviders = Array.from(new Map(history.map(item => [item.providerId, item.providerLabel])).entries());
  const activeProvider = availableProviders.some(([id]) => id === provider) ? provider : availableProviders[0]?.[0] ?? "";
  const snapshots = history.filter(item => item.providerId === activeProvider).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const alerts = snapshots.flatMap((item, index) => index ? compareSnapshots(snapshots[index - 1]!, item).map(alert => ({ ...alert, timestamp: item.timestamp })) : []);
  const descriptions: Record<WorkspaceSection, string> = {
    database: pick("Versioned reference profiles. Trace every identity to its source.", "پروفایل‌های مرجع نسخه‌دار؛ هویت هر مدل را تا منشأ آن دنبال کنید."),
    benchmark: pick("Compare measured capability, reliability and response time.", "مقایسهٔ توانایی، پایداری و زمان پاسخ اندازه‌گیری‌شده."),
    trust: pick("A transparent breakdown of evidence behind each provider.", "نمای شفاف شواهد و مؤلفه‌های اعتماد به هر ارائه‌دهنده."),
    monitoring: pick("Track recorded runs, latency changes and behavioral drift.", "پیگیری اجراهای ثبت‌شده، تغییر تأخیر و تغییر رفتار مدل."),
    adversarial: pick("Inspect repeated prompt consistency and anti-spoofing signals.", "بررسی سازگاری پرسش‌های تکراری و نشانه‌های مقابله با جعل."),
    settings: pick("Shape your desktop workspace. Keep your data under your control.", "فضای کاری دسکتاپ را شخصی کنید و کنترل داده‌ها را حفظ کنید."),
  };
  const empty = <div className="analysis-empty"><span className="empty-orbit"><FingerprintIcon /></span><h2>{pick("Your evidence starts here", "شواهد شما از اینجا آغاز می‌شود")}</h2><p>{pick("Run a verification against your configured endpoint to populate this workspace with real measurements.", "برای نمایش اندازه‌گیری‌های واقعی، یک اعتبارسنجی روی ارائه‌دهندهٔ تنظیم‌شده اجرا کنید.")}</p><button className="btn btn-primary" onClick={() => onNavigate("run")}>{sectionLabel("run", locale)}<ArrowRightIcon /></button></div>;
  return <div className="workspace-page">
    <div className="workspace-heading"><div><p className="desktop-eyebrow">{pick("INTELLIGENCE WORKSPACE", "فضای تحلیل هوشمند")}</p><h1>{sectionLabel(section, locale)}</h1><p>{descriptions[section]}</p></div><span className="workspace-index mono" dir="ltr">MM / {section.toUpperCase()}</span></div>
    {section === "database" ? <DatabasePage locale={locale} /> : null}
    {section === "benchmark" ? <>
      <div className="instrument-metrics"><Metric label={pick("Measured providers", "ارائه‌دهندگان سنجیده‌شده")} value={format(benchmark.providers.length)} note={pick("Current session", "جلسهٔ فعلی")} /><Metric label={pick("Successful probes", "کاوش‌های موفق")} value={format(benchmark.providers.reduce((sum, row) => sum + row.successfulProbes, 0))} note={pick("Observed responses", "پاسخ‌های مشاهده‌شده")} /><Metric label={pick("Fastest endpoint", "سریع‌ترین سرویس")} value={benchmark.providers.find(row => row.providerId === benchmark.fastestProviderId)?.providerLabel ?? "—"} note={pick("By average response latency", "بر اساس میانگین تأخیر")} /><Metric label={pick("Highest capability", "بیشترین توانایی")} value={benchmark.providers.find(row => row.providerId === benchmark.highestQualityProviderId)?.providerLabel ?? "—"} note={pick("Experimental similarity score", "امتیاز شباهت آزمایشی")} /></div>
      {assessments.length ? <Panel title={pick("Provider performance matrix", "ماتریس عملکرد ارائه‌دهندگان")}><DataTable rows={benchmark.providers} rowKey={row => row.providerId} caption={sectionLabel(section, locale)} columns={[
        { key: "provider", label: pick("Provider", "ارائه‌دهنده"), value: row => row.providerLabel },
        { key: "latency", label: pick("Latency · ms", "تأخیر · ms"), value: row => row.avgLatencyMs, render: row => format(row.avgLatencyMs) },
        { key: "speed", label: pick("Tokens / sec", "توکن / ثانیه"), value: row => row.tokensPerSecond, render: row => format(row.tokensPerSecond) },
        { key: "error", label: pick("Error rate", "نرخ خطا"), value: row => row.errorRate, render: row => format(row.errorRate, "%") },
        { key: "json", label: "JSON", value: row => row.jsonAccuracy, render: row => format(row.jsonAccuracy, "%") },
        { key: "quality", label: pick("Capability", "توانایی"), value: row => row.qualityScore, render: row => <span className="score-inline">{format(row.qualityScore, "%")}<span style={{ width: `${row.qualityScore ?? 0}%` }} /></span> },
      ]} /><p className="instrument-note">{localizeEngineText(benchmark.note, locale)}</p></Panel> : empty}
    </> : null}
    {section === "trust" ? <>{trust.length ? <div className="trust-grid">{trust.map(row => <Panel key={row.providerId} title={row.providerLabel}>
      <div className="trust-score"><ShieldCheckIcon /><strong>{format(row.score)}<small>/100</small></strong><span className="data-badge">{engineLabel(row.confidence, locale)}</span></div>
      <p className="instrument-note">{pick("Operational ranking aid; not a calibrated probability of honesty.", "ابزاری برای رتبه‌بندی عملیاتی؛ احتمال کالیبره‌شدهٔ صداقت نیست.")}</p>
      {Object.entries(row.components).map(([key, component], index) => <div className="trust-component" key={key}><span>{[pick("Claim compatibility", "سازگاری با ادعا"), pick("Reliability", "پایداری سرویس"), pick("Evidence strength", "قدرت شواهد"), pick("Latency stability", "ثبات تأخیر"), pick("Behavioral consistency", "ثبات رفتاری")][index]}</span><strong>{format(component.value, "%")}</strong><div><span style={{ width: `${component.value ?? 0}%` }} /></div></div>)}
      <p className="instrument-note">{format(row.successfulProbes)} / {format(row.totalProbes)} {pick("successful probes", "کاوش موفق")} · {format(row.driftAlertCount)} {pick("drift alerts", "هشدار تغییر رفتار")}</p>
    </Panel>)}</div> : empty}</> : null}
    {section === "monitoring" ? <>
      <div className="instrument-toolbar"><span className={`data-badge ${isRunning ? "good" : ""}`}><i />{isRunning ? pick("Verification in progress", "اعتبارسنجی در حال اجرا") : pick("Session idle", "جلسه در حالت آماده")}</span><label>{pick("Recorded endpoint", "سرویس ثبت‌شده")} <select aria-label={pick("Recorded endpoint", "سرویس ثبت‌شده")} value={activeProvider} onChange={e => setProvider(e.target.value)}>{availableProviders.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><span className="instrument-note">{pick("History from manual runs; continuous scheduling is available through the CLI.", "تاریخچهٔ اجراهای دستی؛ زمان‌بندی پایش پیوسته از طریق CLI در دسترس است.")}</span></div>
      <div className="monitor-grid"><Panel title={pick("Response latency · ms", "روند تأخیر پاسخ · ms")}><LatencyChart snapshots={snapshots} locale={locale} /></Panel><Panel title={pick("Behavioral drift", "تغییر رفتار مدل")}>{alerts.length ? <ul className="alert-timeline">{alerts.slice(-8).reverse().map((alert, i) => <li key={`${alert.timestamp}-${i}`}><span className="data-badge">{engineLabel(alert.kind, locale)}</span><p>{localizeEngineText(alert.detail, locale)}</p><small>{new Date(alert.timestamp).toLocaleString(fa ? "fa-IR" : "en-US")}</small></li>)}</ul> : <div className="chart-empty"><ShieldCheckIcon /><p>{snapshots.length < 2 ? pick("Two stored runs are needed to compare behavior.", "برای مقایسهٔ رفتار به دو اجرای ثبت‌شده نیاز است.") : pick("No drift thresholds crossed in recorded runs.", "هیچ آستانهٔ تغییر رفتاری در اجراها رد نشده است.")}</p></div>}</Panel></div>
      <Panel title={pick("Live probe stream", "جریان زندهٔ کاوش‌ها")}><div className="probe-stream" role="log" aria-live="polite">{liveLog.length ? liveLog.slice(-20).reverse().map((row, index) => <div key={`${index}-${row.probeId}`}><time dir="ltr">{row.time}</time><span className={`data-badge ${row.ok ? "good" : "bad"}`}>{row.ok ? pick("OK", "موفق") : pick("ERROR", "خطا")}</span><code>{row.probeId}</code><span dir="ltr">{format(row.latencyMs)} ms</span></div>) : <p className="instrument-note">{pick("Probe events appear here while a verification runs.", "رویدادهای کاوش هنگام اجرای اعتبارسنجی اینجا نمایش داده می‌شوند.")}</p>}</div></Panel>
      {snapshots.length ? <Panel title={pick("Recorded runs", "اجراهای ثبت‌شده")}><DataTable rows={snapshots} rowKey={row => row.verificationId} caption={pick("Recorded runs", "اجراهای ثبت‌شده")} columns={[
        { key: "time", label: pick("Timestamp", "زمان"), value: row => row.timestamp, render: row => new Date(row.timestamp).toLocaleString(fa ? "fa-IR" : "en-US") },
        { key: "model", label: pick("Claimed model", "مدل ادعایی"), value: row => row.claimedModel },
        { key: "status", label: pick("Verdict", "نتیجه"), value: row => row.status, render: row => engineLabel(row.status, locale) },
        { key: "latency", label: pick("Latency · ms", "تأخیر · ms"), value: row => row.averageLatencyMs, render: row => format(row.averageLatencyMs) },
      ]} /></Panel> : null}
    </> : null}
    {section === "adversarial" ? <>{assessments.length ? adversarial.map(({ assessment, analysis }) => <Panel key={assessment.providerId} title={assessment.providerLabel}>
      <div className="instrument-toolbar"><span className="data-badge">{format(analysis.groups.length)} {pick("repeated groups", "گروه تکرارشده")}</span><span className="data-badge">{format(analysis.findings.length + assessment.antiSpoofing.length)} {pick("findings", "یافته")}</span><button className="btn btn-ghost" onClick={() => onNavigate("run")}>{pick("Run another verification", "اجرای اعتبارسنجی مجدد")}</button></div>
      {analysis.groups.length ? <DataTable rows={analysis.groups} rowKey={row => row.baseProbeId} caption={sectionLabel(section, locale)} columns={[
        { key: "probe", label: pick("Base probe", "کاوش پایه"), value: row => row.baseProbeId },
        { key: "repeats", label: pick("Executions", "اجراها"), value: row => row.total },
        { key: "passes", label: pick("Passed", "موفق"), value: row => row.passes },
        { key: "identical", label: pick("Identical answers", "پاسخ یکسان"), value: row => row.identicalRatio, render: row => format(row.identicalRatio === null ? null : row.identicalRatio * 100, "%") },
      ]} /> : <p className="instrument-note">{pick("No comparable repeated groups. Use multiple verification rounds with matching settings.", "گروه تکراری قابل مقایسه وجود ندارد؛ چند دور با تنظیمات یکسان اجرا کنید.")}</p>}
      <ul className="evidence-list">{analysis.findings.map((finding, index) => <li key={index}>{localizeEngineText(finding.detail, locale)}</li>)}{assessment.antiSpoofing.map((finding, index) => <li key={`anti-${index}`}>{localizeEngineText(finding.detail, locale)}</li>)}</ul>
      <p className="instrument-note">{localizeEngineText(analysis.note, locale)}</p>
    </Panel>) : empty}<Panel title={pick("Test methodology", "روش آزمون")}><p className="instrument-note">{pick("This view analyzes comparable repeated prompts and existing anti-spoofing evidence. It does not claim that wording variants ran when they did not. Use multiple rounds in Model verification; use Stress lab for capability pressure probes.", "این نما پرسش‌های تکراری قابل مقایسه و شواهد موجود مقابله با جعل را تحلیل می‌کند و اجرای گونه‌های واژگانی را بدون مشاهده ادعا نمی‌کند. در اعتبارسنجی مدل چند دور اجرا کنید؛ برای فشار بر توانایی‌ها از آزمایشگاه استرس استفاده کنید.")}</p></Panel></> : null}
    {section === "settings" ? <div className="settings-grid"><Panel title={pick("Workspace appearance", "ظاهر فضای کاری")}>
      <div className="setting-row"><div><strong>{pick("Language & direction", "زبان و جهت چیدمان")}</strong><p>{pick("English LTR or Persian RTL", "انگلیسی چپ‌چین یا فارسی راست‌چین")}</p></div><select aria-label={pick("Workspace language", "زبان فضای کاری")} value={locale} onChange={e => onLocale(e.target.value as Locale)}><option value="en">English</option><option value="fa">فارسی</option></select></div>
      <label className="setting-row"><div><strong>{pick("Interactive 3D core", "هستهٔ سه‌بعدی تعاملی")}</strong><p>{pick("Lazy loaded · capped GPU resolution · 30 fps", "بارگذاری تنبل · محدودیت وضوح GPU · ۳۰ فریم")}</p></div><input type="checkbox" role="switch" checked={preferences.effects} onChange={e => onPreferences({ ...preferences, effects: e.target.checked })} /></label>
      <label className="setting-row"><div><strong>{pick("Ambient motion", "حرکت محیطی")}</strong><p>{pick("System reduced motion is always respected", "تنظیم کاهش حرکت سیستم همواره رعایت می‌شود")}</p></div><input type="checkbox" role="switch" checked={preferences.motion} onChange={e => onPreferences({ ...preferences, motion: e.target.checked })} /></label>
      <div className="setting-row"><div><strong>{pick("Fullscreen workspace", "فضای کاری تمام‌صفحه")}</strong><p>F11</p></div><button className="btn btn-ghost" onClick={() => void toggleFullscreen().catch(() => setFeedback(pick("Fullscreen is unavailable in this host.", "حالت تمام‌صفحه در این میزبان در دسترس نیست.")))}>{pick("Toggle fullscreen", "تغییر حالت تمام‌صفحه")}</button></div>
      {feedback ? <p role="status">{feedback}</p> : null}
    </Panel><Panel title={pick("Local workspace", "فضای کاری محلی")}><div className="local-emblem"><ShieldCheckIcon /><span>{pick("Your keys. Your endpoints.", "کلیدهای شما، سرویس‌های شما.")}</span></div><p className="instrument-note">{pick("API keys stay in session memory and are sent only to their configured endpoint. Endpoint settings, fingerprint profiles and the last 100 run summaries are stored locally. Full responses remain in this session; export a report to keep them.", "کلیدهای API در حافظهٔ جلسه می‌مانند و فقط به سرویس تنظیم‌شده ارسال می‌شوند. تنظیمات سرویس، پروفایل‌ها و خلاصهٔ ۱۰۰ اجرای آخر محلی ذخیره می‌شوند. پاسخ‌های کامل در همین جلسه‌اند؛ برای نگهداری آن‌ها گزارش خروجی بگیرید.")}</p><dl className="kv"><div><dt>{pick("App version", "نسخهٔ برنامه")}</dt><dd dir="ltr">{APP_VERSION}</dd></div><div><dt>{pick("Dataset", "مجموعه مرجع")}</dt><dd dir="ltr">{REFERENCE_DATASET_VERSION}</dd></div><div><dt>{pick("Stored runs", "اجراهای ذخیره‌شده")}</dt><dd>{format(history.length)}</dd></div></dl><button className="btn btn-ghost" onClick={() => onNavigate("providers")}>{sectionLabel("providers", locale)}</button></Panel>
      <Panel title={pick("Keyboard shortcuts", "میانبرهای صفحه‌کلید")}><dl className="shortcut-list"><div><dt>{pick("Search workspace", "جست‌وجوی فضای کاری")}</dt><dd><kbd>Ctrl K</kbd></dd></div><div><dt>{pick("Command center", "مرکز فرماندهی")}</dt><dd><kbd>Alt 1</kbd></dd></div><div><dt>{pick("Model verification", "اعتبارسنجی مدل")}</dt><dd><kbd>Alt 2</kbd></dd></div><div><dt>{pick("Results & reports", "نتایج و گزارش‌ها")}</dt><dd><kbd>Alt 3</kbd></dd></div><div><dt>{pick("Settings", "تنظیمات")}</dt><dd><kbd>Ctrl ,</kbd></dd></div><div><dt>{pick("Dismiss a dialog", "بستن پنجرهٔ گفتگو")}</dt><dd><kbd>Esc</kbd></dd></div></dl></Panel></div> : null}
  </div>;
}
