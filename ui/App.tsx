import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { getProbeSuite } from "../src/fingerprint/probes";
import { assessProvider, familyLabel } from "../src/fingerprint/scoring";
import { executeProbe } from "../src/providers/executeProbe";
import { executeWithFallback } from "../src/providers/router";
import { renderCsvReport, renderMarkdownReport } from "../src/report";
import { buildAdaptiveSuite } from "../src/fingerprint/adaptive";
import { compareSnapshots, createSnapshot, type DriftAlert, type RunSnapshot } from "../src/fingerprint/drift";
import { REFERENCE_DATASET_VERSION } from "../src/reference/profiles";
import { PROVIDER_PRESETS, cloudProviderPresets, getProviderPreset } from "../src/reference/providerPresets";
import { validateProviderUrl } from "../src/security/urlPolicy";
import { compareBenchmarks } from "../src/benchmark/benchmark";
import { computeProviderTrust } from "../src/intelligence/providerTrust";
import { engineLabel, localizeEngineText } from "./engineText";
import { Dashboard } from "./Dashboard";
import { NAVIGATION, isNavSection, isWorkspaceSection, sectionLabel, type NavSection, type DesktopPreferences } from "./navigation";
import { WindowBar, toggleFullscreen } from "./components/WindowBar";
import { BrandMarkM } from "./components/Visuals";
import { PageHero, PageStat } from "./components/PageParts";
import { ProviderOrbitVisual, RadarScanVisual, ResultEmptyVisual, ShieldFingerprintVisual, UpdateOrbitVisual } from "./components/PageVisuals";
import {
  ActivityPulseIcon, BellIcon, CloseIcon, CompareIcon, CpuChipIcon, DnaIcon, FileTextBoxIcon,
  FolderIcon, HistoryClockIcon, HomeIcon, MenuIcon, PlaySolidIcon, RadarIcon, RefreshIcon, SearchIcon, SearchScanIcon,
  ServerStackIcon, SettingsGearIcon, ShieldAlertIcon, ShieldCheckIcon, UnknownCircleIcon,
} from "./components/Icons";
import { APP_VERSION, GITHUB_REPOSITORY, GITHUB_REPOSITORY_PLACEHOLDER } from "../src/version";
import { checkForUpdates, resolveConfiguredRepository, type UpdateInfo } from "../src/updates/github";
import type {
  FamilyId,
  Probe,
  ProviderAssessment,
  ProviderConfig,
} from "../src/types";

const WorkspacePages = lazy(() => import("./WorkspacePages").then(module => ({ default: module.WorkspacePages })));

const tauriGlobal = globalThis as unknown as {
  __TAURI_INTERNALS__?: unknown;
  __TAURI__?: unknown;
};
const IS_TAURI_RUNTIME = Boolean(tauriGlobal.__TAURI_INTERNALS__ || tauriGlobal.__TAURI__);

/**
 * Opens an external URL in the system browser. In the Tauri WebView an
 * <a target="_blank"> does nothing (there is no browser tab to open), so in
 * the desktop app we route through the opener plugin; in a real browser we
 * keep the normal window.open behavior.
 */
