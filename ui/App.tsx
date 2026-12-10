import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { getProbeSuite } from "../src/fingerprint/probes";
import { assessProvider, familyLabel } from "../src/fingerprint/scoring";
import { executeProbe } from "../src/providers/executeProbe";
import { executeWithFallback } from "../src/providers/router";
import { renderCsvReport, renderMarkdownReport } from "../src/report";
import { buildAdaptiveSuite } from "../src/fingerprint/adaptive";
import { compareSnapshots, createSnapshot, type RunSnapshot } from "../src/fingerprint/drift";
import { REFERENCE_DATASET_VERSION } from "../src/reference/profiles";
import { downloadPdfReport } from "./pdfReport";
import { APP_VERSION, GITHUB_REPOSITORY, GITHUB_REPOSITORY_PLACEHOLDER } from "../src/version";
import { checkForUpdates, resolveConfiguredRepository, type UpdateInfo } from "../src/updates/github";
import type {
  FamilyId,
  Probe,
  ProviderAssessment,
  ProviderConfig,
} from "../src/types";

type Locale = "fa" | "en";
type NavSection = "dashboard" | "providers" | "run" | "results" | "updates";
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
      "Enter the endpoint you want to audit. Your key stays in this tab and is sent only to that endpoint.",
    add: "Add",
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
    showKeys: "Show API keys in this tab",
    runTitle: "Run fingerprint",
    probeSuite: "Probe suite",
    quick: "Quick · 8 probes",
    full: "Full · 16 probes",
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
      "Probabilities are evidence-weighted estimates, not proof of an exact model version.",
    exportMarkdown: "Export Markdown",
    copyJson: "Copy JSON",
    checkSettings: "Check the provider settings.",
    noResultsKicker: "Start with the local mock",
    noResultsTitle: "No results yet",
    noResultsBefore: "Run the mock provider with",
    noResultsAfter:
      ", keep the default target, then start the fingerprint. For a cloud endpoint, the probes go only to the Base URL you entered.",
    inspectorTitle: "Session inspector",
    sessionStatus: "Session status",
    recentRuns: "Recent runs",
    noRecentRuns: "No completed run is stored in this browser yet.",
    securityTitle: "Local security model",
    securityBody:
      "No account or telemetry. API keys stay in this tab and go only to the endpoint you entered. Scores remain experimental until a labeled reference dataset exists.",
    stepConfigureBody: "Add the target endpoint and claimed model, or load the local mock.",
    stepRunBody: "Run the selected probes against each provider separately.",
    stepReviewBody: "Inspect scores, evidence, metadata mismatches, and drift before trusting a claim.",
    configuredProviders: "Providers configured",
    loadMock: "Load mock demo settings",
    claimedFamily: "Claimed family",
    confidence: "confidence",
    mostLikely: "Experimental family similarity",
    evidence: "Evidence",
    noEvidence: "No family-specific evidence was collected in this run.",
    compareTitle: "Provider comparison",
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
      "Local-first prototype: analysis runs in the browser tab. Cloud requests go only to the Base URL above.",
    footerScores:
      "Scores are estimates from behavior, latency, errors, and self-identification signals.",
    verdictConsistent: "Claim looks consistent",
    verdictMixed: "Mixed evidence",
    verdictInconsistent: "Claim looks inconsistent",
    verdictInconclusive: "Inconclusive",
    ok: "OK",
    targetProvider: "Target provider",
    backupProvider: "Backup provider",
    mockTargetProvider: "Mock target provider",
    provider: "Provider",
    moveUp: "Move {label} up",
    moveDown: "Move {label} down",
    removeProvider: "Remove {label}",
    baseUrlRequired: "{label}: base URL is required.",
    modelRequired: "{label}: claimed model is required.",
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
    mockLoaded:
      "Mock demo loaded. Start the mock provider with npm run dev:mock, then run the fingerprint.",
    jsonCopied: "JSON report copied to clipboard.",
    copyFailed: "Clipboard copy failed. Use Export Markdown instead.",
    updatesTitle: "Updates",
    updatesIntro:
      "Check GitHub Releases only when you click. Nothing is sent to a ModelMirage server.",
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
    advancedRepository: "Optional repository override",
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
    navBadgeLocal: "Local",
    dashTitle: "Everything at a glance",
    dashNoRun: "No run yet. Start a fingerprint and the verdict will appear here.",
    dashQuickRun: "Quick run",
    dashLiveLog: "Live probe log",
    filterAll: "All",
    filterConnected: "Connected",
    filterUntested: "Not tested",
    filterError: "Error",
    heroKicker: "Unified verification for LLM endpoints",
    heroTitle: "Is this endpoint really serving the model it claims?",
    heroBody:
      "Send a small probe suite to any OpenAI-compatible endpoint and compare behavioral evidence, latency, and metadata, locally with your own key.",
    heroCardTitle: "Claimed vs. observed",
    heroCardHint: "Evidence-weighted family estimates, never just the returned model name.",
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
    driftNoData: "Run the same provider twice to compare behavior over time.",
    classifierConfidence: "Classifier confidence",
    calibratedProbability: "Calibrated probability",
    statusStrong: "Strong match",
    statusLikely: "Likely match",
    statusPartial: "Partial match",
    statusMismatch: "Mismatch detected",
    statusUnknown: "Unknown model",
    statusInconclusive: "Inconclusive",
  },
  fa: {
    brandSubtitle: "اثرانگشت‌یابی لوکال پروایدر",
    consoleTitle: "کنسول اعتبارسنجی",
    navProviders: "پروایدرها",
    navRun: "اجرای تست",
    navResults: "نتیجه‌ها",
    navUpdates: "به‌روزرسانی",
    localPill: "بدون حساب · بدون ردیابی",
    languageLabel: "زبان",
    providersTitle: "پروایدرها",
    providersIntro:
      "آدرس سرویسی را وارد کن که می‌خواهی بررسی شود. کلیدت در همین تب می‌ماند و فقط به همان آدرس ارسال می‌شود.",
    add: "افزودن",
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
    showKeys: "نمایش کلیدها در این تب",
    runTitle: "اجرای تست مدل",
    probeSuite: "مجموعه تست‌ها",
    quick: "سریع · 8 تست",
    full: "کامل · 16 تست",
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
    resultsIntro: "درصدها برآورد بر اساس شواهد هستند، نه اثبات نسخه دقیق مدل.",
    exportMarkdown: "خروجی Markdown",
    copyJson: "کپی JSON",
    checkSettings: "تنظیمات پروایدر را بررسی کن.",
    noResultsKicker: "با ماک لوکال شروع کن",
    noResultsTitle: "هنوز نتیجه‌ای نیست",
    noResultsBefore: "ماک را با دستور",
    noResultsAfter:
      "اجرا کن، هدف پیش‌فرض را نگه دار و تست را شروع کن. برای سرویس ابری، تست‌ها فقط به آدرس پایه واردشده ارسال می‌شوند.",
    inspectorTitle: "بازرس نشست",
    sessionStatus: "وضعیت نشست",
    recentRuns: "اجراهای اخیر",
    noRecentRuns: "هنوز اجرای کاملی در این مرورگر ذخیره نشده است.",
    securityTitle: "مدل امنیتی لوکال",
    securityBody:
      "بدون حساب و بدون ردیابی. کلید API فقط در همین تب می‌ماند و فقط به آدرسی که وارد کرده‌ای ارسال می‌شود. امتیازها تا زمان وجود دیتاست برچسب‌دار، آزمایشی می‌مانند.",
    stepConfigureBody: "آدرس سرویس و مدل ادعایی را وارد کن، یا دمو‌ی لوکال را بارگذاری کن.",
    stepRunBody: "تست‌های انتخاب‌شده را برای هر پروایدر به‌صورت جدا اجرا کن.",
    stepReviewBody: "امتیازها، شواهد، ناسازگاری متادیتا و تغییر رفتار را قبل از اعتماد بررسی کن.",
    configuredProviders: "پروایدرهای تنظیم‌شده",
    loadMock: "بارگذاری تنظیمات دمو",
    claimedFamily: "خانواده ادعایی",
    confidence: "اطمینان",
    mostLikely: "شباهت آزمایشی خانواده‌ها (غیرکالیبره)",
    evidence: "شواهد",
    noEvidence: "در این اجرا شاهد مشخصی برای یک خانواده جمع‌آوری نشد.",
    compareTitle: "مقایسه پروایدرها",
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
      "نسخه لوکال‌محور: تحلیل در تب مرورگر انجام می‌شود و درخواست ابری فقط به آدرس پایه بالا می‌رود.",
    footerScores: "امتیازها بر اساس رفتار، سرعت، خطاها و نشانه‌های هویت تخمین زده می‌شوند.",
    verdictConsistent: "ادعا سازگار به نظر می‌رسد",
    verdictMixed: "شواهد دوپهلو است",
    verdictInconsistent: "ادعا ناسازگار به نظر می‌رسد",
    verdictInconclusive: "نامشخص",
    ok: "موفق",
    targetProvider: "پروایدر هدف",
    backupProvider: "پروایدر پشتیبان",
    mockTargetProvider: "پروایدر هدف دمو",
    provider: "پروایدر",
    moveUp: "انتقال {label} به بالا",
    moveDown: "انتقال {label} به پایین",
    removeProvider: "حذف {label}",
    baseUrlRequired: "{label}: آدرس پایه لازم است.",
    modelRequired: "{label}: مدل ادعایی لازم است.",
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
    mockLoaded:
      "تنظیمات دمو بارگذاری شد. ماک را با npm run dev:mock اجرا کن و بعد تست را شروع کن.",
    jsonCopied: "گزارش JSON در کلیپ‌بورد کپی شد.",
    copyFailed: "کپی در کلیپ‌بورد ناموفق بود. از خروجی Markdown استفاده کن.",
    updatesTitle: "به‌روزرسانی‌ها",
    updatesIntro:
      "فقط وقتی روی دکمه کلیک می‌کنی، انتشارهای گیت‌هاب بررسی می‌شوند. چیزی به سرور ModelMirage ارسال نمی‌شود.",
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
    advancedRepository: "تغییر ریپو به‌صورت دستی (پیشرفته)",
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
    navBadgeLocal: "لوکال",
    navDashboard: "داشبورد",
    dashTitle: "همه‌چیز در یک نگاه",
    dashNoRun: "هنوز اجرایی انجام نشده است. یک تست مدل اجرا کن تا حکم اینجا نمایش داده شود.",
    dashQuickRun: "اجرای سریع",
    dashLiveLog: "لاگ زنده تست‌ها",
    filterAll: "همه",
    filterConnected: "متصل",
    filterUntested: "تست‌نشده",
    filterError: "خطادار",
    heroKicker: "اعتبارسنجی یکپارچه برای اندپوینت‌های LLM",
    heroTitle: "آیا این سرویس واقعاً همان مدلی را اجرا می‌کند که ادعا می‌کند؟",
    heroBody:
      "یک مجموعه تست کوچک را به هر آدرس سازگار با OpenAI بفرست و شواهد رفتاری، زمان پاسخ و فراداده را لوکال و با کلید خودت مقایسه کن.",
    heroCardTitle: "ادعا در برابر مشاهده",
    heroCardHint: "برآورد خانواده‌ها بر اساس شواهد است، نه فقط نام مدل برگشتی.",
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
    driftNoData: "یک پروایدر را دو بار تست کن تا تغییر رفتار آن در طول زمان مقایسه شود.",
    classifierConfidence: "اطمینان طبقه‌بند",
    calibratedProbability: "احتمال کالیبره‌شده",
    statusStrong: "تطابق قوی",
    statusLikely: "تطابق محتمل",
    statusPartial: "تطابق نسبی",
    statusMismatch: "ناسازگاری تشخیص داده شد",
    statusUnknown: "مدل ناشناخته",
    statusInconclusive: "نامشخص",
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
      baseUrl: "http://127.0.0.1:8787/v1",
      model: "gpt-5",
      apiKey: "",
      protocol: "openai-compatible",
    },
    {
      id: "fallback-1",
      label: t.backupProvider,
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "llama3.1",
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

function Cube3d() {
  return (
    <span className="cube3d" aria-hidden="true">
      <span className="cube-face cf-front">M</span>
      <span className="cube-face cf-back" />
      <span className="cube-face cf-right" />
      <span className="cube-face cf-left" />
      <span className="cube-face cf-top" />
      <span className="cube-face cf-bottom" />
    </span>
  );
}

function handleTilt(event: { currentTarget: HTMLElement; clientX: number; clientY: number }) {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const px = (event.clientX - rect.left) / rect.width - 0.5;
  const py = (event.clientY - rect.top) / rect.height - 0.5;
  el.style.setProperty("--tilt-y", `${(px * 10).toFixed(2)}deg`);
  el.style.setProperty("--tilt-x", `${(-py * 8).toFixed(2)}deg`);
}

function resetTilt(event: { currentTarget: HTMLElement }) {
  event.currentTarget.style.setProperty("--tilt-x", "0deg");
  event.currentTarget.style.setProperty("--tilt-y", "0deg");
}

function EvidenceGauge({ value, label, caption }: { value: number; label: string; caption: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  const offset = 251 - (251 * clamped) / 100;
  const gradId = `mm-gauge-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <div className="gauge-wrap">
      <svg viewBox="0 0 200 112" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3E9BFF" />
            <stop offset="0.55" stopColor="#22D3EE" />
            <stop offset="1" stopColor="#F2C14E" />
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

export function App() {
  const [locale, setLocale] = useState<Locale>(() =>
    readStorage("modelmirage-lang") === "en" ? "en" : "fa",
  );
  const t: Strings = STRINGS[locale];
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    const hash = window.location.hash.replace("#", "");
    return hash === "dashboard" || hash === "run" || hash === "results" || hash === "updates" ? hash : "dashboard";
  });
  const [providers, setProviders] = useState<ProviderDraft[]>(() => initialProviders(locale));
  const [connections, setConnections] = useState<Record<string, ConnectionStatus>>({});
  const [mode, setMode] = useState<"quick" | "full">("full");
  const [rounds, setRounds] = useState(2);
  const [providerQuery, setProviderQuery] = useState("");
  const [maxRequests, setMaxRequests] = useState(200);
  const [tokenBudget, setTokenBudget] = useState(0);
  const [runHistory, setRunHistory] = useState<RunSnapshot[]>(() => {
    try {
      const parsed = JSON.parse(readStorage("modelmirage-run-history") ?? "[]") as unknown;
      return Array.isArray(parsed) ? (parsed as RunSnapshot[]) : [];
    } catch {
      return [];
    }
  });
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
  const [githubRepository, setGithubRepository] = useState(
    () =>
      resolveConfiguredRepository(
        readStorage("modelmirage-github-repo"),
        import.meta.env.VITE_MODEL_MIRAGE_REPOSITORY as string | undefined,
      ),
  );
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateNotice, setUpdateNotice] = useState("");
  const [updateError, setUpdateError] = useState("");
  const cancelRef = useRef(false);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "fa" ? "rtl" : "ltr";
    document.title = locale === "fa" ? "ModelMirage | بررسی مدل" : "ModelMirage";
    writeStorage("modelmirage-lang", locale);
  }, [locale]);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash === "dashboard" || hash === "run" || hash === "results" || hash === "updates" || hash === "providers") {
        setActiveSection(hash);
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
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
  const comparisonFamilies = useMemo(() => {
    const ids = new Set<FamilyId>();
    for (const assessment of assessments) {
      for (const family of assessment.families.slice(0, 3)) ids.add(family.family);
    }
    return [...ids];
  }, [assessments]);

  function statusText(status: ProviderAssessment["status"]): string {
    switch (status) {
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

  function selectSection(section: NavSection) {
    setActiveSection(section);
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  }

  function changeLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    setConnections({});
    setNotice("");
  }

  function updateProvider(id: string, patch: Partial<ProviderDraft>) {
    setProviders((current) =>
      current.map((provider) => (provider.id === id ? { ...provider, ...patch } : provider)),
    );
    setConnections((current) => ({ ...current, [id]: { state: "idle", message: "" } }));
  }

  function addProvider() {
    const id = makeId("provider");
    setProviders((current) => [
      ...current,
      {
        id,
        label: `${t.provider} ${formatNumber(locale, current.length + 1)}`,
        baseUrl: "",
        model: "",
        apiKey: "",
        protocol: "openai-compatible",
      },
    ]);
  }

  function removeProvider(id: string) {
    setProviders((current) => (current.length > 1 ? current.filter((item) => item.id !== id) : current));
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
      } catch {
        return fill(t.baseUrlInvalid, { label: provider.label });
      }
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
      const estimatedRequests = providers.length * jobs.length;
      if (estimatedRequests > maxRequests) {
        setError(t.requestLimitExceeded);
        return;
      }
      let spentTokens = 0;
      let budgetStopped = false;
      const nextAssessments: ProviderAssessment[] = [];

      for (const draft of providers) {
        const provider = toConfig(draft);
        const executions = [];
        for (const [index, job] of jobs.entries()) {
          if (cancelRef.current) break;
          setProgress(
            fill(t.testingProvider, {
              label: provider.label,
              current: formatNumber(locale, index + 1),
              total: formatNumber(locale, jobs.length),
              id: job.probe.id,
            }),
          );
          const execution = await executeProbe(provider, job.probe, { timeoutMs });
          executions.push({
            ...execution,
            expectedContains: job.probe.expectedContains,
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
            cancelRef.current = true;
            setProgress(t.tokenBudgetExceeded);
            break;
          }
        }
        const assessment = assessProvider(provider, executions);
        nextAssessments.push(assessment);
        setAssessments([...nextAssessments]);
        if (cancelRef.current) break;
      }

      if (!cancelRef.current && nextAssessments.length) {
        const snapshots = nextAssessments.map((assessment) => createSnapshot(assessment));
        setRunHistory((current) => {
          const next = [...current, ...snapshots].slice(-100);
          writeStorage("modelmirage-run-history", JSON.stringify(next));
          return next;
        });
      }

      setSelectedIndex(0);
      setNotice(budgetStopped ? t.tokenBudgetExceeded : cancelRef.current ? t.runStopped : t.runComplete);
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
      const result = await executeWithFallback(providers.map(toConfig), FALLBACK_PROBE);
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

  function loadMockDemo() {
    setProviders((current) => {
      const [first, ...rest] = current;
      if (!first) return initialProviders(locale);
      return [
        { ...first, label: t.mockTargetProvider, baseUrl: "http://127.0.0.1:8787/v1", model: "gpt-5", apiKey: "" },
        ...rest,
      ];
    });
    setMode("full");
    setRounds(2);
    setAssessments([]);
    setError("");
    setNotice(t.mockLoaded);
    setActiveSection("providers");
    if (window.location.hash !== "#providers") window.location.hash = "providers";
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  }

  function exportMarkdown() {
    if (!assessments.length) return;
    const blob = new Blob([renderMarkdownReport(assessments)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelmirage-report.md";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    if (!assessments.length) return;
    const blob = new Blob([renderCsvReport(assessments)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelmirage-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function exportPdf() {
    if (!assessments.length) return;
    try {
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
      githubRepository,
      import.meta.env.VITE_MODEL_MIRAGE_REPOSITORY as string | undefined,
    );
    setGithubRepository(repo);
    writeStorage("modelmirage-github-repo", repo);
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
      <div className="terminal" aria-label={t.dashLiveLog}>
        <div className="term-head">
          <span className="tdot r" aria-hidden="true" />
          <span className="tdot y" aria-hidden="true" />
          <span className="tdot g" aria-hidden="true" />
          <span className="mono" dir="ltr">session.log</span>
          <span className="term-live">LIVE</span>
        </div>
        {liveLog.length ? (
          liveLog.slice(-limit).map((line, index) => (
            <div className="term-line" key={`${line.probeId}-${line.time}-${index}`}>
              <span className="term-time">{line.time}</span>
              <span className={line.ok ? "term-ok" : "term-err"}>{line.ok ? t.ok : "ERR"}</span>
              <span className="term-id" dir="ltr">{line.probeId}</span>
              <span className="term-ms">{formatNumber(locale, line.latencyMs)}ms</span>
            </div>
          ))
        ) : (
          <p className="term-empty">{t.progressReady}</p>
        )}
      </div>
    );
  }

  return (
    <div className={`app-shell view-${activeSection}`}>
      <aside className="orr-sidebar">
        <a className="brand" href="#dashboard" aria-label="ModelMirage" onClick={() => selectSection("dashboard")}>
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>
            <strong>ModelMirage</strong>
            <small>{t.brandSubtitle}</small>
          </span>
          <svg className="brand-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </a>
        <p className="side-section-label">{t.workspaceLabel}</p>
        <nav className="side-nav" aria-label="Workspace">
          <a
            href="#dashboard"
            className={activeSection === "dashboard" ? "active" : undefined}
            aria-current={activeSection === "dashboard" ? "location" : undefined}
            onClick={() => selectSection("dashboard")}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>
            {t.navDashboard}
          </a>
          <a
            href="#providers"
            className={activeSection === "providers" ? "active" : undefined}
            aria-current={activeSection === "providers" ? "location" : undefined}
            onClick={() => selectSection("providers")}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01" strokeLinecap="round"/></svg>
            {t.navProviders}
            <span className="nav-badge mono">{formatNumber(locale, providers.length)}</span>
          </a>
          <a
            href="#run"
            className={activeSection === "run" ? "active" : undefined}
            aria-current={activeSection === "run" ? "location" : undefined}
            onClick={() => selectSection("run")}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" stroke="none"/></svg>
            {t.navRun}
          </a>
          <a
            href="#results"
            className={activeSection === "results" ? "active" : undefined}
            aria-current={activeSection === "results" ? "location" : undefined}
            onClick={() => selectSection("results")}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round"/></svg>
            {t.navResults}
            {allExecutions.length ? <span className="nav-badge mono">{formatNumber(locale, allExecutions.length)}</span> : null}
          </a>
          <a
            href="#updates"
            className={activeSection === "updates" ? "active" : undefined}
            aria-current={activeSection === "updates" ? "location" : undefined}
            onClick={() => selectSection("updates")}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v5h-5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            {t.navUpdates}
            <span className="nav-badge nav-badge-blue">{t.navBadgeLocal}</span>
          </a>
        </nav>
        <div className="side-status">
          <strong><span className="status-dot" aria-hidden="true" />{t.sidebarStatus}</strong>
          <span className="side-version mono" dir="ltr">v{APP_VERSION}</span>
          <span className="side-security">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V6l7-3Z" strokeLinejoin="round"/><path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round"/></svg>
            {t.securityTitle}
          </span>
        </div>
      </aside>

      <div className="orr-main">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{activeSection === "dashboard" ? t.navDashboard : activeSection === "providers" ? t.navProviders : activeSection === "run" ? t.navRun : activeSection === "results" ? t.navResults : t.navUpdates}</h1>
            <p>{t.consoleTitle}</p>
          </div>
          {activeSection === "providers" ? (
          <div className="topbar-search">
            <label className="sr-only" htmlFor="provider-search">{t.searchProviders}</label>
            <input
              id="provider-search"
              value={providerQuery}
              onChange={(event) => setProviderQuery(event.target.value)}
              placeholder={t.searchProviders}
              autoComplete="off"
            />
            <span className="search-kbd" aria-hidden="true">⌘K</span>
          </div>
          ) : null}
        <div className="topbar-actions">
          <button
            type="button"
            className="button secondary compact update-top-button"
            onClick={() => { selectSection("updates"); void checkUpdates(); }}
            disabled={isCheckingUpdates}
          >
            {isCheckingUpdates ? t.checkingUpdates : t.navUpdates}
          </button>
          <div className="language-switch" role="group" aria-label={t.languageLabel}>
            <button
              type="button"
              aria-pressed={locale === "fa"}
              className={locale === "fa" ? "active" : ""}
              onClick={() => changeLocale("fa")}
            >
              فارسی
            </button>
            <button
              type="button"
              aria-pressed={locale === "en"}
              className={locale === "en" ? "active" : ""}
              onClick={() => changeLocale("en")}
            >
              English
            </button>
          </div>
          <span className="local-pill">{t.localPill}</span>
        </div>
      </header>

      {activeSection === "providers" ? (
      <section className="hero-banner" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="hero-kicker">{t.heroKicker}</p>
          <h2 id="hero-title">{t.heroTitle}</h2>
          <p className="hero-body">{t.heroBody}</p>
          <div className="hero-actions">
            <a className="button hero-primary" href="#run" onClick={() => selectSection("run")}>
              {t.runFingerprint}
              <svg className="hero-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </a>
            <button type="button" className="button hero-ghost" onClick={loadMockDemo} disabled={isRunning}>
              {t.loadMock}
            </button>
          </div>
        </div>
        <div className="hero-card tilt3d" aria-hidden="true" onMouseMove={handleTilt} onMouseLeave={resetTilt}>
          <div className="hero-card-head">
            <span>{t.heroCardTitle}</span>
            <Cube3d />
            <span className="hero-live-dot" />
          </div>
          <div className="hero-row">
            <span>{t.claimedModel}</span>
            <strong className="mono" dir="ltr">{providers[0]?.model || "—"}</strong>
          </div>
          <div className="hero-row">
            <span>{t.baseUrl}</span>
            <strong className="mono hero-row-value" dir="ltr">{providers[0]?.baseUrl || "—"}</strong>
          </div>
          <div className="hero-row">
            <span>{t.probeSuite}</span>
            <strong>{mode === "full" ? t.full : t.quick}</strong>
          </div>
          <div className="hero-row">
            <span>{t.configuredProviders}</span>
            <strong className="mono">{formatNumber(locale, providers.length)}</strong>
          </div>
          <p className="hero-card-hint">{t.heroCardHint}</p>
        </div>
      </section>
      ) : null}

      {activeSection === "results" && assessments.length ? (
      <section className="kpi-strip" aria-label={t.resultsTitle}>
        <div className="kpi-card">
          <span>{t.kpiProviders}</span>
          <strong>{assessments.length ? formatNumber(locale, assessments.length) : "—"}</strong>
          <small>{assessments.length ? t.noRunData.replace(t.noRunData, "") || "" : t.noRunData}</small>
        </div>
        <div className="kpi-card">
          <span>{t.kpiExecutions}</span>
          <strong>{allExecutions.length ? formatNumber(locale, allExecutions.length) : "—"}</strong>
        </div>
        <div className="kpi-card">
          <span>{t.kpiSuccessful}</span>
          <strong>{allExecutions.length ? formatNumber(locale, successfulExecutions.length) : "—"}</strong>
        </div>
        <div className="kpi-card">
          <span>{t.kpiAvgLatency}</span>
          <strong>{averageLatencyMs === null ? "—" : `${formatNumber(locale, averageLatencyMs)}ms`}</strong>
        </div>
        <div className="kpi-card">
          <span>{t.kpiTokens}</span>
          <strong>{reportedTokens ? formatNumber(locale, reportedTokens) : "—"}</strong>
        </div>
      </section>
      ) : null}

      {(error || notice) ? (
        <div className="global-alerts">
          {error ? (
            <div className="alert error" role="alert">
              <strong>{t.checkSettings}</strong>
              <span>{error}</span>
            </div>
          ) : null}
          {notice ? <div className="alert success" role="status">{notice}</div> : null}
        </div>
      ) : null}

      <main id="top" className="workspace">
        <section className="dashboard-panel" id="dashboard" aria-labelledby="dash-title">
          <div className="dash-head">
            <p className="eyebrow">{t.heroKicker}</p>
            <h2 id="dash-title">{t.dashTitle}</h2>
            <p>{t.heroBody}</p>
          </div>
          <div className="dash-grid">
            <article className="card db5">
              <div className="dash-card-head">
                <div><h3>{t.resultsTitle}</h3><small>{t.mostLikely}</small></div>
                {selected ? <span className={`verdict-pill ${selected.status}`}>{statusText(selected.status)}</span> : null}
              </div>
              <EvidenceGauge value={selected ? selected.scores.evidenceQuality : 0} label={selected ? formatPercent(locale, selected.scores.evidenceQuality) : "—"} caption={t.evidenceQuality} />
              {selected ? (
                <p className="dash-verdict-model"><span className="mono" dir="ltr">{selected.claimedModel}</span><span className="muted">· {t.claimedFamily}: {familyLabel(selected.claimedFamily)}</span></p>
              ) : (
                <>
                  <p className="hint dash-center-text">{t.dashNoRun}</p>
                  <div className="dash-center-actions"><button type="button" className="button primary" onClick={() => selectSection("run")}>{t.navRun}</button></div>
                </>
              )}
            </article>

            <article className="card db4">
              <div className="dash-card-head">
                <div><h3>{t.navProviders}</h3><small>{t.configuredProviders}: {formatNumber(locale, providers.length)}</small></div>
                <button type="button" className="button ghost compact" onClick={() => selectSection("providers")}>{t.navProviders}</button>
              </div>
              <div className="dash-provider-list">
                {providers.map((provider) => {
                  const conn = connections[provider.id] ?? { state: "idle" as ConnectionState, message: "" };
                  return (
                    <button type="button" className="dash-provider" key={provider.id} onClick={() => selectSection("providers")}>
                      <span className="provider-avatar" aria-hidden="true">{(provider.model.trim().charAt(0) || provider.label.trim().charAt(0) || "M").toUpperCase()}</span>
                      <span className="dash-provider-who"><strong>{provider.label}</strong><span className="mono" dir="ltr">{provider.baseUrl} · {provider.model}</span></span>
                      <span className={`dotc ${conn.state}`} aria-hidden="true" />
                      <span className="dash-provider-status">{conn.message || t.notTested}</span>
                    </button>
                  );
                })}
              </div>
            </article>

            <article className="card db3">
              <div className="dash-card-head"><div><h3>{t.dashQuickRun}</h3><small>{t.probeSuite}</small></div></div>
              <div className="seg-ctl" role="group" aria-label={t.probeSuite}>
                <button type="button" aria-pressed={mode === "quick"} className={mode === "quick" ? "active" : ""} onClick={() => setMode("quick")}>{t.quick}</button>
                <button type="button" aria-pressed={mode === "full"} className={mode === "full" ? "active" : ""} onClick={() => setMode("full")}>{t.full}</button>
              </div>
              <button type="button" className="play-cta" onClick={() => selectSection("run")} aria-label={t.runFingerprint}>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7L8 5Z" /></svg>
              </button>
              <p className="hint dash-center-text">{formatNumber(locale, providers.length * getProbeSuite(mode).length * rounds)} {t.kpiExecutions}</p>
            </article>

            <div className="kpi-card db3"><span>{t.kpiProviders}</span><strong>{assessments.length ? formatNumber(locale, assessments.length) : "—"}</strong><svg className="spark" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true"><polyline points={sparkPoints(latencyValues)} fill="none" stroke="#8B5CFF" strokeWidth="2.5" /></svg></div>
            <div className="kpi-card db3"><span>{t.kpiExecutions}</span><strong>{allExecutions.length ? formatNumber(locale, allExecutions.length) : "—"}</strong><svg className="spark" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true"><polyline points={sparkPoints(latencyValues)} fill="none" stroke="#3E9BFF" strokeWidth="2.5" /></svg></div>
            <div className="kpi-card db3"><span>{t.kpiSuccessful}</span><strong>{allExecutions.length ? formatNumber(locale, successfulExecutions.length) : "—"}</strong><svg className="spark" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true"><polyline points={sparkPoints(latencyValues)} fill="none" stroke="#2FD27D" strokeWidth="2.5" /></svg></div>
            <div className="kpi-card db3"><span>{t.kpiAvgLatency}</span><strong>{averageLatencyMs === null ? "—" : `${formatNumber(locale, averageLatencyMs)}ms`}</strong><svg className="spark" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true"><polyline points={sparkPoints(latencyValues)} fill="none" stroke="#F5B544" strokeWidth="2.5" /></svg></div>

            <article className="card db7">
              <div className="dash-card-head"><div><h3>{t.mostLikely}</h3><small>{t.resultsIntro}</small></div><button type="button" className="button ghost compact" onClick={() => selectSection("results")}>{t.navResults}</button></div>
              {selected ? (
                <div className="family-bars">
                  {selected.families.slice(0, 5).map((family, index) => (
                    <div className="family-row" key={family.family}>
                      <div className="family-label-row"><span>{familyLabel(family.family)}</span><strong>{formatPercent(locale, family.probability)}</strong></div>
                      <div className="bar-track" aria-hidden="true"><div className={index === 0 ? "bar-fill top" : "bar-fill"} style={{ width: `${Math.max(2, family.probability)}%` }} /></div>
                    </div>
                  ))}
                </div>
              ) : <p className="hint">{t.dashNoRun}</p>}
            </article>

            <article className="card db5">
              <div className="dash-card-head"><div><h3>{t.dashLiveLog}</h3><small>{t.fallbackLogLabel}</small></div><span className={isRunning ? "pill-live on" : "pill-live"}>LIVE</span></div>
              {renderTerminal(6)}
            </article>

            <article className="card db7">
              <div className="dash-card-head"><div><h3>{t.recentRuns}</h3></div></div>
              {runHistory.length ? (
                <ol className="recent-list">
                  {[...runHistory].slice(-5).reverse().map((snapshot) => (
                    <li key={snapshot.verificationId}>
                      <strong>{snapshot.providerLabel}</strong>
                      <span>{snapshot.claimedModel || "—"}</span>
                      <small>{new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-nu-latn" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(snapshot.timestamp))}{" · "}{formatPercent(locale, snapshot.evidenceQuality)}</small>
                    </li>
                  ))}
                </ol>
              ) : <p className="hint">{t.noRecentRuns}</p>}
            </article>

            <article className="card db5">
              <div className="dash-card-head"><div><h3>{t.securityTitle}</h3></div></div>
              <p className="hint inspector-copy">{t.securityBody}</p>
              <span className="local-pill dash-security-chip">{t.localPill}</span>
            </article>
          </div>
        </section>

        <aside className="config-panel" id="providers" aria-labelledby="providers-title">
          <div className="panel-heading">
            <div>
              <h2 id="providers-title">{t.providersTitle}</h2>
              <p>{t.providersIntro}</p>
            </div>
            <div className="page-head-actions">
              <button type="button" className="button secondary compact" onClick={loadMockDemo} disabled={isRunning}>
                {t.loadMock}
              </button>
              <button type="button" className="button primary compact" onClick={addProvider} disabled={isRunning}>
                {t.add}
              </button>
            </div>
          </div>

          <div className="filters" role="group" aria-label={t.providersTitle}>
            {(([["all", t.filterAll], ["ok", t.filterConnected], ["idle", t.filterUntested], ["error", t.filterError]]) as const).map(([key, label]) => (
              <button key={key} type="button" className={providerFilter === key ? "fchip active" : "fchip"} aria-pressed={providerFilter === key} onClick={() => setProviderFilter(key)}>{label}</button>
            ))}
          </div>

          <div className="provider-list">
            {visibleProviders.map(({ provider, index }) => {
              const connection = connections[provider.id] ?? { state: "idle" as ConnectionState, message: "" };
              return (
                <section className={`provider-card ${connection.state}`} key={provider.id} aria-labelledby={`${provider.id}-title`}>
                  <div className="provider-card-head">
                    <div className="provider-title-wrap">
                      <span className="provider-avatar" aria-hidden="true">
                        {(provider.model.trim().charAt(0) || provider.label.trim().charAt(0) || "M").toUpperCase()}
                      </span>
                      <span className="provider-title-text">
                        <h3 id={`${provider.id}-title`}>{index === 0 ? t.primaryTarget : t.comparisonFallback}</h3>
                        <span className="provider-order">{t.order} {formatNumber(locale, index + 1)}</span>
                      </span>
                    </div>
                    <div className="icon-actions">
                      <button
                        type="button"
                        className="button ghost compact"
                        onClick={() => moveProvider(provider.id, -1)}
                        disabled={index === 0 || isRunning}
                        aria-label={fill(t.moveUp, { label: provider.label })}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </button>
                      <button
                        type="button"
                        className="button ghost compact"
                        onClick={() => moveProvider(provider.id, 1)}
                        disabled={index === providers.length - 1 || isRunning}
                        aria-label={fill(t.moveDown, { label: provider.label })}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </button>
                      <button
                        type="button"
                        className="button ghost compact danger"
                        onClick={() => removeProvider(provider.id)}
                        disabled={providers.length === 1 || isRunning}
                        aria-label={fill(t.removeProvider, { label: provider.label })}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round"/></svg>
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
                      className="button secondary"
                      onClick={() => void testConnection(provider)}
                      disabled={connection.state === "testing" || isRunning}
                    >
                      {connection.state === "testing" ? t.testingConnection : t.testConnection}
                    </button>
                    <span className={`connection-status ${connection.state}`} role="status">
                      {connection.message || t.notTested}
                    </span>
                  </div>
                </section>
              );
            })}
          </div>

          <label className="check-row">
            <input type="checkbox" checked={showKeys} onChange={(event) => setShowKeys(event.target.checked)} />
            {t.showKeys}
          </label>

          <section className="run-box" id="run" aria-labelledby="run-title">
            <h2 id="run-title">{t.runTitle}</h2>
            <fieldset className="mode-group">
              <legend>{t.probeSuite}</legend>
              <label>
                <input type="radio" name="probe-mode" checked={mode === "quick"} onChange={() => setMode("quick")} />
                {t.quick}
              </label>
              <label>
                <input type="radio" name="probe-mode" checked={mode === "full"} onChange={() => setMode("full")} />
                {t.full}
              </label>
            </fieldset>

            <div className="probe-cloud" dir="ltr" aria-label={t.probeSuite}>
              {getProbeSuite(mode).map((probe) => (
                <span className="pchip" key={probe.id}>{probe.id}</span>
              ))}
            </div>

            <div className="field">
              <label htmlFor="timeout">{t.timeout} · <span className="mono">{formatNumber(locale, timeoutMs / 1000)}s</span></label>
              <input id="timeout" className="timeout-range" type="range" min={15} max={60} step={15} value={timeoutMs / 1000} onChange={(event) => setTimeoutMs(Number(event.target.value) * 1000)} />
            </div>

            <div className="field">
              <label htmlFor="rounds">{t.rounds}</label>
              <select id="rounds" value={rounds} onChange={(event) => setRounds(Number(event.target.value))}>
                <option value={1}>{t.oneRound}</option>
                <option value={2}>{t.twoRounds}</option>
              </select>
            </div>

            <div className="guardrails-grid">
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
            </div>

            {isRunning ? (
              <button type="button" className="button danger run-button" onClick={() => { cancelRef.current = true; setProgress(t.stopping); }}>
                {t.stop}
              </button>
            ) : (
              <button type="button" className="button primary run-button" onClick={() => void runFingerprint()} disabled={providers.length === 0}>
                {t.runFingerprint}
              </button>
            )}
            <div className="run-terminal">{renderTerminal(9)}</div>
            <p className="progress-text" role="status" aria-live="polite">{progress || t.progressReady}</p>

            <button
              type="button"
              className="button secondary full-width"
              onClick={() => void runFallbackCheck()}
              disabled={providers.length < 2 || isRunning || isFallbackRunning}
            >
              {isFallbackRunning ? t.fallbackChecking : t.fallbackButton}
            </button>
            {providers.length < 2 ? <p className="hint">{t.fallbackHint}</p> : null}
            {fallbackLog.length ? (
              <ol className="fallback-log" aria-label={t.fallbackLogLabel}>
                {fallbackLog.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}
              </ol>
            ) : null}
          </section>

          <section className="run-box update-box" id="updates" aria-labelledby="updates-title">
            <h2 id="updates-title">{t.updatesTitle}</h2>
            <p className="hint update-intro">{t.updatesIntro}</p>
            <p className="version-line">
              <span>{t.officialRepository}</span>
              <strong dir="ltr">{githubRepository || GITHUB_REPOSITORY}</strong>
            </p>
            <p className="version-line">
              <span>{t.currentVersion}</span>
              <strong dir="ltr">{APP_VERSION}</strong>
            </p>
            <details className="advanced-repo">
              <summary>{t.advancedRepository}</summary>
              <div className="field">
                <label htmlFor="github-repository">{t.githubRepository}</label>
                <input
                  id="github-repository"
                  dir="ltr"
                  value={githubRepository}
                  onChange={(event) => {
                    setGithubRepository(event.target.value);
                    if (event.target.value.trim()) {
                      writeStorage("modelmirage-github-repo", event.target.value);
                    } else {
                      removeStorage("modelmirage-github-repo");
                    }
                    setUpdateInfo(null);
                    setUpdateNotice("");
                    setUpdateError("");
                  }}
                  placeholder="owner/model-mirage"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
            </details>
            <button
              type="button"
              className="button secondary full-width"
              onClick={() => void checkUpdates()}
              disabled={isCheckingUpdates}
            >
              {isCheckingUpdates ? t.checkingUpdates : t.checkUpdates}
            </button>
            {updateNotice ? (
              <div className="alert success update-alert" role="status">{updateNotice}</div>
            ) : null}
            {updateError ? (
              <div className="alert error update-alert" role="alert">{updateError}</div>
            ) : null}
            {updateInfo?.updateAvailable ? (
              <div className="update-available" role="status">
                <strong>
                  {fill(t.updateAvailable, { latest: updateInfo.latestVersion, current: updateInfo.currentVersion })}
                </strong>
                <span>{updateInfo.releaseName}</span>
                <div className="update-actions">
                  <a className="button primary" href={updateInfo.downloadUrl} target="_blank" rel="noreferrer">
                    {t.downloadUpdate}
                  </a>
                  <a className="button secondary" href={updateInfo.releaseUrl} target="_blank" rel="noreferrer">
                    {t.viewRelease}
                  </a>
                </div>
              </div>
            ) : null}
          </section>
        </aside>

        <section className="results-panel" id="results" aria-labelledby="results-title">
          <div className="results-head">
            <div>
              <h2 id="results-title">{t.resultsTitle}</h2>
              <p>{t.resultsIntro}</p>
            </div>
            {assessments.length ? (
              <div className="result-actions">
                <button type="button" className="button secondary" onClick={exportMarkdown}>{t.exportMarkdown}</button>
                <button type="button" className="button secondary" onClick={exportCsv}>{t.exportCsv}</button>
                <button type="button" className="button secondary" onClick={() => void exportPdf()}>{t.exportPdf}</button>
                <button type="button" className="button secondary" onClick={() => void copyJson()}>{t.copyJson}</button>
              </div>
            ) : null}
          </div>

          {!assessments.length ? (
            <div className="empty-state">
              <div className="empty-hero">
                <div className="empty-orbit" aria-hidden="true">
                  <Cube3d />
                </div>
                <div>
                  <p className="empty-kicker">{t.noResultsKicker}</p>
                  <h3>{t.noResultsTitle}</h3>
                  <p>
                    {t.noResultsBefore} <code dir="ltr">npm run dev:mock</code>{t.noResultsAfter}
                  </p>
                  <div className="empty-actions">
                    <button type="button" className="button primary" onClick={loadMockDemo}>{t.loadMock}</button>
                    <button type="button" className="button secondary" onClick={() => selectSection("providers")}>{t.navProviders}</button>
                  </div>
                </div>
              </div>
              <div className="workflow-steps">
                <div>
                  <span>01</span>
                  <h4>{t.navProviders}</h4>
                  <p>{t.stepConfigureBody}</p>
                </div>
                <div>
                  <span>02</span>
                  <h4>{t.navRun}</h4>
                  <p>{t.stepRunBody}</p>
                </div>
                <div>
                  <span>03</span>
                  <h4>{t.navResults}</h4>
                  <p>{t.stepReviewBody}</p>
                </div>
              </div>
            </div>
          ) : selected ? (
            <>
              <div className="provider-tabs" role="group" aria-label={t.resultsTitle}>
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

              <article className="verdict-card tilt3d" aria-labelledby="verdict-title" onMouseMove={handleTilt} onMouseLeave={resetTilt}>
                <div>
                  <p className="eyebrow">{t.claimedModel}</p>
                  <h3 id="verdict-title" className="claimed-model">{selected.claimedModel}</h3>
                  <p className="verdict-line">
                    <span className={`verdict-pill ${selected.status}`}>{statusText(selected.status)}</span>
                    <span>{t.claimedFamily}: {familyLabel(selected.claimedFamily)}</span>
                  </p>
                  <div className="compare-box">
                    <div className="model-box"><small>{t.claimedModel}</small><span className="mono" dir="ltr">{selected.claimedModel}</span></div>
                    <span className="compare-arrow" aria-hidden="true">←</span>
                    <div className="model-box"><small>{t.mostLikely}</small><span>{selected.families[0] ? familyLabel(selected.families[0].family) : "—"}</span></div>
                  </div>
                </div>
                <div className="confidence">
                  <EvidenceGauge value={selected.scores.evidenceQuality} label={formatPercent(locale, selected.scores.evidenceQuality)} caption={t.evidenceQuality} />
                </div>
              </article>

              <section className="analysis-grid" aria-label={t.resultsTitle}>
                <div className="analysis-card">
                  <h3>{t.mostLikely}</h3>
                  <div className="family-bars">
                    {selected.families.slice(0, 5).map((family, index) => (
                      <div className="family-row" key={family.family}>
                        <div className="family-label-row">
                          <span>{familyLabel(family.family)}</span>
                          <strong>{formatPercent(locale, family.probability)}</strong>
                        </div>
                        <div className="bar-track" aria-hidden="true">
                          <div className={index === 0 ? "bar-fill top" : "bar-fill"} style={{ width: `${Math.max(2, family.probability)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="analysis-card">
                  <h3>{t.evidence}</h3>
                  <ul className="evidence-list">
                    {selected.families.flatMap((family) =>
                      family.evidence.slice(0, 3).map((item) => (
                        <li key={`${family.family}-${item}`}>
                          <strong>{familyLabel(family.family)}:</strong> {localizeEvidence(item, locale)}
                        </li>
                      )),
                    ).slice(0, 10)}
                  </ul>
                  {!selected.families.some((family) => family.evidence.length) ? (
                    <p className="hint">{t.noEvidence}</p>
                  ) : null}
                </div>
              </section>

              <section className="compare-card" aria-labelledby="scores-title">
                <h3 id="scores-title">{t.scoreBreakdown}</h3>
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
                    <div className="score-row" key={String(label)} style={{ "--score-w": value === null ? "3%" : `${Number(value)}%`, "--score-o": value === null ? 0.25 : 1 } as CSSProperties}>
                      <span>{label}</span>
                      <strong>{value === null ? t.insufficientEvidence : formatPercent(locale, Number(value))}</strong>
                    </div>
                  ))}
                </div>
              </section>

              <section className="compare-card" aria-labelledby="anti-spoof-title">
                <h3 id="anti-spoof-title">{t.antiSpoofingTitle}</h3>
                {selected.antiSpoofing.length ? (
                  <ul className="evidence-list">
                    {selected.antiSpoofing.map((finding) => (
                      <li key={finding.id}>
                        <strong>{finding.classification}:</strong> {finding.detail}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">{t.noAntiSpoofing}</p>
                )}
              </section>

              <section className="compare-card" aria-labelledby="drift-title">
                <h3 id="drift-title">{t.driftTitle}</h3>
                {selectedHistory.length >= 2 ? (
                  driftAlerts.length ? (
                    <ul className="evidence-list">
                      {driftAlerts.map((alert) => (
                        <li key={`${alert.kind}-${alert.detail}`}>
                          <strong>{alert.kind}:</strong> {alert.detail}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="hint">{t.noAntiSpoofing}</p>
                  )
                ) : (
                  <p className="hint">{t.driftNoData}</p>
                )}
              </section>

              {assessments.length > 1 ? (
                <section className="compare-card" aria-labelledby="compare-title">
                  <h3 id="compare-title">{t.compareTitle}</h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{t.family}</th>
                          {assessments.map((assessment) => <th key={assessment.providerId}>{assessment.providerLabel}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonFamilies.map((familyId) => (
                          <tr key={familyId}>
                            <th scope="row">{familyLabel(familyId)}</th>
                            {assessments.map((assessment) => {
                              const match = assessment.families.find((item) => item.family === familyId);
                              return <td key={assessment.providerId}>{match ? formatPercent(locale, match.probability) : "—"}</td>;
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}

              <section className="executions-card" aria-labelledby="executions-title">
                <h3 id="executions-title">{t.probeExecutions}</h3>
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
                          <td className="mono" dir="ltr">{execution.probeId}</td>
                          <td>
                            <span className={execution.ok ? "status ok" : "status error"}>
                              {execution.ok ? t.ok : execution.error?.kind ?? t.status}
                            </span>
                          </td>
                          <td className="mono">{formatNumber(locale, execution.latencyMs)}ms</td>
                          <td className="mono" dir="ltr">{execution.rawModel ?? "—"}</td>
                          <td className="mono" dir="ltr">{execution.finishReason ?? "—"}</td>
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
                                  <p className="hint">{t.reasoningOnly}</p>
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
        </section>

        <aside className="inspector-panel" aria-labelledby="inspector-title">
          <h2 id="inspector-title">{t.inspectorTitle}</h2>

          <section className="inspector-card" aria-labelledby="session-status-title">
            <h3 id="session-status-title">{t.sessionStatus}</h3>
            <div className="status-row">
              <span>{t.configuredProviders}</span>
              <strong>{formatNumber(locale, providers.length)}</strong>
            </div>
            <div className="status-row">
              <span>{t.currentVersion}</span>
              <strong className="mono" dir="ltr">{APP_VERSION}</strong>
            </div>
            <div className="status-row">
              <span>{t.datasetVersion}</span>
              <strong className="mono" dir="ltr">{REFERENCE_DATASET_VERSION}</strong>
            </div>
            <div className="status-row">
              <span>{t.calibrationState}</span>
              <strong>{t.evidenceQuality}: {selected ? formatPercent(locale, selected.scores.evidenceQuality) : "—"}</strong>
            </div>
          </section>

          <section className="inspector-card" aria-labelledby="recent-runs-title">
            <h3 id="recent-runs-title">{t.recentRuns}</h3>
            {runHistory.length ? (
              <ol className="recent-list">
                {[...runHistory].slice(-5).reverse().map((snapshot) => (
                  <li key={snapshot.verificationId}>
                    <strong>{snapshot.providerLabel}</strong>
                    <span>{snapshot.claimedModel || "—"}</span>
                    <small>
                      {new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-nu-latn" : "en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(snapshot.timestamp))}
                      {" · "}
                      {formatPercent(locale, snapshot.evidenceQuality)}
                    </small>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="hint">{t.noRecentRuns}</p>
            )}
          </section>

          <section className="inspector-card" aria-labelledby="security-model-title">
            <h3 id="security-model-title">{t.securityTitle}</h3>
            <p className="hint inspector-copy">{t.securityBody}</p>
          </section>
        </aside>
      </main>

      <footer className="footer-note">
        <span>{t.footerSecurity}</span>
        <span>{t.footerScores}</span>
      </footer>
      </div>
    </div>
  );
}