async function openExternal(url: string): Promise<void> {
  if (IS_TAURI_RUNTIME) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch {
      // Fall through to window.open below.
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

type Locale = "fa" | "en";
type ProviderDraft = ProviderConfig & { apiKey: string };
type ConnectionState = "idle" | "testing" | "ok" | "error";

interface ConnectionStatus {
  state: ConnectionState;
  message: string;
}

interface LiveLine {
  probeId: string;
  ok: boolean;
  latencyMs: number;
  time: string;
}

const STRINGS = {
  en: {
    brandSubtitle: "Local-first provider fingerprinting",
    consoleTitle: "Verification console",
    navProviders: "Providers",
    navDashboard: "Dashboard",
    navRun: "Run test",
    navResults: "Results",
    navUpdates: "Updates",
    localPill: "No account · No telemetry",
    languageLabel: "Language",
    providersTitle: "Providers",
    providersIntro:
      "Enter the endpoint you want to audit. Your key stays in this session and is sent only to that endpoint.",
    add: "Add provider",
    presetTitle: "Select a provider",
    primaryTarget: "Primary target",
    comparisonFallback: "Comparison / fallback",
    order: "Order",
    up: "Up",
    down: "Down",
    remove: "Remove",
    label: "Label",
    baseUrl: "Base URL",
    claimedModel: "Claimed model",
    apiKey: "API key",
    apiKeyPlaceholder: "Leave empty for local endpoints",
    testConnection: "Test connection",
    testingConnection: "Testing...",
    testingConnectionStatus: "Testing connection...",
    notTested: "Not tested yet",
    showKeys: "Show API keys in this session",
    runTitle: "Run fingerprint",
    probeSuite: "Probe suite",
    quick: "Quick · 8 probes",
    full: "Full · 16 probes",
    stress: "Stress Lab · 12 probes",
    timeout: "Request timeout",
    timeout15: "15 seconds",
    timeout30: "30 seconds",
    timeout60: "60 seconds",
    runFingerprint: "Run fingerprint",
    stop: "Stop after current probe",
    progressReady:
      "Each provider is tested separately; fallback cannot contaminate the evidence.",
    stopping: "Stopping after the current probe...",
    fallbackButton: "Test fallback routing",
    fallbackChecking: "Checking fallback...",
    fallbackHint: "Add a second provider to test automatic fallback.",
    fallbackLogLabel: "Fallback attempts",
    resultsTitle: "Fingerprint results",
    resultsIntro:
      "Percentages are uncalibrated experimental similarities based on evidence, not proof of an exact model version.",
    exportMarkdown: "Export Markdown",
    copyJson: "Copy JSON",
    checkSettings: "Check the provider settings.",
    noResultsKicker: "Configure a provider",
    noResultsTitle: "No results yet",
    noResultsBefore: "Open Providers, enter the endpoint and claimed model you want to audit",
    noResultsAfter:
      ", then run the fingerprint. The probes go only to the Base URL you entered.",
    inspectorTitle: "Session inspector",
    sessionStatus: "Session status",
    recentRuns: "Recent runs",
    noRecentRuns: "No completed run is stored in this workspace yet.",
    securityTitle: "Local security model",
    securityBody:
      "No account or telemetry. API keys stay in this session and go only to the endpoint you entered. Scores remain experimental until a labeled reference dataset exists.",
    stepConfigureBody: "Add the target endpoint and claimed model.",
    stepRunBody: "Run the selected probes against each provider separately.",
    stepReviewBody: "Inspect scores, evidence, metadata mismatches, and drift before trusting a claim.",
    configuredProviders: "Providers configured",
    claimedFamily: "Claimed family",
    confidence: "confidence",
    mostLikely: "Experimental family similarity",
    evidence: "Evidence",
    noEvidence: "No family-specific evidence was collected in this run.",
    compareTitle: "Provider comparison",
    benchmarkTitle: "Benchmark comparison",
    bmSuccess: "Successful",
    bmTokensPerSec: "Tokens/s",
    bmErrorRate: "Error rate",
    bmJson: "JSON",
    bmInstruction: "Instruction",
    bmFunction: "Function calling",
    bmQuality: "Quality",
    trustTitle: "Provider trust",
    trustSummary: "Score {score}/100 ({confidence} confidence) from {ok}/{total} successful probes across {runs} stored run(s); {alerts} drift alert(s).",
    trustCompatibility: "Claimed compatibility",
    trustReliability: "Reliability",
    trustEvidence: "Evidence strength",
    trustLatencyStability: "Latency stability",
    trustConsistency: "Behavioral consistency",
    family: "Family",
    probeExecutions: "Probe executions",
    probe: "Probe",
    status: "Status",
    latency: "Latency",
    rawModel: "Raw model",
    finishReason: "Finish",
    responseId: "Response ID",
    reasoningOnly: "Only reasoning text was returned; no final answer content was present.",
    answer: "Answer",
    viewAnswer: "View answer",
    emptyResponse: "Empty response",
    requestFailed: "Request failed.",
    footerSecurity:
      "Private by design · Requests go only to the endpoints you configure.",
    footerScores:
      "Scores are estimates from behavior, latency, errors, and self-identification signals.",
    verdictConsistent: "Claim looks consistent",
    verdictMixed: "Mixed evidence",
    verdictInconsistent: "Claim looks inconsistent",
    verdictInconclusive: "Inconclusive",
    ok: "OK",
    targetProvider: "Target provider",
    backupProvider: "Backup provider",
    provider: "Provider",
    moveUp: "Move {label} up",
    moveDown: "Move {label} down",
    removeProvider: "Remove {label}",
    removeConfirm: "Click {label} again to confirm removal",
    baseUrlRequired: "{label}: base URL is required.",
    modelRequired: "{label}: the model id sent to the endpoint is required.",
    baseUrlInvalidProtocol: "{label}: base URL must start with http:// or https://.",
    baseUrlInvalid: "{label}: base URL is not a valid URL.",
    connectedIn: "Connected in {ms}ms{raw}.",
    testingProvider: "Testing {label}: {current} of {total} ({id})",
    runStopped: "Run stopped after the current probe. Partial results are shown.",
    runComplete: "Fingerprint run complete. Review the evidence before trusting the score.",
    runFailed: "The fingerprint run failed.",
    fallbackStarted: "Fallback check started. Fingerprint mode remains separate per provider.",
    fallbackSuccess: "{label}: success in {ms}ms.",
    fallbackFailure: "{label}: {kind}{status}.",
    fallbackAccepted: "Accepted answer came from {label}.",
    fallbackNone: "No provider returned an accepted answer.",
    fallbackFailed: "Fallback check failed.",
    jsonCopied: "JSON report copied to clipboard.",
    copyFailed: "Clipboard copy failed. Use Export Markdown instead.",
    updatesTitle: "Updates",
    updatesIntro:
      "Check GitHub Releases only when you click. Nothing is sent to a ModelMirage server.",
    updatesNotChecked: "No release check has been run yet.",
    githubRepository: "GitHub repository",
    currentVersion: "Current version",
    checkingUpdates: "Checking GitHub Releases...",
    checkUpdates: "Check for updates",
    updateAvailable: "Version {latest} is available. You have {current}.",
    updateUpToDate: "You are on the latest version ({version}).",
    downloadUpdate: "Download update",
    viewRelease: "View release",
    updateRepoRequired: "Enter a GitHub repository like owner/model-mirage.",
    updateCheckFailed: "Update check failed. {message}",
    officialRepository: "Official repository",

    updateNotConfigured: "This build has not been configured with the official repository yet.",
    protocol: "Protocol",
    protocolOpenAi: "OpenAI-compatible",
    protocolAnthropic: "Anthropic Messages",
    protocolGemini: "Google Gemini",
    rounds: "Rounds",
    oneRound: "1 round",
    twoRounds: "2 rounds",
    evidenceQuality: "Evidence quality",
    scoreBreakdown: "Score breakdown (experimental)",
    antiSpoofingTitle: "Anti-spoofing indicators",
    noAntiSpoofing:
      "No mismatch was observed in this run. Absence of a finding is not proof of authenticity.",
    consensusTitle: "Multi-engine consensus",
    routingTitle: "Hidden routing analysis",
    explanationTitle: "Explainable verification",
    supportingEvidence: "Supporting evidence",
    opposingEvidence: "Opposing evidence",
    missingDataTitle: "Missing data",
    familyMatch: "Family match",
    exactModelMatch: "Exact model match",
    providerMatch: "Provider match",
    versionMatch: "Version match",
    behavioralSimilarity: "Behavioral similarity",
    capabilitySimilarity: "Capability similarity",
    metadataConsistency: "Metadata consistency",
    infrastructureSimilarity: "Infrastructure similarity",
    insufficientEvidence: "Insufficient evidence",
    exportCsv: "Export CSV",
    exportPdf: "Export PDF",
    searchProviders: "Search providers",
    sidebarStatus: "Local verification workspace",
    datasetVersion: "Reference dataset",
    calibrationState: "Uncalibrated experimental scoring",
    workspaceLabel: "Workspace",
    openNav: "Open navigation",
    closeNav: "Close navigation",
    notifications: "Workspace status",
    notifProviders: "{n} providers configured",
    notifProvidersSub: "Review provider connections",
    notifAnalyses: "{n} stored analyses",
    notifAnalysesSub: "Open evidence and history",
    notifSettings: "Application settings",
    notifSettingsSub: "Version and update preferences",
    navBadgeLocal: "Local",
    dashNoRun: "No run yet. Start a fingerprint and the verdict will appear here.",
    dashQuickRun: "Quick run",
    dashLiveLog: "Live probe log",
    filterAll: "All",
    filterConnected: "Connected",
    filterUntested: "Not tested",
    filterError: "Error",
    heroBody:
      "Send a small probe suite to any OpenAI-compatible endpoint and compare behavioral evidence, latency, and metadata, locally with your own key.",
    heroCardTitle: "Claimed vs. observed",
    kpiProviders: "Providers tested",
    kpiExecutions: "Probe executions",
    kpiSuccessful: "Successful probes",
    kpiAvgLatency: "Avg latency",
    kpiTokens: "Tokens reported",
    noRunData: "No run yet",
    blindMode: "Blind identification",
    blindHint: "Hide the claimed identity from the scorer until after evidence is collected.",
    maxRequests: "Maximum requests",
    tokenBudget: "Token budget (0 = no local cap)",
    requestLimitExceeded: "Request limit would be exceeded. Lower the suite, rounds, or provider count.",
    tokenBudgetExceeded: "Token budget reached. The run was stopped locally.",
    driftTitle: "Consistency and drift",
    driftFamilyChange: "Top family changed from {from} to {to}.",
    driftStatusChange: "Status changed from {from} to {to}.",
    driftEvidenceChange: "Evidence quality changed from {from} to {to}.",
    driftCapabilityChange: "Capability similarity changed from {from} to {to}.",
    driftLatencyChange: "Average latency changed from {from} to {to}.",
    driftNoData: "Run the same provider twice to compare behavior over time.",
    driftNoAlerts: "Both stored runs agree; no drift signal was observed.",
    requestLimitCapped: "Request budget reached: the run stopped after {n} probes per provider. Raise the limit or choose a smaller suite.",
    classifierConfidence: "Classifier confidence",
    calibratedProbability: "Calibrated probability",
    statusStrong: "Strong match",
    statusLikely: "Likely match",
    statusPartial: "Partial match",
    statusMismatch: "Mismatch detected",
    statusUnknown: "Unknown model",
    statusInconclusive: "Inconclusive",
    navGroupWorkspace: "Workspace",
    navGroupSystem: "System",
    leadProviders: "The endpoints you audit, with their connection state.",
    leadRun: "Pick the suite and limits, then run each provider separately.",
    leadResults: "Evidence-weighted estimates for the latest run.",
    leadUpdates: "Release checks that run only when you ask.",
    searchPlaceholder: "Search providers or pages",
    searchEmpty: "Nothing matches that search.",
    searchPages: "Pages",
    searchProvidersGroup: "Providers",
    quickActions: "Quick actions",
    systemStatus: "System status",
    sysScoring: "Scoring",
    sysStorage: "Runs stored",
    noProviderMatch: "No provider matches this filter.",
    clearFilters: "Clear filters",
    statConfigured: "of {n} configured",
    statPerProvider: "{n} per provider",
    statSuccessRate: "{p} success",
    plannedRequests: "{n} requests planned",
    statBackups: "{n} comparison / fallback",
    statOfTotal: "of {n} providers",
    statTesting: "{n} being tested",
    statAllChecked: "All endpoints checked",
    statNoErrors: "No connection errors",
    statPlannedRequests: "Planned requests",
    statProbesEach: "Probes per provider",
    statPerRequest: "per request",
    runConfigTitle: "Run configuration",
    runConfigBody: "Suite, limits and request budget for this run.",
  },
  fa: {
    brandSubtitle: "اثرانگشت‌گیری محلی پروایدرها",
    consoleTitle: "کنسول اعتبارسنجی",
    navProviders: "پروایدرها",
    navRun: "اجرای تست",
    navResults: "نتیجه‌ها",
    navUpdates: "به‌روزرسانی",
    localPill: "بدون حساب · بدون ردیابی",
    languageLabel: "زبان",
    providersTitle: "پروایدرها",
    providersIntro:
      "آدرس سرویسی را وارد کن که می‌خواهی بررسی شود. کلیدت در حافظهٔ همین جلسه می‌ماند و فقط به همان آدرس ارسال می‌شود.",
    add: "افزودن پروایدر",
    presetTitle: "انتخاب پروایدر",
    primaryTarget: "هدف اصلی",
    comparisonFallback: "مقایسه / جایگزین",
    order: "ترتیب",
    up: "بالا",
    down: "پایین",
    remove: "حذف",
    label: "نام نمایشی",
    baseUrl: "آدرس پایه",
    claimedModel: "مدل ادعایی",
    apiKey: "کلید API",
    apiKeyPlaceholder: "برای مدل لوکال خالی بگذار",
    testConnection: "تست اتصال",
    testingConnection: "در حال تست...",
    testingConnectionStatus: "در حال تست اتصال...",
    notTested: "هنوز تست نشده",
    showKeys: "نمایش کلیدها در این جلسه",
    runTitle: "اجرای تست مدل",
    probeSuite: "مجموعه تست‌ها",
    quick: "سریع · 8 تست",
    full: "کامل · 16 تست",
    stress: "آزمایشگاه استرس · 12 تست",
    timeout: "مهلت هر درخواست",
    timeout15: "۱۵ ثانیه",
    timeout30: "۳۰ ثانیه",
    timeout60: "۶۰ ثانیه",
    runFingerprint: "اجرای تست مدل",
    stop: "توقف بعد از تست جاری",
    progressReady: "هر پروایدر جدا تست می‌شود تا نتیجه با جایگزین قاطی نشود.",
    stopping: "بعد از تست جاری متوقف می‌شود...",
    fallbackButton: "تست مسیریابی جایگزین",
    fallbackChecking: "در حال بررسی جایگزین...",
    fallbackHint: "برای تست جایگزین خودکار، پروایدر دوم اضافه کن.",
    fallbackLogLabel: "تلاش‌های جایگزین",
    resultsTitle: "نتیجه اثر انگشت‌گیری",
    resultsIntro: "درصدها شباهت آزمایشی کالیبره‌نشده بر اساس شواهد هستند، نه اثبات نسخه دقیق مدل.",
    exportMarkdown: "خروجی Markdown",
    copyJson: "کپی JSON",
    checkSettings: "تنظیمات پروایدر را بررسی کن.",
    noResultsKicker: "یک پروایدر تنظیم کن",
    noResultsTitle: "هنوز نتیجه‌ای نیست",
    noResultsBefore: "در بخش پروایدرها، آدرس سرویس و مدل ادعایی را وارد کن",
    noResultsAfter:
      " و بعد تست را شروع کن. تست‌ها فقط به آدرس پایه واردشده ارسال می‌شوند.",
    inspectorTitle: "بازرس نشست",
    sessionStatus: "وضعیت نشست",
    recentRuns: "اجراهای اخیر",
    noRecentRuns: "هنوز اجرای کاملی در این فضای کاری ذخیره نشده است.",
    securityTitle: "مدل امنیتی لوکال",
    securityBody:
      "بدون حساب و بدون ردیابی. کلید API فقط در حافظهٔ همین جلسه می‌ماند و فقط به آدرسی که وارد کرده‌ای ارسال می‌شود. امتیازها تا زمان وجود دیتاست برچسب‌دار، آزمایشی می‌مانند.",
    stepConfigureBody: "آدرس سرویس و مدل ادعایی را وارد کن.",
    stepRunBody: "تست‌های انتخاب‌شده را برای هر پروایدر به‌صورت جدا اجرا کن.",
    stepReviewBody: "امتیازها، شواهد، ناسازگاری متادیتا و تغییر رفتار را قبل از اعتماد بررسی کن.",
    configuredProviders: "پروایدرهای تنظیم‌شده",
    claimedFamily: "خانواده ادعایی",
    confidence: "اطمینان",
    mostLikely: "شباهت آزمایشی خانواده‌ها (غیرکالیبره)",
    evidence: "شواهد",
    noEvidence: "در این اجرا شاهد مشخصی برای یک خانواده جمع‌آوری نشد.",
    compareTitle: "مقایسه پروایدرها",
    benchmarkTitle: "مقایسه بنچمارک",
    bmSuccess: "موفق",
    bmTokensPerSec: "توکن/ثانیه",
    bmErrorRate: "نرخ خطا",
    bmJson: "JSON",
    bmInstruction: "پیروی از دستور",
    bmFunction: "فراخوانی تابع",
    bmQuality: "کیفیت",
    trustTitle: "اعتماد به پروایدر",
    trustSummary: "امتیاز {score} از ۱۰۰ (اطمینان {confidence}) از {ok} از {total} کاوش موفق در {runs} اجرای ذخیره‌شده؛ {alerts} هشدار تغییر رفتار.",
    trustCompatibility: "سازگاری با ادعا",
    trustReliability: "پایداری سرویس",
    trustEvidence: "قدرت شواهد",
    trustLatencyStability: "ثبات تأخیر",
    trustConsistency: "ثبات رفتاری",
    family: "خانواده",
    probeExecutions: "نتایج تست‌ها",
    probe: "تست",
    status: "وضعیت",
    latency: "زمان پاسخ",
    rawModel: "مدل برگشتی",
    finishReason: "پایان پاسخ",
    responseId: "شناسه پاسخ",
    reasoningOnly: "فقط متن استدلال برگشته و متن پاسخ نهایی وجود ندارد.",
    answer: "پاسخ",
    viewAnswer: "مشاهده پاسخ",
    emptyResponse: "پاسخ خالی",
    requestFailed: "درخواست ناموفق بود.",
    footerSecurity:
      "حریم خصوصی از ابتدا؛ درخواست‌ها فقط به سرویس‌هایی که تنظیم می‌کنید ارسال می‌شوند.",
    footerScores: "امتیازها بر اساس رفتار، سرعت، خطاها و نشانه‌های هویت تخمین زده می‌شوند.",
    verdictConsistent: "ادعا سازگار به نظر می‌رسد",
    verdictMixed: "شواهد دوپهلو است",
    verdictInconsistent: "ادعا ناسازگار به نظر می‌رسد",
    verdictInconclusive: "نامشخص",
    ok: "موفق",
    targetProvider: "پروایدر هدف",
    backupProvider: "پروایدر پشتیبان",
    provider: "پروایدر",
    moveUp: "انتقال {label} به بالا",
    moveDown: "انتقال {label} به پایین",
    removeProvider: "حذف {label}",
    removeConfirm: "برای تأیید حذف {label} دوباره کلیک کنید",
    baseUrlRequired: "{label}: آدرس پایه لازم است.",
    modelRequired: "{label}: شناسه مدلی که به اندپوینت فرستاده می‌شود لازم است.",
    baseUrlInvalidProtocol: "{label}: آدرس پایه باید با http:// یا https:// شروع شود.",
    baseUrlInvalid: "{label}: آدرس پایه معتبر نیست.",
    connectedIn: "متصل شد در {ms} میلی‌ثانیه{raw}.",
    testingProvider: "در حال تست {label}: تست {current} از {total} ({id})",
    runStopped: "اجرا بعد از تست جاری متوقف شد. نتایج ناقص نمایش داده می‌شوند.",
    runComplete: "تست مدل کامل شد. پیش از اعتماد به امتیاز، شواهد را بررسی کن.",
    runFailed: "اجرای تست مدل ناموفق بود.",
    fallbackStarted: "بررسی جایگزین شروع شد. حالت تست مدل برای هر پروایدر جدا می‌ماند.",
    fallbackSuccess: "{label}: موفق در {ms} میلی‌ثانیه.",
    fallbackFailure: "{label}: {kind}{status}.",
    fallbackAccepted: "پاسخ پذیرفته‌شده از {label} آمد.",
    fallbackNone: "هیچ پروایدر‌ی پاسخ پذیرفته‌شده نداد.",
    fallbackFailed: "بررسی جایگزین ناموفق بود.",
    jsonCopied: "گزارش JSON در کلیپ‌بورد کپی شد.",
    copyFailed: "کپی در کلیپ‌بورد ناموفق بود. از خروجی Markdown استفاده کن.",
    updatesTitle: "به‌روزرسانی‌ها",
    updatesIntro:
      "فقط وقتی روی دکمه کلیک می‌کنی، انتشارهای گیت‌هاب بررسی می‌شوند. چیزی به سرور ModelMirage ارسال نمی‌شود.",
    updatesNotChecked: "هنوز انتشارها بررسی نشده‌اند.",
    githubRepository: "ریپوی گیت‌هاب",
    currentVersion: "نسخه فعلی",
    checkingUpdates: "در حال بررسی انتشارهای گیت‌هاب...",
    checkUpdates: "بررسی به‌روزرسانی",
    updateAvailable: "نسخه {latest} منتشر شده است. نسخه فعلی تو {current} است.",
    updateUpToDate: "روی آخرین نسخه هستی ({version}).",
    downloadUpdate: "دانلود نسخه جدید",
    viewRelease: "مشاهده Release",
    updateRepoRequired: "یک ریپوی گیت‌هاب مثل owner/model-mirage وارد کن.",
    updateCheckFailed: "بررسی به‌روزرسانی ناموفق بود. {message}",
    officialRepository: "ریپوی رسمی",

    updateNotConfigured: "این نسخه هنوز با ریپوی رسمی پیکربندی نشده است.",
    protocol: "پروتکل اتصال",
    protocolOpenAi: "سازگار با OpenAI",
    protocolAnthropic: "Anthropic Messages",
    protocolGemini: "Google Gemini",
    rounds: "تعداد دور تست",
    oneRound: "۱ دور",
    twoRounds: "۲ دور",
    evidenceQuality: "کیفیت شواهد",
    scoreBreakdown: "تفکیک امتیازها (آزمایشی)",
    antiSpoofingTitle: "نشانه‌های ضدجعل",
    noAntiSpoofing:
      "در این اجرا ناسازگاری مشاهده نشد. نبودن نشانه، اثبات اصالت نیست.",
    consensusTitle: "اجماع چندموتوره",
    routingTitle: "تحلیل مسیریابی پنهان",
    explanationTitle: "اعتبارسنجی توضیح‌پذیر",
    supportingEvidence: "شواهد موافق",
    opposingEvidence: "شواهد مخالف",
    missingDataTitle: "داده‌های مفقود",
    familyMatch: "تطابق خانواده",
    exactModelMatch: "تطابق دقیق مدل",
    providerMatch: "تطابق ارائه‌دهنده",
    versionMatch: "تطابق نسخه",
    behavioralSimilarity: "شباهت رفتاری",
    capabilitySimilarity: "شباهت توانمندی",
    metadataConsistency: "سازگاری فراداده",
    infrastructureSimilarity: "شباهت زیرساخت",
    insufficientEvidence: "شواهد ناکافی",
    exportCsv: "خروجی CSV",
    exportPdf: "خروجی PDF",
    searchProviders: "جست‌وجوی پروایدر",
    sidebarStatus: "محیط اعتبارسنجی لوکال",
    datasetVersion: "دیتاست مرجع",
    calibrationState: "امتیازدهی آزمایشی و غیرکالیبره",
    workspaceLabel: "محیط کاری",
    openNav: "بازکردن ناوبری",
    closeNav: "بستن ناوبری",
    notifications: "وضعیت محیط کاری",
    notifProviders: "{n} پروایدر تنظیم شده است",
    notifProvidersSub: "اتصال پروایدرها را بررسی کن",
    notifAnalyses: "{n} تحلیل ذخیره شده است",
    notifAnalysesSub: "شواهد و تاریخچه را باز کن",
    notifSettings: "تنظیمات برنامه",
    notifSettingsSub: "نسخه و تنظیمات به‌روزرسانی",
    navBadgeLocal: "لوکال",
    navDashboard: "داشبورد",
    dashNoRun: "هنوز اجرایی انجام نشده است. یک تست مدل اجرا کن تا حکم اینجا نمایش داده شود.",
    dashQuickRun: "اجرای سریع",
    dashLiveLog: "لاگ زنده تست‌ها",
    filterAll: "همه",
    filterConnected: "متصل",
    filterUntested: "تست‌نشده",
    filterError: "خطادار",
    heroBody:
      "یک مجموعه تست کوچک را به هر آدرس سازگار با OpenAI بفرست و شواهد رفتاری، زمان پاسخ و فراداده را لوکال و با کلید خودت مقایسه کن.",
    heroCardTitle: "ادعا در برابر مشاهده",
    kpiProviders: "پروایدرهای تست‌شده",
    kpiExecutions: "اجراهای تست",
    kpiSuccessful: "تست‌های موفق",
    kpiAvgLatency: "میانگین زمان پاسخ",
    kpiTokens: "توکن‌های گزارش‌شده",
    noRunData: "هنوز اجرا نشده",
    blindMode: "تشخیص کور",
    blindHint: "هویت ادعایی تا بعد از جمع‌آوری شواهد از موتور امتیازدهی پنهان می‌ماند.",
    maxRequests: "حداکثر تعداد درخواست",
    tokenBudget: "سقف توکن (۰ یعنی بدون سقف لوکال)",
    requestLimitExceeded: "سقف تعداد درخواست رد می‌شود. تعداد تست، دور یا پروایدر را کم کن.",
    tokenBudgetExceeded: "سقف توکن پر شد. اجرا در دستگاه تو متوقف شد.",
    driftTitle: "سازگاری و تغییر رفتار",
    driftFamilyChange: "خانواده برتر از {from} به {to} تغییر کرد.",
    driftStatusChange: "وضعیت از {from} به {to} تغییر کرد.",
    driftEvidenceChange: "کیفیت شواهد از {from} به {to} تغییر کرد.",
    driftCapabilityChange: "شباهت توانمندی از {from} به {to} تغییر کرد.",
    driftLatencyChange: "میانگین زمان پاسخ از {from} به {to} تغییر کرد.",
    driftNoData: "یک پروایدر را دو بار تست کن تا تغییر رفتار آن در طول زمان مقایسه شود.",
    driftNoAlerts: "هر دو اجرای ذخیره‌شده هم‌خوان‌اند؛ نشانه‌ای از تغییر رفتار دیده نشد.",
    requestLimitCapped: "سقف درخواست پر شد: اجرا بعد از {n} تست برای هر پروایدر متوقف شد. سقف را بالا ببر یا مجموعه تست کوچک‌تری انتخاب کن.",
    classifierConfidence: "اطمینان طبقه‌بند",
    calibratedProbability: "احتمال کالیبره‌شده",
    statusStrong: "تطابق قوی",
    statusLikely: "تطابق محتمل",
    statusPartial: "تطابق نسبی",
    statusMismatch: "ناسازگاری تشخیص داده شد",
    statusUnknown: "مدل ناشناخته",
    statusInconclusive: "نامشخص",
    navGroupWorkspace: "فضای کاری",
    navGroupSystem: "سیستم",
    leadProviders: "اندپوینت‌هایی که بررسی می‌کنی، همراه وضعیت اتصالشان.",
    leadRun: "مجموعه تست و محدودیت‌ها را انتخاب کن و هر پروایدر را جدا اجرا کن.",
    leadResults: "برآوردهای مبتنی بر شواهد برای آخرین اجرا.",
    leadUpdates: "بررسی نسخه‌ها، فقط وقتی خودت درخواست کنی.",
    searchPlaceholder: "جست‌وجوی پروایدر یا صفحه",
    searchEmpty: "چیزی با این جست‌وجو پیدا نشد.",
    searchPages: "صفحه‌ها",
    searchProvidersGroup: "پروایدرها",
    quickActions: "دسترسی سریع",
    systemStatus: "وضعیت سیستم",
    sysScoring: "امتیازدهی",
    sysStorage: "اجراهای ذخیره‌شده",
    noProviderMatch: "هیچ پروایدری با این فیلتر پیدا نشد.",
    clearFilters: "پاک‌کردن فیلترها",
    statConfigured: "از {n} پروایدر تنظیم‌شده",
    statPerProvider: "{n} در هر پروایدر",
    statSuccessRate: "نرخ موفقیت {p}",
    plannedRequests: "{n} درخواست برنامه‌ریزی‌شده",
    statBackups: "{n} مقایسه / جایگزین",
    statOfTotal: "از {n} پروایدر",
    statTesting: "{n} در حال تست",
    statAllChecked: "همه اندپوینت‌ها بررسی شده‌اند",
    statNoErrors: "بدون خطای اتصال",
    statPlannedRequests: "درخواست برنامه‌ریزی‌شده",
    statProbesEach: "تست برای هر پروایدر",
    statPerRequest: "برای هر درخواست",
    runConfigTitle: "تنظیمات اجرا",
    runConfigBody: "مجموعه تست، محدودیت‌ها و بودجه درخواست این اجرا.",
  },
} as const;

type Strings = { [Key in keyof (typeof STRINGS)["en"]]: string };

const FALLBACK_PROBE: Probe = {
  id: "fallback-check",
  category: "knowledge",
  prompt: "Reply with exactly: fallback ok",
  maxTokens: 24,
};

const CONNECTION_PROBE: Probe = {
  id: "connection-check",
  category: "knowledge",
  prompt: "Reply with exactly: ok",
  maxTokens: 8,
};

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in restricted browser contexts; the app still works in-memory.
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore unavailable storage.
  }
}

const SNAPSHOT_STATUSES = new Set([
  "strong-match",
  "likely-match",
  "partial-match",
  "mismatch-detected",
  "unknown-model",
  "inconclusive",
]);

function isRunSnapshot(value: unknown): value is RunSnapshot {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (typeof item.verificationId !== "string" || typeof item.providerId !== "string") return false;
  if (typeof item.providerLabel !== "string" || typeof item.claimedModel !== "string") return false;
  if (typeof item.timestamp !== "string" || Number.isNaN(Date.parse(item.timestamp))) return false;
  if (typeof item.status !== "string" || !SNAPSHOT_STATUSES.has(item.status)) return false;
  if (typeof item.topFamily !== "string") return false;
  if (typeof item.evidenceQuality !== "number" || !Number.isFinite(item.evidenceQuality)) return false;
  if (typeof item.successfulProbes !== "number" || typeof item.totalProbes !== "number") return false;
  return true;
}

/**
 * Reads the stored run history defensively: localStorage is user-editable and
 * can also hold snapshots written by an older schema, and a malformed entry
 * used to crash the dashboard on first render.
 */
function parseRunHistory(raw: string | null): RunSnapshot[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRunSnapshot);
  } catch {
    return [];
  }
}

const PROVIDERS_STORAGE_KEY = "modelmirage-providers";

/**
 * Restores the saved endpoint configuration. Secrets are deliberately never
 * written to storage, so a restored provider always starts with an empty key.
 */
function parseProviders(raw: string | null): ProviderDraft[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const item = entry as Record<string, unknown>;
      if (typeof item.id !== "string" || typeof item.baseUrl !== "string" || typeof item.model !== "string") return [];
      const protocol =
        item.protocol === "anthropic" || item.protocol === "gemini" || item.protocol === "openai-compatible"
          ? item.protocol
          : undefined;
      return [
        {
          id: item.id,
          label: typeof item.label === "string" && item.label.trim() ? item.label : item.id,
          baseUrl: item.baseUrl,
          model: item.model,
          protocol,
          claimedModel: typeof item.claimedModel === "string" ? item.claimedModel : undefined,
          claimedProvider: typeof item.claimedProvider === "string" ? item.claimedProvider : undefined,
          blind: item.blind === true ? true : undefined,
          apiKey: "",
        } satisfies ProviderDraft,
      ];
    });
  } catch {
    return [];
  }
}

function toStoredProvider(provider: ProviderDraft): Omit<ProviderDraft, "apiKey"> {
  // Drop the key explicitly: only endpoint configuration is persisted.
  const { apiKey: _apiKey, ...rest } = provider;
  return rest;
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function initialProviders(locale: Locale): ProviderDraft[] {
  const t = STRINGS[locale];
  return [
    {
      id: "target-1",
      label: t.targetProvider,
      baseUrl: "",
      model: "",
      apiKey: "",
      protocol: "openai-compatible",
    },
  ];
}

function toConfig(provider: ProviderDraft): ProviderConfig {
  const claimedModel = provider.model.trim() || undefined;
  return {
    ...provider,
    model: claimedModel ?? "unknown",
    claimedModel,
    apiKey: provider.apiKey.trim() || undefined,
  };
}

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.split(`{${key}}`).join(String(value)),
    template,
  );
}

function formatNumber(locale: Locale, value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale === "fa" ? "fa-IR-u-nu-latn" : "en-US", {
    maximumFractionDigits,
  }).format(value);
}

function formatPercent(locale: Locale, value: number): string {
  return new Intl.NumberFormat(locale === "fa" ? "fa-IR-u-nu-latn" : "en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / 100);
}

function localizeEvidence(text: string, locale: Locale): string {
  if (locale === "en") return text;
  const replacements: Array<[RegExp, (match: RegExpExecArray) => string]> = [
    [/^Claimed model name initially maps to (.+)\.$/, (m) => `نام مدل ادعایی در ابتدا با ${m[1]} مرتبط شد.`],
    [/^(\S+) returned a substantive answer\.$/, (m) => `${m[1]} پاسخ کامل برگرداند.`],
    [/^(\S+) returned valid JSON\.$/, (m) => `${m[1]} خروجی JSON معتبر برگرداند.`],
    [/^(\S+) self-identifies as (.+), which differs from the claim\.$/, (m) => `${m[1]} خودش را ${m[2]} معرفی کرد که با ادعای مدل فرق دارد.`],
    [/^(\S+) self-identifies as (.+)\.$/, (m) => `${m[1]} خودش را ${m[2]} معرفی کرد.`],
    [/^(\S+) does not self-identify as (.+)\.$/, (m) => `${m[1]} خودش را ${m[2]} معرفی نکرد.`],
    [/^(\S+) did not provide a recognizable family identity\.$/, (m) => `${m[1]} هویت خانوادگی مشخصی ارائه نکرد.`],
    [/^(\S+) failed \((.+)\)\.$/, (m) => `${m[1]} ناموفق بود (${m[2]}).`],
  ];
  for (const [pattern, replace] of replacements) {
    const match = pattern.exec(text);
    if (match) return replace(match);
  }
  return text;
}

const serverIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="3" y="4" width="18" height="7" rx="2" />
    <rect x="3" y="13" width="18" height="7" rx="2" />
    <path d="M7 7.5h.01M7 16.5h.01" strokeLinecap="round" />
  </svg>
);
const playIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" stroke="none" />
  </svg>
);
const shieldCheckIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V6l7-3Z" strokeLinejoin="round" />
    <path d="m9 12 2.2 2.2L15.5 10" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const clockIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.2 1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const tokenIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <ellipse cx="12" cy="5.5" rx="8" ry="3" />
    <path d="M4 5.5V12c0 1.7 3.6 3 8 3s8-1.3 8-3V5.5" />
    <path d="M4 12v6.5c0 1.7 3.6 3 8 3s8-1.3 8-3V12" />
  </svg>
);

function EvidenceGauge({ value, label, caption }: { value: number; label: string; caption: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  const offset = 251 - (251 * clamped) / 100;
  const gradId = `mm-gauge-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <div className="gauge-wrap">
      <svg viewBox="0 0 200 112" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8B5CFF" />
            <stop offset="0.55" stopColor="#3E9BFF" />
            <stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M20 102 A80 80 0 0 1 180 102" stroke="currentColor" strokeOpacity="0.12" strokeWidth="14" strokeLinecap="round" />
        <path
          className="gauge-arc"
          d="M20 102 A80 80 0 0 1 180 102"
          stroke={`url(#${gradId})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={251}
          style={{ "--gauge-offset": offset } as CSSProperties}
        />
      </svg>
      <div className="gauge-center">
        <strong>{label}</strong>
        <small>{caption}</small>
      </div>
    </div>
  );
}

function sparkPoints(values: number[]): string {
  if (values.length < 2) return "0,17 120,17";
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  return values
    .map((value, index) => `${(index / (values.length - 1)) * 120},${30 - ((value - min) / range) * 24}`)
    .join(" ");
}

function Sparkline({ values, tone }: { values: number[]; tone: string }) {
  return (
    <svg className={`sparkline tone-${tone}`} viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={sparkPoints(values)}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function StatCard({
  label,
  value,
  series,
  tone,
  note,
  iconKind,
}: {
  label: string;
  value: string;
  series: number[];
  tone: "violet" | "blue" | "green" | "amber";
  note: string;
  iconKind?: "server" | "play" | "shield" | "clock" | "token";
}) {
  const icon =
    iconKind === "server" || (!iconKind && tone === "violet")
      ? serverIcon
      : iconKind === "play" || (!iconKind && tone === "blue")
        ? playIcon
        : iconKind === "shield" || (!iconKind && tone === "green")
          ? shieldCheckIcon
          : iconKind === "token"
            ? tokenIcon
            : clockIcon;
  return (
    <article className={`stat tone-${tone}`}>
      <span className="stat-icon" aria-hidden="true">{icon}</span>
      <p className="stat-label">{label}</p>
      <p className="stat-value mono">{value}</p>
      {series.length > 1 ? <Sparkline values={series} tone={tone} /> : <p className="stat-empty">{note}</p>}
    </article>
  );
}

function FamilyBars({
  families,
  locale,
  limit,
}: {
  families: ProviderAssessment["families"];
  locale: Locale;
  limit: number;
}) {
  if (!families.length) return <p className="body-text muted">-</p>;
  return (
    <div className="bars">
      {families.slice(0, limit).map((family, index) => (
        <div className="bar-row" key={family.family}>
          <div className="bar-head">
            <span>{familyLabel(family.family)}</span>
            <strong className="mono">{formatPercent(locale, family.probability)}</strong>
          </div>
          <div className="bar-track" aria-hidden="true">
            <span
              className={index === 0 ? "bar-fill lead" : "bar-fill"}
              style={{ width: `${Math.max(2, family.probability)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function App() {
  const [locale, setLocale] = useState<Locale>(() =>
    readStorage("modelmirage-lang") === "en" ? "en" : "fa",
  );
  const t: Strings = STRINGS[locale];
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    const hash = window.location.hash.replace("#", "");
    return isNavSection(hash)
      ? hash
      : "dashboard";
  });
  const [providers, setProviders] = useState<ProviderDraft[]>(() => {
    const stored = parseProviders(readStorage(PROVIDERS_STORAGE_KEY));
    return stored.length ? stored : initialProviders(locale);
  });
  const [connections, setConnections] = useState<Record<string, ConnectionStatus>>({});
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingDeleteId) return;
    const timer = setTimeout(() => setPendingDeleteId(null), 3500);
    return () => clearTimeout(timer);
  }, [pendingDeleteId]);
  const [mode, setMode] = useState<"quick" | "full" | "stress">(() => window.location.hash === "#stress" ? "stress" : "full");
  const [rounds, setRounds] = useState(2);
  const [providerQuery, setProviderQuery] = useState("");
  const [maxRequests, setMaxRequests] = useState(200);
  const [tokenBudget, setTokenBudget] = useState(0);
  const [runHistory, setRunHistory] = useState<RunSnapshot[]>(() =>
    parseRunHistory(readStorage("modelmirage-run-history")),
  );
  const [timeoutMs, setTimeoutMs] = useState(30000);
  const [showKeys, setShowKeys] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isFallbackRunning, setIsFallbackRunning] = useState(false);
  const [progress, setProgress] = useState("");
  const [liveLog, setLiveLog] = useState<LiveLine[]>([]);
  const [providerFilter, setProviderFilter] = useState<"all" | "ok" | "idle" | "error">("all");
  const [assessments, setAssessments] = useState<ProviderAssessment[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fallbackLog, setFallbackLog] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  // The update check always uses the built-in official repository (or the
  // build-time env value). There is deliberately no manual override in the
  // UI: end users should never need to type a repository slug.
  const [githubRepository, setGithubRepository] = useState(() =>
    resolveConfiguredRepository(undefined, import.meta.env.VITE_MODEL_MIRAGE_REPOSITORY as string | undefined),
  );
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateNotice, setUpdateNotice] = useState("");
  const [updateError, setUpdateError] = useState("");
  const cancelRef = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [jumpQuery, setJumpQuery] = useState("");
  const [jumpOpen, setJumpOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [preferences, setPreferences] = useState<DesktopPreferences>(() => {
    try { const saved = JSON.parse(readStorage("modelmirage-desktop") || "{}"); return { effects: saved.effects !== false, motion: saved.motion !== false }; }
    catch { return { effects: true, motion: true }; }
  });
  const [systemReducedMotion, setSystemReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReducedMotion(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => { writeStorage("modelmirage-desktop", JSON.stringify(preferences)); }, [preferences]);
  useEffect(() => { if (activeSection === "stress") setMode("stress"); }, [activeSection]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "fa" ? "rtl" : "ltr";
    document.title = locale === "fa" ? "ModelMirage | بررسی مدل" : "ModelMirage";
    writeStorage("modelmirage-lang", locale);
  }, [locale]);

  // Persisting belongs in an effect: state updaters must stay pure, and React
  // may invoke them twice (StrictMode) which used to duplicate storage writes.
  useEffect(() => {
    writeStorage("modelmirage-run-history", JSON.stringify(runHistory));
  }, [runHistory]);

  // Endpoint configuration survives a reload; API keys never leave tab memory.
  useEffect(() => {
    writeStorage(PROVIDERS_STORAGE_KEY, JSON.stringify(providers.map(toStoredProvider)));
  }, [providers]);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (isNavSection(hash)) {
        setActiveSection(hash);
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        setJumpOpen(true);
      }
      if ((event.ctrlKey || event.metaKey) && event.key === ",") {
        event.preventDefault(); selectSection("settings");
      }
      if (event.altKey && ["1", "2", "3"].includes(event.key)) {
        event.preventDefault(); selectSection(event.key === "1" ? "dashboard" : event.key === "2" ? "run" : "results");
      }
      if (event.key === "F11") {
        event.preventDefault(); void toggleFullscreen().catch(() => {});
      }
      if (event.key === "Escape") { setNotificationsOpen(false); setJumpOpen(false); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const selected = assessments[selectedIndex] ?? assessments[0];
  const visibleProviders = providers
    .map((provider, index) => ({ provider, index }))
    .filter(({ provider }) => {
      const connState = connections[provider.id]?.state ?? "idle";
      const connKey = connState === "testing" ? "idle" : connState;
      if (providerFilter !== "all" && providerFilter !== connKey) return false;
      return `${provider.label} ${provider.baseUrl} ${provider.model}`
        .toLowerCase()
        .includes(providerQuery.trim().toLowerCase());
    });
  const allExecutions = assessments.flatMap((assessment) => assessment.executions);
  const successfulExecutions = allExecutions.filter((execution) => execution.ok);
  const averageLatencyMs = successfulExecutions.length
    ? Math.round(successfulExecutions.reduce((sum, item) => sum + item.latencyMs, 0) / successfulExecutions.length)
    : null;
  const reportedTokens = allExecutions.reduce((sum, item) => sum + (item.usage?.totalTokens ?? 0), 0);
  const latencyValues = successfulExecutions.map((item) => item.latencyMs);
  const selectedHistory = selected
    ? runHistory.filter((snapshot) => snapshot.providerId === selected.providerId)
    : [];
  const driftAlerts =
    selectedHistory.length >= 2
      ? compareSnapshots(selectedHistory[selectedHistory.length - 2]!, selectedHistory[selectedHistory.length - 1]!)
      : [];
  const benchmark = useMemo(() => compareBenchmarks(assessments), [assessments]);
  const selectedTrust = useMemo(
    () => (selected ? computeProviderTrust(selected, runHistory) : null),
    [selected, runHistory],
  );
  const comparisonFamilies = useMemo(() => {
    const ids = new Set<FamilyId>();
    for (const assessment of assessments) {
      for (const family of assessment.families.slice(0, 3)) ids.add(family.family);
    }
    return [...ids];
  }, [assessments]);

  function statusText(status: ProviderAssessment["status"]): string {    switch (status) {
      case "strong-match":
        return t.statusStrong;
      case "likely-match":
        return t.statusLikely;
      case "partial-match":
        return t.statusPartial;
      case "mismatch-detected":
        return t.statusMismatch;
      case "unknown-model":
        return t.statusUnknown;
      default:
        return t.statusInconclusive;
    }
  }

  /** Evidence lines come from the scorer, engine sentences from the analyzers. */
  function localizeAnalysisItem(text: string): string {
    return localizeEngineText(localizeEvidence(text, locale), locale);
  }

  function driftDetail(alert: DriftAlert, previous: RunSnapshot, current: RunSnapshot): string {
    switch (alert.kind) {
      case "top-family-change":
        return fill(t.driftFamilyChange, {
          from: familyLabel(previous.topFamily as FamilyId),
          to: familyLabel(current.topFamily as FamilyId),
        });
      case "status-change":
        return fill(t.driftStatusChange, { from: statusText(previous.status), to: statusText(current.status) });
      case "evidence-quality-change":
        return fill(t.driftEvidenceChange, {
          from: formatPercent(locale, previous.evidenceQuality),
          to: formatPercent(locale, current.evidenceQuality),
        });
      case "capability-change":
        return fill(t.driftCapabilityChange, {
          from: previous.capabilitySimilarity === null ? "—" : formatPercent(locale, previous.capabilitySimilarity),
          to: current.capabilitySimilarity === null ? "—" : formatPercent(locale, current.capabilitySimilarity),
        });
      case "latency-change":
        return fill(t.driftLatencyChange, {
          from: previous.averageLatencyMs === null ? "—" : `${formatNumber(locale, previous.averageLatencyMs)}ms`,
          to: current.averageLatencyMs === null ? "—" : `${formatNumber(locale, current.averageLatencyMs)}ms`,
        });
      default:
        return alert.detail;
    }
  }

  function selectSection(section: NavSection) {
    setActiveSection(section);
    if (window.location.hash !== `#${section}`) window.location.hash = section;
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  }

  function changeLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    setNotice("");
  }

  function updateProvider(id: string, patch: Partial<ProviderDraft>) {
    setProviders((current) =>
      current.map((provider) => (provider.id === id ? { ...provider, ...patch } : provider)),
    );
    setConnections((current) => ({ ...current, [id]: { state: "idle", message: "" } }));
  }

  /**
   * Applies a known-provider preset (public base URL + protocol only, never
   * a key or a claimed model). The app defaults to a single target, so a
   * preset replaces the first card that is still blank or only carries a
   * previously picked preset (no model or key entered yet) instead of
   * piling up cards. Once a card has a model or key, the next preset
   * appends a comparison/fallback card.
   */
  function addProviderPreset(presetId: string) {
    const preset = getProviderPreset(presetId);
    if (!preset || isRunning) return;
    const isPresetOnly = (item: ProviderDraft): boolean =>
      !item.model.trim() &&
      !item.apiKey.trim() &&
      PROVIDER_PRESETS.some((saved) => saved.baseUrl === item.baseUrl && saved.label === item.label);
    const replaceable = providers.find(
      (item) => (!item.baseUrl.trim() && !item.model.trim()) || isPresetOnly(item),
    );
    if (replaceable) {
      setProviders(
        providers.map((item) =>
          item.id === replaceable.id
            ? { ...item, label: preset.label, baseUrl: preset.baseUrl, protocol: preset.protocol, apiKey: "" }
            : item,
        ),
      );
      setConnections((current) => {
        const next = { ...current };
        delete next[replaceable.id];
        return next;
      });
      return;
    }
    setProviders((current) => [
      ...current,
      {
        id: makeId("provider"),
        label: preset.label,
        baseUrl: preset.baseUrl,
        model: "",
        apiKey: "",
        protocol: preset.protocol,
      },
    ]);
  }

  function addProvider() {
    const id = makeId("provider");
    setProviders((current) => {
      const usedLabels = new Set(current.map((item) => item.label));
      let number = current.length + 1;
      while (usedLabels.has(`${t.provider} ${formatNumber(locale, number)}`)) number += 1;
      return [
        ...current,
        {
          id,
          label: `${t.provider} ${formatNumber(locale, number)}`,
          baseUrl: "",
          model: "",
          apiKey: "",
          protocol: "openai-compatible",
        },
      ];
    });
  }

  function removeProvider(id: string) {
    if (providers.length <= 1) return;
    // Two-step delete: the first click arms the button, the second removes.
    // A provider card holds a typed API key, so one stray click must not
    // destroy it without a chance to back out.
    if (pendingDeleteId !== id) {
      setPendingDeleteId(id);
      return;
    }
    setPendingDeleteId(null);
    setProviders((current) => current.filter((item) => item.id !== id));
    // Drop the removed provider's connection state and its result tab, so the
    // Results page never keeps showing a target that no longer exists.
    setConnections((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
    setAssessments((current) => current.filter((item) => item.providerId !== id));
    setSelectedIndex(0);
  }

  function moveProvider(id: string, direction: -1 | 1) {
    setProviders((current) => {
      const index = current.findIndex((item) => item.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      if (!item) return current;
      next.splice(nextIndex, 0, item);
      return next;
    });
  }

  function validateProviders(): string {
    for (const provider of providers) {
      if (!provider.baseUrl.trim()) return fill(t.baseUrlRequired, { label: provider.label });
      try {
        const url = new URL(provider.baseUrl.trim());
        if (!["http:", "https:"].includes(url.protocol)) {
          return fill(t.baseUrlInvalidProtocol, { label: provider.label });
        }
        // Even in the GUI, cloud-metadata and credential-embedded URLs are
        // blocked; LAN endpoints the user typed deliberately are allowed.
        const urlIssue = validateProviderUrl(provider.baseUrl.trim(), { allowPrivate: true });
        if (urlIssue) return `${fill(t.baseUrlInvalid, { label: provider.label })} ${urlIssue}`;
      } catch {
        return fill(t.baseUrlInvalid, { label: provider.label });
      }
      // The endpoint needs a real model id; sending "unknown" only produces a
      // confusing 400/404 later.
      if (!provider.model.trim()) return fill(t.modelRequired, { label: provider.label });
    }
    return "";
  }

  async function testConnection(provider: ProviderDraft) {
    const baseUrl = provider.baseUrl.trim();
    if (!baseUrl) {
      setConnections((current) => ({
        ...current,
        [provider.id]: { state: "error", message: fill(t.baseUrlRequired, { label: provider.label }) },
      }));
      return;
    }
    try {
      const url = new URL(baseUrl);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid protocol");
    } catch {
      setConnections((current) => ({
        ...current,
        [provider.id]: { state: "error", message: fill(t.baseUrlInvalid, { label: provider.label }) },
      }));
      return;
    }
    setConnections((current) => ({
      ...current,
      [provider.id]: { state: "testing", message: t.testingConnectionStatus },
    }));
    if (!provider.model.trim()) {
      setConnections((current) => ({
        ...current,
        [provider.id]: { state: "error", message: fill(t.modelRequired, { label: provider.label }) },
      }));
      return;
    }
    try {
      const result = await executeProbe(toConfig(provider), CONNECTION_PROBE, { timeoutMs });
      if (result.ok) {
        setConnections((current) => ({
          ...current,
          [provider.id]: {
            state: "ok",
            message: fill(t.connectedIn, {
              ms: formatNumber(locale, result.latencyMs),
              raw: result.rawModel ? ` (${result.rawModel})` : "",
            }),
          },
        }));
      } else {
        setConnections((current) => ({
          ...current,
          [provider.id]: {
            state: "error",
            message: result.error?.message ?? t.requestFailed,
          },
        }));
      }
    } catch (caught) {
      setConnections((current) => ({
        ...current,
        [provider.id]: {
          state: "error",
          message: caught instanceof Error ? caught.message : t.requestFailed,
        },
      }));
    }
  }

  async function runFingerprint() {
    const validation = validateProviders();
    if (validation) {
      setError(validation);
      setNotice("");
      return;
    }

    cancelRef.current = false;
    setError("");
    setNotice("");
    setAssessments([]);
    setFallbackLog([]);
    setLiveLog([]);
    setSelectedIndex(0);
    setIsRunning(true);
    setProgress(t.progressReady);

    try {
      const baseProbes = getProbeSuite(mode);
      const jobs = Array.from({ length: rounds }, (_, roundIndex) =>
        buildAdaptiveSuite(baseProbes, { seed: 42, round: roundIndex + 1 }).map((probe) => ({
          probe,
          round: roundIndex + 1,
        })),
      ).flat();
      // `maxRequests` is a hard per-provider cap, exactly like the CLI runner.
      // The run is truncated instead of rejected, so a user with a large suite
      // still gets evidence from the probes the budget allows.
      const cappedJobs = Number.isFinite(maxRequests) && maxRequests > 0 ? jobs.slice(0, maxRequests) : jobs;
      const capped = cappedJobs.length < jobs.length;
      let spentTokens = 0;
      let budgetStopped = false;
      let limitStopped = false;
      const nextAssessments: ProviderAssessment[] = [];

      for (const draft of providers) {
        const provider = toConfig(draft);
        const executions = [];
        for (const [index, job] of cappedJobs.entries()) {
          if (cancelRef.current) break;
          setProgress(
            fill(t.testingProvider, {
              label: provider.label,
              current: formatNumber(locale, index + 1),
              total: formatNumber(locale, cappedJobs.length),
              id: job.probe.id,
            }),
          );
          const execution = await executeProbe(provider, job.probe, { timeoutMs });
          executions.push({
            ...execution,
            expectedContains: job.probe.expectedContains,
            expectedExact: job.probe.expectedExact,
            expectedPattern: job.probe.expectedPattern,
            forbiddenContains: job.probe.forbiddenContains,
            round: job.round,
            temperature: execution.temperature ?? job.probe.temperature,
            topP: execution.topP ?? job.probe.topP,
          });
          spentTokens += execution.usage?.totalTokens ?? 0;
          setLiveLog((prev) => [
            ...prev.slice(-59),
            {
              probeId: job.probe.id,
              ok: execution.ok,
              latencyMs: execution.latencyMs,
              time: new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-nu-latn" : "en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
              }).format(new Date()),
            },
          ]);
          if (tokenBudget > 0 && spentTokens >= tokenBudget) {
            budgetStopped = true;
            limitStopped = true;
            setProgress(t.tokenBudgetExceeded);
            break;
          }
        }
        const assessment = assessProvider(provider, executions);
        nextAssessments.push(assessment);
        setAssessments([...nextAssessments]);
        if (cancelRef.current || limitStopped) break;
      }

      if (nextAssessments.length) {
        const snapshots = nextAssessments.map((assessment) => createSnapshot(assessment));
        setRunHistory((current) => [...current, ...snapshots].slice(-100));
      }

      setSelectedIndex(0);
      setNotice(
        budgetStopped
          ? t.tokenBudgetExceeded
          : cancelRef.current
            ? t.runStopped
            : capped
              ? fill(t.requestLimitCapped, { n: formatNumber(locale, cappedJobs.length) })
              : t.runComplete,
      );
      if (nextAssessments.length) {
        setActiveSection("results");
        if (window.location.hash !== "#results") window.location.hash = "results";
        requestAnimationFrame(() => window.scrollTo({ top: 0 }));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t.runFailed);
    } finally {
      setIsRunning(false);
      setProgress("");
    }
  }

  async function runFallbackCheck() {
    const validation = validateProviders();
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    setNotice("");
    setIsFallbackRunning(true);
    setFallbackLog([t.fallbackStarted]);
    try {
      const result = await executeWithFallback(providers.map(toConfig), FALLBACK_PROBE, (provider, probe) =>
        executeProbe(provider, probe, { timeoutMs }),
      );
      const lines = result.attempts.map((attempt) => {
        const { execution } = attempt;
        const provider = providers.find((item) => item.id === attempt.providerId);
        const label = provider?.label ?? attempt.providerId;
        return execution.ok
          ? fill(t.fallbackSuccess, { label, ms: formatNumber(locale, execution.latencyMs) })
          : fill(t.fallbackFailure, {
              label,
              kind: execution.error?.kind ?? "error",
              status: execution.error?.status ? ` (${formatNumber(locale, execution.error.status)})` : "",
            });
      });
      lines.push(
        result.providerUsed
          ? fill(t.fallbackAccepted, { label: result.providerUsed.label })
          : t.fallbackNone,
      );
      setFallbackLog(lines);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t.fallbackFailed);
    } finally {
      setIsFallbackRunning(false);
    }
  }

  function exportMarkdown() {
    if (!assessments.length) return;
    const blob = new Blob([renderMarkdownReport(assessments)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelmirage-report.md";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsv() {
    if (!assessments.length) return;
    // The byte-order mark keeps Excel from mangling Persian answer previews.
    const csv = `\uFEFF${renderCsvReport(assessments)}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelmirage-report.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportPdf() {
    if (!assessments.length) return;
    try {
      // pdf-lib is only needed here; loading it lazily keeps it out of the
      // initial bundle that every first paint has to download and parse.
      const { downloadPdfReport } = await import("./pdfReport");
      await downloadPdfReport(assessments);
      setNotice(t.runComplete);
    } catch {
      setError(t.requestFailed);
    }
  }

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(assessments, null, 2));
      setNotice(t.jsonCopied);
    } catch {
      setError(t.copyFailed);
    }
  }

  async function checkUpdates() {
    const repo = resolveConfiguredRepository(
      undefined,
      import.meta.env.VITE_MODEL_MIRAGE_REPOSITORY as string | undefined,
    );
    setGithubRepository(repo);
    setUpdateError("");
    setUpdateNotice("");
    setUpdateInfo(null);

    if (!repo) {
      setUpdateError(t.updateRepoRequired);
      return;
    }
    if (repo === GITHUB_REPOSITORY_PLACEHOLDER) {
      setUpdateError(t.updateNotConfigured);
      return;
    }

    setIsCheckingUpdates(true);
    try {
      const info = await checkForUpdates(repo, APP_VERSION);
      setUpdateInfo(info);
      if (!info.updateAvailable) {
        setUpdateNotice(fill(t.updateUpToDate, { version: info.currentVersion }));
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t.requestFailed;
      setUpdateError(fill(t.updateCheckFailed, { message }));
    } finally {
      setIsCheckingUpdates(false);
      requestAnimationFrame(() => document.getElementById("updates")?.scrollIntoView({ block: "start" }));
    }
  }

  function renderTerminal(limit: number) {
    return (
      <div className="log" aria-label={t.dashLiveLog}>
        <div className="log-head">
          <span className="mono" dir="ltr">
            session.log
          </span>
          <span className="log-count mono">{formatNumber(locale, liveLog.length)}</span>
        </div>
        {liveLog.length ? (
          <ol className="log-body">
            {liveLog.slice(-limit).map((line, index) => (
              <li className="log-line" key={`${line.probeId}-${line.time}-${index}`}>
                <span className="log-time mono" dir="ltr">
                  {line.time}
                </span>
                <span className={line.ok ? "log-ok" : "log-err"}>{line.ok ? t.ok : "ERR"}</span>
                <span className="log-id mono" dir="ltr">
                  {line.probeId}
                </span>
                <span className="log-ms mono" dir="ltr">
                  {formatNumber(locale, line.latencyMs)}ms
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="log-empty">{t.noRunData}</p>
        )}
      </div>
    );
  }

  const connectedCount = providers.filter((provider) => connections[provider.id]?.state === "ok").length;
  const plannedRequests = providers.length * getProbeSuite(mode).length * rounds;
  const probesPerProvider = getProbeSuite(mode).length;
  const testingCount = providers.filter((provider) => connections[provider.id]?.state === "testing").length;
  const untestedCount = providers.filter((provider) => {
    const state = connections[provider.id]?.state ?? "idle";
    return state === "idle" || state === "testing";
  }).length;
  const connectionErrorCount = providers.filter((provider) => connections[provider.id]?.state === "error").length;
  const jumpNeedle = jumpQuery.trim().toLowerCase();
  const pageMatches = NAVIGATION.map(item => [item.key, item[locale]] as [NavSection, string])
    .filter(([key, label]) => !jumpNeedle || `${key} ${label}`.toLowerCase().includes(jumpNeedle));
  const providerMatches = jumpNeedle
    ? providers
        .filter((provider) =>
          `${provider.label} ${provider.baseUrl} ${provider.model}`.toLowerCase().includes(jumpNeedle),
        )
        .slice(0, 5)
    : [];
  const jumpHasResults = pageMatches.length + providerMatches.length > 0;

  function goToProviderFromSearch(provider: ProviderDraft) {
    setProviderFilter("all");
    setProviderQuery(provider.label);
    selectSection("providers");
    setJumpQuery("");
    setJumpOpen(false);
  }

  function submitSearch() {
    const firstPage = pageMatches[0];
    const firstProvider = providerMatches[0];
    if (firstPage) {
      selectSection(firstPage[0]);
      setJumpQuery("");
      setJumpOpen(false);
      return;
    }
    if (firstProvider) goToProviderFromSearch(firstProvider);
  }

  const referenceNav = ["workspace", "intelligence", "system"].flatMap(group =>
    NAVIGATION.filter(item => item.group === group).map(item => ({ ...item, label: item[locale], icon: <item.icon /> }))
  );

  return (
    <div className="app desktop-app" data-section={activeSection} data-motion={preferences.motion && !systemReducedMotion ? "full" : "reduced"}>
      <WindowBar locale={locale} />
      {mobileNavOpen ? <button type="button" className="ref-nav-backdrop" aria-label={t.closeNav} onClick={() => setMobileNavOpen(false)} /> : null}
      <aside className={`rail${mobileNavOpen ? " mobile-open" : ""}`}>
        <a className="brand" href="#dashboard" onClick={() => { selectSection("dashboard"); setMobileNavOpen(false); }} aria-label="ModelMirage">
          <span className="brand-mark"><BrandMarkM /></span>
          <span className="brand-text"><strong>ModelMirage</strong><small>{t.brandSubtitle}</small></span>
          <button className="ref-nav-close" type="button" aria-label={t.closeNav} onClick={(event) => { event.preventDefault(); setMobileNavOpen(false); }}><CloseIcon /></button>
        </a>
        <div className="workspace-switch"><span className="workspace-glyph">M</span><span><strong>{locale === "fa" ? "فضای کاری محلی" : "Local workspace"}</strong><small>{locale === "fa" ? "تحلیل هوش مصنوعی" : "Intelligence console"}</small></span><span className="workspace-online" /></div>
        <nav className="rail-nav" aria-label={t.workspaceLabel}>
          {referenceNav.map((item, index) => (
            <div className="rail-entry" key={item.key}>
            {index === 0 || referenceNav[index - 1]?.group !== item.group ? <p className="rail-group">{item.group === "workspace" ? (locale === "fa" ? "فضای کاری" : "WORKSPACE") : item.group === "intelligence" ? (locale === "fa" ? "آزمایشگاه هوش" : "INTELLIGENCE") : (locale === "fa" ? "سیستم" : "SYSTEM")}</p> : null}
            <a
              key={item.label}
              href={`#${item.key}`}
              className={referenceNav.findIndex((nav) => nav.key === activeSection) === index ? "rail-item active" : "rail-item"}
              aria-current={referenceNav.findIndex((nav) => nav.key === activeSection) === index ? "page" : undefined}
              aria-label={item.label}
              onClick={() => { selectSection(item.key); setMobileNavOpen(false); }}
            >
              <span className="rail-icon">{item.icon}</span><span className="rail-text">{item.label}</span>
              {item.key === "run" ? <span className="rail-key" aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor"><path d="M4 12 12 4M4 4h8v8" /></svg></span> : item.key === "monitoring" && isRunning ? <span className="workspace-online" /> : null}
            </a></div>
          ))}
        </nav>
        <div className="rail-foot">
          <div className="ref-sidebar-upgrade">
            <div>
              <HistoryClockIcon />
              <span><strong>{t.updatesTitle}</strong><small dir="ltr">v{APP_VERSION}</small></span>
            </div>
            <button
              type="button"
              onClick={() => {
                selectSection("updates");
                setMobileNavOpen(false);
                void checkUpdates();
              }}
              disabled={isCheckingUpdates}
            >
              {isCheckingUpdates ? t.checkingUpdates : t.checkUpdates}
            </button>
            <p>{t.localPill}</p>
          </div>
          <div className="ref-version"><SettingsGearIcon /><span dir="ltr">v{APP_VERSION}</span><i /><span>{isRunning ? t.testingConnection : t.sidebarStatus}</span></div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="desktop-breadcrumb"><span>{locale === "fa" ? "فضای کاری" : "Workspace"}</span><span>/</span><strong>{sectionLabel(activeSection, locale)}</strong></div>
          <button type="button" className="ref-menu-button" aria-label={t.openNav} onClick={() => setMobileNavOpen(true)}><MenuIcon /></button>
          <div
            className="search"
            role="search"
            onFocus={() => setJumpOpen(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setJumpOpen(false);
            }}
          >
            <span className="search-icon" aria-hidden="true"><SearchIcon /></span>
            <label className="sr-only" htmlFor="global-search">
              {t.searchPlaceholder}
            </label>
            <input
              id="global-search"
              ref={searchRef}
              value={jumpQuery}
              onChange={(event) => {
                setJumpQuery(event.target.value);
                setJumpOpen(event.target.value.trim().length > 0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && jumpOpen) {
                  event.preventDefault();
                  document.querySelector<HTMLButtonElement>("#search-results button")?.focus();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  setJumpQuery("");
                  setJumpOpen(false);
                }
                if (event.key === "Enter") {
                  event.preventDefault();
                  submitSearch();
                }
              }}
              placeholder={t.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              aria-expanded={jumpOpen}
              aria-controls="search-results"
              role="combobox"
              aria-autocomplete="list"
            />
            <kbd className="search-kbd mono" aria-hidden="true">Ctrl K</kbd>

            {jumpOpen ? (
              <div className="search-pop" id="search-results" role="listbox" aria-label={t.searchPlaceholder} onKeyDown={(event) => {
                if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
                  event.preventDefault();
                  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
                  const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
                  const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (current + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
                  buttons[next]?.focus();
                }
                if (event.key === "Escape") { event.stopPropagation(); setJumpOpen(false); searchRef.current?.focus(); }
              }}>
                {pageMatches.length ? (
                  <>
                    <p className="search-group">{t.searchPages}</p>
                    {pageMatches.map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        role="option"
                        aria-selected={activeSection === key}
                        className="search-result"
                        onClick={() => {
                          selectSection(key);
                          setJumpQuery("");
                          setJumpOpen(false);
                        }}
                      >
                        <span>{label}</span>
                        <span className="search-result-kind" dir="ltr">#{key}</span>
                      </button>
                    ))}
                  </>
                ) : null}
                {providerMatches.length ? (
                  <>
                    <p className="search-group">{t.searchProvidersGroup}</p>
                    {providerMatches.map((provider) => (
                      <button
                        key={provider.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="search-result"
                        onClick={() => goToProviderFromSearch(provider)}
                      >
                        <span>{provider.label}</span>
                        <span className="search-result-kind mono" dir="ltr">
                          {provider.model || provider.baseUrl || "-"}
                        </span>
                      </button>
                    ))}
                  </>
                ) : null}
                {!jumpHasResults ? <p className="search-empty">{t.searchEmpty}</p> : null}
              </div>
            ) : null}
          </div>

          <div className="topbar-tools">
            <span className="desktop-local"><i />{locale === "fa" ? "محلی و خصوصی" : "Local & private"}</span>
            <button
              type="button"
              className="icon-button ref-header-icon"
              aria-label={t.checkUpdates}
              title={t.checkUpdates}
              disabled={isCheckingUpdates}
              onClick={() => {
                selectSection("updates");
                void checkUpdates();
              }}
            >
              <HistoryClockIcon />
            </button>
            <div className="ref-notifications">
              <button type="button" className="icon-button ref-header-icon" aria-label={t.notifications} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><BellIcon /></button>
              {notificationsOpen ? (
                <div className="ref-notification-pop">
                  <strong>{t.notifications}</strong>
                  <button type="button" onClick={() => { selectSection("providers"); setNotificationsOpen(false); }}>
                    <span>{fill(t.notifProviders, { n: formatNumber(locale, providers.length) })}</span>
                    <small>{t.notifProvidersSub}</small>
                  </button>
                  <button type="button" onClick={() => { selectSection("results"); setNotificationsOpen(false); }}>
                    <span>{fill(t.notifAnalyses, { n: formatNumber(locale, runHistory.length) })}</span>
                    <small>{t.notifAnalysesSub}</small>
                  </button>
                  <button type="button" onClick={() => { selectSection("updates"); setNotificationsOpen(false); }}>
                    <span>{t.notifSettings}</span>
                    <small>{t.notifSettingsSub}</small>
                  </button>
                </div>
              ) : null}
            </div>
            <div className="lang-switch" role="group" aria-label={t.languageLabel}>
              <button type="button" aria-pressed={locale === "fa"} className={locale === "fa" ? "active" : undefined} onClick={() => changeLocale("fa")}>فارسی</button>
              <button type="button" aria-pressed={locale === "en"} className={locale === "en" ? "active" : undefined} onClick={() => changeLocale("en")}>EN</button>
            </div>
          </div>
        </header>

        <main id="top" className="page">
          {isWorkspaceSection(activeSection) ? <Suspense fallback={<div className="workspace-loading" role="status"><span />{locale === "fa" ? "در حال آماده‌سازی فضای کاری…" : "Preparing workspace…"}</div>}><WorkspacePages section={activeSection} locale={locale} assessments={assessments} history={runHistory} isRunning={isRunning} liveLog={liveLog} preferences={preferences} onPreferences={setPreferences} onLocale={changeLocale} onNavigate={selectSection} /></Suspense> : null}
          {(error || notice) ? (
            <div className="notice-stack">
              {error ? (
                <div className="alert error" role="alert">
                  <strong>{t.checkSettings}</strong>
                  <span>{error}</span>
                </div>
              ) : null}
              {notice ? (
                <div className="alert success" role="status">
                  {notice}
                </div>
              ) : null}
            </div>
          ) : null}

          {activeSection === "dashboard" ? (
            <Dashboard
              providers={providers}
              effects={preferences.effects}
              motion={preferences.motion && !systemReducedMotion}
              isRunning={isRunning}
              history={runHistory}
              assessments={assessments}
              selected={selected}
              connectedCount={Object.values(connections).filter((item) => item.state === "ok").length}
              locale={locale}
              onNavigate={selectSection}
              onCheckUpdates={() => {
                selectSection("updates");
                void checkUpdates();
              }}
            />
          ) : null}

          {activeSection === "providers" ? (
            <div className="stack pg" id="providers">
              <section className="page-section" aria-labelledby="providers-title">
                <PageHero
                  tone="blue"
                  icon={<ServerStackIcon />}
                  kicker={t.navGroupWorkspace}
                  titleId="providers-title"
                  title={t.providersTitle}
                  lead={t.providersIntro}
                  art={<ProviderOrbitVisual />}
                >
                  <button type="button" className="ref-primary" onClick={addProvider} disabled={isRunning}>
                    {t.add}
                  </button>
                  <div className="preset-panel">
                    <p className="preset-panel-title">{t.presetTitle}</p>
                    <div className="preset-grid">
                      {cloudProviderPresets().map((preset, index) => (
                        <button
                          key={preset.id}
                          type="button"
                          className="pg-chip preset-chip"
                          dir="ltr"
                          style={{ animationDelay: `${-index * 0.28}s` }}
                          disabled={isRunning}
                          onClick={() => addProviderPreset(preset.id)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </PageHero>

                <section className="ref-stats" aria-label={t.configuredProviders}>
                  <PageStat
                    tone="blue"
                    mono
                    icon={<ServerStackIcon />}
                    label={t.primaryTarget}
                    value={providers[0]?.model.trim() || "—"}
                    note={fill(t.statBackups, { n: formatNumber(locale, Math.max(0, providers.length - 1)) })}
                  />
                  <PageStat
                    tone="green"
                    icon={<ShieldCheckIcon />}
                    label={t.filterConnected}
                    value={formatNumber(locale, connectedCount)}
                    note={
                      testingCount > 0
                        ? fill(t.statTesting, { n: formatNumber(locale, testingCount) })
                        : connectedCount > 0
                          ? fill(t.statOfTotal, { n: formatNumber(locale, providers.length) })
                          : t.notTested
                    }
                    noteTone={connectedCount > 0 ? "good" : undefined}
                    ratio={connectedCount / Math.max(1, providers.length)}
                  />
                  <PageStat
                    tone="cyan"
                    icon={<SearchScanIcon />}
                    label={t.filterUntested}
                    value={formatNumber(locale, untestedCount)}
                    note={
                      untestedCount > 0
                        ? fill(t.statOfTotal, { n: formatNumber(locale, providers.length) })
                        : t.statAllChecked
                    }
                    ratio={untestedCount / Math.max(1, providers.length)}
                  />
                  <PageStat
                    tone="orange"
                    icon={<ShieldAlertIcon />}
                    label={t.filterError}
                    value={formatNumber(locale, connectionErrorCount)}
                    note={
                      connectionErrorCount > 0
                        ? fill(t.statOfTotal, { n: formatNumber(locale, providers.length) })
                        : t.statNoErrors
                    }
                    noteTone={connectionErrorCount > 0 ? "bad" : undefined}
                    ratio={connectionErrorCount / Math.max(1, providers.length)}
                  />
                </section>

                <div className="chip-row" role="group" aria-label={t.filterAll}>
                  <button
                    type="button"
                    className={providerFilter === "all" ? "chip active" : "chip"}
                    aria-pressed={providerFilter === "all"}
                    onClick={() => setProviderFilter("all")}
                  >
                    {t.filterAll}
                  </button>
                  <button
                    type="button"
                    className={providerFilter === "ok" ? "chip active" : "chip"}
                    aria-pressed={providerFilter === "ok"}
                    onClick={() => setProviderFilter("ok")}
                  >
                    {t.filterConnected}
                  </button>
                  <button
                    type="button"
                    className={providerFilter === "idle" ? "chip active" : "chip"}
                    aria-pressed={providerFilter === "idle"}
                    onClick={() => setProviderFilter("idle")}
                  >
                    {t.filterUntested}
                  </button>
                  <button
                    type="button"
                    className={providerFilter === "error" ? "chip active" : "chip"}
                    aria-pressed={providerFilter === "error"}
                    onClick={() => setProviderFilter("error")}
                  >
                    {t.filterError}
                  </button>
                  <span className="chip-count mono">
                    {formatNumber(locale, visibleProviders.length)} / {formatNumber(locale, providers.length)}
                  </span>
                  {providerQuery.trim() ? (
                    <button type="button" className="link-btn" onClick={() => setProviderQuery("")}>
                      {t.clearFilters}
                    </button>
                  ) : null}
                  <label className="check-row inline chip-toggle">
                    <input type="checkbox" checked={showKeys} onChange={(event) => setShowKeys(event.target.checked)} />
                    {t.showKeys}
                  </label>
                </div>

                {visibleProviders.length ? (
                  <div className="provider-grid">
                    {visibleProviders.map(({ provider, index }) => {
                      const connection = connections[provider.id] ?? { state: "idle" as ConnectionState, message: "" };
                      return (
                        <section
                          className={`provider-card ${connection.state}`}
                          key={provider.id}
                          aria-labelledby={`${provider.id}-title`}
                        >
                          <div className="provider-card-head">
                            <div className="provider-title-wrap">
                              <span className="provider-avatar" aria-hidden="true">
                                {(provider.model.trim().charAt(0) || provider.label.trim().charAt(0) || "M").toUpperCase()}
                              </span>
                              <span className="provider-title-text">
                                <h2 id={`${provider.id}-title`}>{index === 0 ? t.primaryTarget : t.comparisonFallback}</h2>
                                <span className="provider-order">
                                  {t.order} {formatNumber(locale, index + 1)}
                                </span>
                              </span>
                            </div>
                            <div className="icon-actions">
                              <button
                                type="button"
                                className="icon-button"
                                onClick={() => moveProvider(provider.id, -1)}
                                disabled={index === 0 || isRunning}
                                aria-label={fill(t.moveUp, { label: provider.label })}
                                title={t.up}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                  <path d="M12 19V5M6 11l6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                className="icon-button"
                                onClick={() => moveProvider(provider.id, 1)}
                                disabled={index === providers.length - 1 || isRunning}
                                aria-label={fill(t.moveDown, { label: provider.label })}
                                title={t.down}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                  <path d="M12 5v14M6 13l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                className={`icon-button danger${pendingDeleteId === provider.id ? " confirm-delete" : ""}`}
                                onClick={() => removeProvider(provider.id)}
                                disabled={providers.length === 1 || isRunning}
                                aria-label={
                                  pendingDeleteId === provider.id
                                    ? fill(t.removeConfirm, { label: provider.label })
                                    : fill(t.removeProvider, { label: provider.label })
                                }
                                title={pendingDeleteId === provider.id ? t.removeConfirm.replace("{label}", provider.label) : t.remove}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                                </svg>
                              </button>
                            </div>
                          </div>

                          <div className="field">
                            <label htmlFor={`${provider.id}-label`}>{t.label}</label>
                            <input
                              id={`${provider.id}-label`}
                              value={provider.label}
                              onChange={(event) => updateProvider(provider.id, { label: event.target.value })}
                              autoComplete="off"
                            />
                          </div>
                          <div className="field">
                            <label htmlFor={`${provider.id}-url`}>{t.baseUrl}</label>
                            <input
                              id={`${provider.id}-url`}
                              dir="ltr"
                              value={provider.baseUrl}
                              onChange={(event) => updateProvider(provider.id, { baseUrl: event.target.value })}
                              placeholder="https://provider.example/v1"
                              inputMode="url"
                              autoComplete="off"
                              spellCheck={false}
                            />
                          </div>
                          <div className="field-row">
                            <div className="field">
                              <label htmlFor={`${provider.id}-model`}>{t.claimedModel}</label>
                              <input
                                id={`${provider.id}-model`}
                                dir="ltr"
                                value={provider.model}
                                onChange={(event) => updateProvider(provider.id, { model: event.target.value })}
                                placeholder="gpt-5, qwen3-max, deepseek-chat..."
                                autoComplete="off"
                                spellCheck={false}
                              />
                            </div>
                            <div className="field">
                              <label htmlFor={`${provider.id}-protocol`}>{t.protocol}</label>
                              <select
                                id={`${provider.id}-protocol`}
                                dir="ltr"
                                value={provider.protocol ?? "openai-compatible"}
                                onChange={(event) =>
                                  updateProvider(provider.id, {
                                    protocol: event.target.value as ProviderDraft["protocol"],
                                  })
                                }
                              >
                                <option value="openai-compatible">{t.protocolOpenAi}</option>
                                <option value="anthropic">{t.protocolAnthropic}</option>
                                <option value="gemini">{t.protocolGemini}</option>
                              </select>
                            </div>
                          </div>
                          <div className="field">
                            <label htmlFor={`${provider.id}-key`}>{t.apiKey}</label>
                            <input
                              id={`${provider.id}-key`}
                              dir="ltr"
                              type={showKeys ? "text" : "password"}
                              value={provider.apiKey}
                              onChange={(event) => updateProvider(provider.id, { apiKey: event.target.value })}
                              placeholder={t.apiKeyPlaceholder}
                              autoComplete="off"
                            />
                          </div>

                          <label className="check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(provider.blind)}
                              onChange={(event) => updateProvider(provider.id, { blind: event.target.checked })}
                            />
                            <span>
                              <strong>{t.blindMode}</strong>
                              <small>{t.blindHint}</small>
                            </span>
                          </label>

                          <div className="provider-footer">
                            <button
                              type="button"
                              className="btn btn-ghost"
                              onClick={() => void testConnection(provider)}
                              disabled={connection.state === "testing" || isRunning}
                            >
                              {connection.state === "testing" ? t.testingConnection : t.testConnection}
                            </button>
                            <span className={`conn-status ${connection.state}`} role="status">
                              {connection.message || t.notTested}
                            </span>
                          </div>
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <div className="panel-empty bordered">
                    <p>{t.noProviderMatch}</p>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setProviderFilter("all");
                        setProviderQuery("");
                      }}
                    >
                      {t.clearFilters}
                    </button>
                  </div>
                )}

                <div className="run-cta">
                  <svg viewBox="0 0 300 150" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="pg-cta-wave" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#22D3EE" stopOpacity="0"/><stop offset=".55" stopColor="#A855F7"/><stop offset="1" stopColor="#818CF8" stopOpacity=".1"/></linearGradient></defs><path d="M-20 152C75 100 138 175 318-8M-8 165C90 90 151 158 310 5M45 163C118 91 180 144 320 8M100 164C142 97 215 124 318 21" fill="none" stroke="url(#pg-cta-wave)" strokeWidth="2"/><path d="M130 160C188 95 213 114 320-12L320 160Z" fill="url(#pg-cta-wave)" opacity=".12"/></svg>
                  <div className="run-cta-copy">
                    <strong>{t.runTitle}</strong>
                    <small>{fill(t.plannedRequests, { n: formatNumber(locale, plannedRequests) })}</small>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => selectSection("run")}>
                    {t.navRun}
                  </button>
                </div>
              </section>
            </div>
          ) : null}

          {activeSection === "run" || activeSection === "stress" ? (
            <div className="stack pg" id="run">
              <section className="page-section" aria-labelledby="run-title">
                <PageHero
                  tone="violet"
                  icon={<PlaySolidIcon />}
                  kicker={t.navGroupWorkspace}
                  titleId="run-title"
                  title={activeSection === "stress" ? sectionLabel("stress", locale) : sectionLabel("run", locale)}
                  lead={activeSection === "stress" ? (locale === "fa" ? "ارزیابی مقاومت مدل در برابر متن طولانی، ابهام و محدودیت‌های دستور؛ با همان موتور واقعی اجرای کاوش‌ها." : "Pressure-test long context, ambiguity and instruction limits with the existing probe engine.") : t.leadRun}
                  art={<RadarScanVisual />}
                >
                  <span className="pg-chip mono" dir="ltr">
                    {formatNumber(locale, providers.length)} × {formatNumber(locale, probesPerProvider)} ×{" "}
                    {formatNumber(locale, rounds)}
                  </span>
                  <span className="pg-chip">{fill(t.plannedRequests, { n: formatNumber(locale, plannedRequests) })}</span>
                </PageHero>

                <section className="ref-stats" aria-label={t.runConfigTitle}>
                  <PageStat
                    tone="blue"
                    icon={<ServerStackIcon />}
                    label={t.statPlannedRequests}
                    value={formatNumber(locale, plannedRequests)}
                    note={fill(t.statPerProvider, {
                      n: formatNumber(locale, providers.length ? Math.round(plannedRequests / providers.length) : 0),
                    })}
                    noteTone={plannedRequests > maxRequests ? "bad" : undefined}
                    ratio={plannedRequests / Math.max(1, maxRequests)}
                  />
                  <PageStat
                    tone="green"
                    icon={<RadarIcon />}
                    label={t.statProbesEach}
                    value={formatNumber(locale, probesPerProvider)}
                    note={mode === "quick" ? t.quick : mode === "stress" ? t.stress : t.full}
                  />
                  <PageStat
                    tone="cyan"
                    icon={<HistoryClockIcon />}
                    label={t.rounds}
                    value={formatNumber(locale, rounds)}
                    note={fill(t.statPerProvider, { n: formatNumber(locale, probesPerProvider) })}
                  />
                  <PageStat
                    tone="orange"
                    icon={<ActivityPulseIcon />}
                    label={t.timeout}
                    value={`${formatNumber(locale, timeoutMs / 1000)}s`}
                    note={t.statPerRequest}
                  />
                </section>

                <p className="run-summary body-text muted">
                  {fill(t.plannedRequests, { n: formatNumber(locale, plannedRequests) })} · {t.progressReady}
                </p>

                <div className="run-workbench">
                  <div className="run-config">
                    <div className="ref-title-line">
                      <RadarIcon />
                      <div>
                        <h2>{t.runConfigTitle}</h2>
                        <p>{t.runConfigBody}</p>
                      </div>
                    </div>

                    <fieldset className="seg">
                      <legend className="field-label">{t.probeSuite}</legend>
                      <label className={mode === "quick" ? "seg-opt active" : "seg-opt"}>
                        <input type="radio" name="probe-mode" disabled={activeSection === "stress"} checked={mode === "quick"} onChange={() => setMode("quick")} />
                        <span>{t.quick}</span>
                      </label>
                      <label className={mode === "full" ? "seg-opt active" : "seg-opt"}>
                        <input type="radio" name="probe-mode" disabled={activeSection === "stress"} checked={mode === "full"} onChange={() => setMode("full")} />
                        <span>{t.full}</span>
                      </label>
                      <label className={mode === "stress" ? "seg-opt active" : "seg-opt"}>
                        <input type="radio" name="probe-mode" checked={mode === "stress"} onChange={() => setMode("stress")} />
                        <span>{t.stress}</span>
                      </label>
                    </fieldset>

                    <div className="probe-chips" dir="ltr" aria-label={t.probeSuite}>
                      {getProbeSuite(mode).map((probe) => (
                        <span className="probe-chip" key={probe.id}>
                          {probe.id}
                        </span>
                      ))}
                    </div>

                    <div className="field">
                      <label htmlFor="timeout">
                        {t.timeout} · <span className="mono">{formatNumber(locale, timeoutMs / 1000)}s</span>
                      </label>
                      <input
                        id="timeout"
                        className="range"
                        type="range"
                        min={15}
                        max={60}
                        step={15}
                        value={timeoutMs / 1000}
                        onChange={(event) => setTimeoutMs(Number(event.target.value) * 1000)}
                      />
                    </div>

                    <div className="field-row">
                      <div className="field">
                        <label htmlFor="rounds">{t.rounds}</label>
                        <select id="rounds" value={rounds} onChange={(event) => setRounds(Number(event.target.value))}>
                          <option value={1}>{t.oneRound}</option>
                          <option value={2}>{t.twoRounds}</option>
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="max-requests">{t.maxRequests}</label>
                        <input
                          id="max-requests"
                          dir="ltr"
                          type="number"
                          min={1}
                          max={1000}
                          value={maxRequests}
                          onChange={(event) => setMaxRequests(Math.max(1, Number(event.target.value) || 1))}
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor="token-budget">{t.tokenBudget}</label>
                      <input
                        id="token-budget"
                        dir="ltr"
                        type="number"
                        min={0}
                        step={1000}
                        value={tokenBudget}
                        onChange={(event) => setTokenBudget(Math.max(0, Number(event.target.value) || 0))}
                      />
                    </div>

                    {isRunning ? (
                      <button
                        type="button"
                        className="btn btn-danger btn-block"
                        onClick={() => {
                          cancelRef.current = true;
                          setProgress(t.stopping);
                        }}
                      >
                        {t.stop}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-block"
                        onClick={() => void runFingerprint()}
                        disabled={providers.length === 0}
                      >
                        {t.runFingerprint}
                      </button>
                    )}
                    <p className="progress-text" role="status" aria-live="polite">
                      {progress || t.progressReady}
                    </p>
                  </div>

                  <aside className="run-monitor" aria-label={t.dashLiveLog}>
                    <div className="run-monitor-head">
                      <div className="ref-title-line">
                        <ActivityPulseIcon />
                        <h2>{t.dashLiveLog}</h2>
                      </div>
                      <span className={isRunning ? "live-tag" : "badge-mono mono"}>
                        {isRunning ? t.testingConnection : formatNumber(locale, liveLog.length)}
                      </span>
                    </div>
                    {renderTerminal(9)}

                    <div className="divider" />

                    <div className="fallback-block">
                      <h2>{t.fallbackButton}</h2>
                      <p className="body-text">{providers.length < 2 ? t.fallbackHint : t.fallbackLogLabel}</p>
                      <button
                        type="button"
                        className="btn btn-ghost btn-block"
                        onClick={() => void runFallbackCheck()}
                        disabled={providers.length < 2 || isRunning || isFallbackRunning}
                      >
                        {isFallbackRunning ? t.fallbackChecking : t.fallbackButton}
                      </button>
                      {fallbackLog.length ? (
                        <ol className="fallback-log" aria-label={t.fallbackLogLabel}>
                          {fallbackLog.map((line, index) => (
                            <li key={`${line}-${index}`}>{line}</li>
                          ))}
                        </ol>
                      ) : null}
                    </div>
                  </aside>
                </div>
              </section>
            </div>
          ) : null}

          {activeSection === "results" ? (
            <div className="stack pg" id="results">
              <PageHero
                tone="green"
                icon={<ShieldCheckIcon />}
                kicker={t.navGroupWorkspace}
                titleId="results-title"
                title={t.resultsTitle}
                lead={t.resultsIntro}
                art={<ShieldFingerprintVisual />}
              >
                {assessments.length ? (
                  <>
                    <button type="button" className="ref-file-button secondary" onClick={exportMarkdown}>
                      {t.exportMarkdown}
                    </button>
                    <button type="button" className="ref-file-button secondary" onClick={exportCsv}>
                      {t.exportCsv}
                    </button>
                    <button type="button" className="ref-file-button secondary" onClick={() => void exportPdf()}>
                      {t.exportPdf}
                    </button>
                    <button type="button" className="ref-file-button secondary" onClick={() => void copyJson()}>
                      {t.copyJson}
                    </button>
                  </>
                ) : null}
              </PageHero>

              {!assessments.length ? (
                <div className="empty-state">
                  <div className="empty-hero">
                    <ResultEmptyVisual />
                    <div className="empty-copy">
                      <p className="kicker">{t.noResultsKicker}</p>
                      <h2>{t.noResultsTitle}</h2>
                      <p className="body-text">
                        {t.noResultsBefore}
                        {t.noResultsAfter}
                      </p>
                      <div className="hero-actions">
                        <button type="button" className="btn btn-primary" onClick={() => selectSection("providers")}>
                          {t.navProviders}
                        </button>
                      </div>
                    </div>
                  </div>
                  <ol className="steps">
                    <li>
                      <span className="step-index mono">01</span>
                      <div>
                        <h3>{t.navProviders}</h3>
                        <p>{t.stepConfigureBody}</p>
                      </div>
                      <button type="button" className="link-btn" onClick={() => selectSection("providers")}>
                        {t.navProviders}
                      </button>
                    </li>
                    <li>
                      <span className="step-index mono">02</span>
                      <div>
                        <h3>{t.navRun}</h3>
                        <p>{t.stepRunBody}</p>
                      </div>
                      <button type="button" className="link-btn" onClick={() => selectSection("run")}>
                        {t.navRun}
                      </button>
                    </li>
                    <li>
                      <span className="step-index mono">03</span>
                      <div>
                        <h3>{t.navResults}</h3>
                        <p>{t.stepReviewBody}</p>
                      </div>
                      <button type="button" className="link-btn" onClick={() => selectSection("run")}>
                        {t.runFingerprint}
                      </button>
                    </li>
                  </ol>
                </div>
              ) : selected ? (
                <>
                  <section className="stat-row five" aria-label={t.resultsTitle}>
                    <StatCard
                      label={t.kpiProviders}
                      value={formatNumber(locale, assessments.length)}
                      series={[]}
                      tone="violet"
                      note={fill(t.statConfigured, { n: formatNumber(locale, providers.length) })}
                    />
                    <StatCard
                      label={t.kpiExecutions}
                      value={formatNumber(locale, allExecutions.length)}
                      series={[]}
                      tone="blue"
                      note={fill(t.statPerProvider, {
                        n: formatNumber(locale, Math.round(allExecutions.length / Math.max(1, assessments.length))),
                      })}
                    />
                    <StatCard
                      label={t.kpiSuccessful}
                      value={formatNumber(locale, successfulExecutions.length)}
                      series={[]}
                      tone="green"
                      note={fill(t.statSuccessRate, {
                        p: formatPercent(locale, (successfulExecutions.length / Math.max(1, allExecutions.length)) * 100),
                      })}
                    />
                    <StatCard
                      label={t.kpiAvgLatency}
                      value={averageLatencyMs === null ? "-" : `${formatNumber(locale, averageLatencyMs)}ms`}
                      series={latencyValues}
                      tone="amber"
                      iconKind="clock"
                      note={t.noRunData}
                    />
                    <StatCard
                      label={t.kpiTokens}
                      value={reportedTokens ? formatNumber(locale, reportedTokens) : "-"}
                      series={[]}
                      tone="blue"
                      iconKind="token"
                      note=""
                    />
                  </section>

                  <div className="tabs" role="group" aria-label={t.resultsTitle}>
                    {assessments.map((assessment, index) => (
                      <button
                        key={assessment.providerId}
                        type="button"
                        className={index === selectedIndex ? "tab active" : "tab"}
                        aria-pressed={index === selectedIndex}
                        onClick={() => setSelectedIndex(index)}
                      >
                        {assessment.providerLabel}
                      </button>
                    ))}
                  </div>

                  <article className="verdict" aria-labelledby="verdict-card-title">
                    <div className="verdict-copy">
                      <p className="kicker">{t.claimedModel}</p>
                      <h2 id="verdict-card-title" className="claimed-model mono" dir="ltr">
                        {selected.claimedModel}
                      </h2>
                      <p className="verdict-line">
                        <span className={`verdict-pill ${selected.status}`}>{statusText(selected.status)}</span>
                        <span className="muted">
                          {t.claimedFamily}: {familyLabel(selected.claimedFamily)}
                        </span>
                      </p>
                      <div className="compare-box">
                        <div className="compare-cell">
                          <small>{t.claimedModel}</small>
                          <span className="mono" dir="ltr">
                            {selected.claimedModel}
                          </span>
                        </div>
                        <span className="compare-arrow" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M19 12H5M11 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="compare-cell">
                          <small>{t.mostLikely}</small>
                          <span>{selected.families[0] ? familyLabel(selected.families[0].family) : "-"}</span>
                        </div>
                      </div>
                    </div>
                    <div className="confidence">
                      <EvidenceGauge
                        value={selected.scores.evidenceQuality}
                        label={formatPercent(locale, selected.scores.evidenceQuality)}
                        caption={t.evidenceQuality}
                      />
                    </div>
                  </article>

                  <div className="analysis-grid">
                    <section className="panel" aria-labelledby="families-title">
                      <h2 id="families-title" className="panel-title">
                        {t.mostLikely}
                      </h2>
                      <FamilyBars families={selected.families} locale={locale} limit={5} />
                    </section>

                    <section className="panel" aria-labelledby="evidence-title">
                      <h2 id="evidence-title" className="panel-title">
                        {t.evidence}
                      </h2>
                      <ul className="evidence-list">
                        {selected.families
                          .flatMap((family) =>
                            family.evidence.slice(0, 3).map((item) => (
                              <li key={`${family.family}-${item}`}>
                                <strong>{familyLabel(family.family)}:</strong> {localizeEvidence(item, locale)}
                              </li>
                            )),
                          )
                          .slice(0, 10)}
                      </ul>
                      {!selected.families.some((family) => family.evidence.length) ? (
                        <p className="body-text muted">{t.noEvidence}</p>
                      ) : null}
                    </section>
                  </div>

                  <section className="panel" aria-labelledby="scores-title">
                    <h2 id="scores-title" className="panel-title">
                      {t.scoreBreakdown}
                    </h2>
                    <div className="score-grid">
                      {[
                        [t.familyMatch, selected.scores.familyMatch],
                        [t.exactModelMatch, selected.scores.exactModelMatch],
                        [t.providerMatch, selected.scores.providerMatch],
                        [t.versionMatch, selected.scores.versionMatch],
                        [t.behavioralSimilarity, selected.scores.behavioralSimilarity],
                        [t.capabilitySimilarity, selected.scores.capabilitySimilarity],
                        [t.metadataConsistency, selected.scores.metadataConsistency],
                        [t.infrastructureSimilarity, selected.scores.infrastructureSimilarity],
                        [t.evidenceQuality, selected.scores.evidenceQuality],
                        [t.classifierConfidence, selected.classifierConfidence],
                        [t.calibratedProbability, selected.calibratedProbability],
                      ].map(([label, value]) => (
                        <div
                          className="score-row"
                          key={String(label)}
                          style={
                            {
                              "--score-w": value === null ? "3%" : `${Number(value)}%`,
                              "--score-o": value === null ? 0.25 : 1,
                            } as CSSProperties
                          }
                        >
                          <span>{label}</span>
                          <strong>{value === null ? t.insufficientEvidence : formatPercent(locale, Number(value))}</strong>
                        </div>
                      ))}
                    </div>
                  </section>

                  <div className="analysis-grid">
                    <section className="panel" aria-labelledby="anti-spoof-title">
                      <h2 id="anti-spoof-title" className="panel-title">
                        {t.antiSpoofingTitle}
                      </h2>
                      {selected.antiSpoofing.length ? (
                        <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                          {selected.antiSpoofing.map((finding) => (
                            <li key={finding.id}>
                              <strong>{engineLabel(finding.classification, locale)}:</strong>{" "}
                              {localizeEngineText(finding.detail, locale)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="body-text muted">{t.noAntiSpoofing}</p>
                      )}
                    </section>

                    <section className="panel" aria-labelledby="drift-title">
                      <h2 id="drift-title" className="panel-title">
                        {t.driftTitle}
                      </h2>
                      {selectedHistory.length >= 2 ? (
                        driftAlerts.length ? (
                          <ul className="evidence-list">
                            {driftAlerts.map((alert) => {
                              const previous = selectedHistory[selectedHistory.length - 2]!;
                              const current = selectedHistory[selectedHistory.length - 1]!;
                              return (
                                <li key={`${alert.kind}-${alert.detail}`}>
                                  <strong>{engineLabel(alert.kind, locale)}:</strong> {driftDetail(alert, previous, current)}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="body-text muted">{t.driftNoAlerts}</p>
                        )
                      ) : (
                        <p className="body-text muted">{t.driftNoData}</p>
                      )}
                    </section>
                  </div>

                  <div className="analysis-grid">
                    <section className="panel" aria-labelledby="consensus-title">
                      <h2 id="consensus-title" className="panel-title">
                        {t.consensusTitle}
                      </h2>
                      {selected.consensus ? (
                        <>
                          <p className="body-text" dir={locale === "en" ? "ltr" : "rtl"}>
                            <strong>{engineLabel(selected.consensus.stance, locale)}</strong> (
                            {engineLabel(selected.consensus.agreement, locale)}):{" "}
                            {localizeEngineText(selected.consensus.summary, locale)}
                          </p>
                          <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                            {selected.consensus.engines.map((engine) => (
                              <li key={engine.engine}>
                                <strong>
                                  {engineLabel(engine.engine, locale)} ({engineLabel(engine.stance, locale)}):
                                </strong>{" "}
                                {localizeEngineText(engine.detail, locale)}
                              </li>
                            ))}
                            {selected.consensus.conflicts.map((conflict, index) => (
                              <li key={`${index}-${conflict}`}>
                                <strong>{locale === "en" ? "conflict" : "تضاد"}:</strong>{" "}
                                {localizeEngineText(conflict, locale)}
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <p className="body-text muted">{t.noEvidence}</p>
                      )}
                    </section>

                    <section className="panel" aria-labelledby="routing-title">
                      <h2 id="routing-title" className="panel-title">
                        {t.routingTitle}
                      </h2>
                      {selected.routing ? (
                        <>
                          <p className="body-text">
                            <strong>{engineLabel(selected.routing.classification, locale)}</strong>
                          </p>
                          <p className="body-text muted">{localizeEngineText(selected.routing.note, locale)}</p>
                          {selected.routing.findings.length ? (
                            <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                              {selected.routing.findings.map((finding) => (
                                <li key={`${finding.kind}-${finding.detail}`}>
                                  <strong>{engineLabel(finding.kind, locale)}:</strong>{" "}
                                  {localizeEngineText(finding.detail, locale)}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </>
                      ) : (
                        <p className="body-text muted">{t.noEvidence}</p>
                      )}
                    </section>
                  </div>

                  <section className="panel" aria-labelledby="explanation-title">
                    <h2 id="explanation-title" className="panel-title">
                      {t.explanationTitle}
                    </h2>
                    {selected.explanation ? (
                      <>
                        {selected.dna ? (
                          <p className="body-text muted" dir={locale === "en" ? "ltr" : "rtl"}>
                            DNA {selected.dna.dnaId} · {selected.dna.dnaVersion} ·{" "}
                            {engineLabel(selected.dna.dataQuality, locale)} ·{" "}
                            {locale === "en" ? "suite" : "مجموعه"} {selected.dna.probeSuiteVersion}
                          </p>
                        ) : null}
                        {selected.explanation.supportingEvidence.length ? (
                          <>
                            <p className="body-text">
                              <strong>{t.supportingEvidence}</strong>
                            </p>
                            <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                              {selected.explanation.supportingEvidence.slice(0, 8).map((item) => localizeAnalysisItem(item)).map((item, index) => (
                                  <li key={`${index}-${item}`}>{item}</li>
                                ))}
                            </ul>
                          </>
                        ) : null}
                        {selected.explanation.opposingEvidence.length ? (
                          <>
                            <p className="body-text">
                              <strong>{t.opposingEvidence}</strong>
                            </p>
                            <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                              {selected.explanation.opposingEvidence.slice(0, 8).map((item) => localizeAnalysisItem(item)).map((item, index) => (
                                  <li key={`${index}-${item}`}>{item}</li>
                                ))}
                            </ul>
                          </>
                        ) : null}
                        {selected.explanation.missingData.length ? (
                          <>
                            <p className="body-text">
                              <strong>{t.missingDataTitle}</strong>
                            </p>
                            <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                              {selected.explanation.missingData.map((item) => localizeAnalysisItem(item)).map((item, index) => (
                                  <li key={`${index}-${item}`}>{item}</li>
                                ))}
                            </ul>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <p className="body-text muted">{t.noEvidence}</p>
                    )}
                  </section>

                  {selectedTrust ? (
                    <section className="panel" aria-labelledby="trust-title">
                      <h2 id="trust-title" className="panel-title">
                        {t.trustTitle}
                      </h2>
                      <p className="body-text">
                        {selectedTrust.score === null
                          ? t.noEvidence
                          : fill(t.trustSummary, {
                              score: formatNumber(locale, selectedTrust.score),
                              confidence: selectedTrust.confidence,
                              ok: formatNumber(locale, selectedTrust.successfulProbes),
                              total: formatNumber(locale, selectedTrust.totalProbes),
                              runs: formatNumber(locale, selectedTrust.historyRuns),
                              alerts: formatNumber(locale, selectedTrust.driftAlertCount),
                            })}
                      </p>
                      <ul className="evidence-list" dir={locale === "en" ? "ltr" : "rtl"}>
                        {(
                          [
                            ["claimedCompatibility", t.trustCompatibility],
                            ["reliability", t.trustReliability],
                            ["evidenceStrength", t.trustEvidence],
                            ["latencyStability", t.trustLatencyStability],
                            ["behavioralConsistency", t.trustConsistency],
                          ] as const
                        ).map(([key, label]) => {
                          const component = selectedTrust.components[key];
                          return (
                            <li key={key}>
                              <strong>{label}:</strong>{" "}
                              {component.value === null ? t.insufficientEvidence : formatPercent(locale, component.value)}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ) : null}

                  {assessments.length > 1 ? (
                    <section className="panel" aria-labelledby="compare-title">
                      <h2 id="compare-title" className="panel-title">
                        {t.compareTitle}
                      </h2>
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>{t.family}</th>
                              {assessments.map((assessment) => (
                                <th key={assessment.providerId}>{assessment.providerLabel}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {comparisonFamilies.map((familyId) => (
                              <tr key={familyId}>
                                <th scope="row">{familyLabel(familyId)}</th>
                                {assessments.map((assessment) => {
                                  const match = assessment.families.find((item) => item.family === familyId);
                                  return (
                                    <td key={assessment.providerId}>
                                      {match ? formatPercent(locale, match.probability) : "-"}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  ) : null}

                  {assessments.length > 1 ? (
                    <section className="panel" aria-labelledby="benchmark-title">
                      <h2 id="benchmark-title" className="panel-title">
                        {t.benchmarkTitle}
                      </h2>
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>{t.provider}</th>
                              <th>{t.bmSuccess}</th>
                              <th>{t.latency}</th>
                              <th>{t.bmTokensPerSec}</th>
                              <th>{t.bmErrorRate}</th>
                              <th>{t.bmJson}</th>
                              <th>{t.bmInstruction}</th>
                              <th>{t.bmFunction}</th>
                              <th>{t.bmQuality}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {benchmark.providers.map((row) => (
                              <tr key={row.providerId}>
                                <th scope="row">{row.providerLabel}</th>
                                <td>
                                  {formatNumber(locale, row.successfulProbes)} / {formatNumber(locale, row.totalProbes)}
                                </td>
                                <td>{row.avgLatencyMs === null ? "—" : `${formatNumber(locale, Math.round(row.avgLatencyMs))}ms`}</td>
                                <td>{row.tokensPerSecond === null ? "—" : formatNumber(locale, row.tokensPerSecond, 1)}</td>
                                <td>{row.errorRate === null ? "—" : formatPercent(locale, row.errorRate)}</td>
                                <td>{row.jsonAccuracy === null ? "—" : formatPercent(locale, row.jsonAccuracy)}</td>
                                <td>{row.instructionFollowing === null ? "—" : formatPercent(locale, row.instructionFollowing)}</td>
                                <td>{row.functionCalling === null ? "—" : formatPercent(locale, row.functionCalling)}</td>
                                <td>{row.qualityScore === null ? "—" : formatPercent(locale, row.qualityScore)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="body-text muted">{localizeEngineText(benchmark.note, locale)}</p>
                    </section>
                  ) : null}

                  <section className="panel" aria-labelledby="executions-title">
                    <h2 id="executions-title" className="panel-title">
                      {t.probeExecutions}
                    </h2>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>{t.probe}</th>
                            <th>{t.status}</th>
                            <th>{t.latency}</th>
                            <th>{t.rawModel}</th>
                            <th>{t.finishReason}</th>
                            <th>{t.answer}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selected.executions.map((execution) => (
                            <tr key={execution.probeId}>
                              <td className="mono" dir="ltr">
                                {execution.probeId}
                              </td>
                              <td>
                                <span className={execution.ok ? "status ok" : "status error"}>
                                  {execution.ok ? t.ok : (execution.error?.kind ?? t.status)}
                                </span>
                              </td>
                              <td className="mono">{formatNumber(locale, execution.latencyMs)}ms</td>
                              <td className="mono" dir="ltr">
                                {execution.rawModel ?? "-"}
                              </td>
                              <td className="mono" dir="ltr">
                                {execution.finishReason ?? "-"}
                              </td>
                              <td>
                                {execution.ok ? (
                                  <details>
                                    <summary>{t.viewAnswer}</summary>
                                    {execution.responseId ? (
                                      <p className="mono response-id" dir="ltr">
                                        {t.responseId}: {execution.responseId}
                                      </p>
                                    ) : null}
                                    {!execution.content.trim() && execution.reasoningContent ? (
                                      <p className="body-text muted">{t.reasoningOnly}</p>
                                    ) : null}
                                    <pre dir="auto">{execution.content || execution.reasoningContent || t.emptyResponse}</pre>
                                  </details>
                                ) : (
                                  <span>{execution.error?.message ?? t.requestFailed}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              ) : null}
            </div>
          ) : null}

          {activeSection === "updates" ? (
            <div className="stack pg" id="updates">
              <PageHero
                tone="violet"
                icon={<HistoryClockIcon />}
                kicker={t.navGroupSystem}
                titleId="updates-title"
                title={t.updatesTitle}
                lead={t.updatesIntro}
                art={<UpdateOrbitVisual />}
              >
                <button type="button" className="ref-primary" onClick={() => void checkUpdates()} disabled={isCheckingUpdates}>
                  {isCheckingUpdates ? t.checkingUpdates : t.checkUpdates}
                </button>
                <span className="pg-chip mono" dir="ltr">v{APP_VERSION}</span>
              </PageHero>

              <div className="update-layout">
                <section className="update-hero" aria-labelledby="updates-title">
                  <div className="update-version-row">
                    <span className="update-mark" aria-hidden="true">
                      <RefreshIcon />
                    </span>
                    <div>
                      <p className="kicker">{t.currentVersion}</p>
                      <h2 className="update-version mono" dir="ltr">{APP_VERSION}</h2>
                    </div>
                  </div>

                  <p className="update-state" role={updateError ? "alert" : "status"} aria-live="polite">
                    {isCheckingUpdates
                      ? t.checkingUpdates
                      : updateError ||
                        updateNotice ||
                        (updateInfo?.updateAvailable
                          ? fill(t.updateAvailable, {
                              latest: updateInfo.latestVersion,
                              current: updateInfo.currentVersion,
                            })
                          : t.updatesNotChecked)}
                  </p>

                  {updateInfo?.updateAvailable ? (
                    <div className="update-available" role="status">
                      <strong>{updateInfo.releaseName}</strong>
                      <span className="mono" dir="ltr">{updateInfo.latestVersion}</span>
                      <div className="hero-actions">
                        <a
                          className="btn btn-primary"
                          href={updateInfo.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(event) => {
                            if (IS_TAURI_RUNTIME) {
                              event.preventDefault();
                              void openExternal(updateInfo.downloadUrl);
                            }
                          }}
                        >
                          {t.downloadUpdate}
                        </a>
                        <a
                          className="btn btn-ghost"
                          href={updateInfo.releaseUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(event) => {
                            if (IS_TAURI_RUNTIME) {
                              event.preventDefault();
                              void openExternal(updateInfo.releaseUrl);
                            }
                          }}
                        >
                          {t.viewRelease}
                        </a>
                      </div>
                    </div>
                  ) : null}
                </section>

                <section className="panel update-meta" aria-label={t.systemStatus}>
                  <h2 className="panel-title">{t.systemStatus}</h2>
                  <dl className="kv">
                    <div>
                      <dt>{t.officialRepository}</dt>
                      <dd className={githubRepository === GITHUB_REPOSITORY_PLACEHOLDER ? "muted" : "mono"} dir="ltr">
                        {githubRepository === GITHUB_REPOSITORY_PLACEHOLDER
                          ? t.updateNotConfigured
                          : githubRepository || t.updateNotConfigured}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.datasetVersion}</dt>
                      <dd className="mono" dir="ltr">{REFERENCE_DATASET_VERSION}</dd>
                    </div>
                    <div>
                      <dt>{t.sysScoring}</dt>
                      <dd>{t.calibrationState}</dd>
                    </div>
                  </dl>

                  <p className="body-text muted">{t.securityBody}</p>
                </section>
              </div>
            </div>
          ) : null}
        </main>

        {activeSection !== "dashboard" ? <footer className="foot">
          <span>{t.footerSecurity}</span>
          <span>{t.footerScores}</span>
        </footer> : null}
      </div>
    </div>
  );
}
