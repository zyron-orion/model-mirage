import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactElement } from "react";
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
    navGroupWorkspace: "Workspace",
    navGroupSystem: "System",
    leadDashboard: "Verdict, providers, and probe activity in one pass.",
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
    navGroupWorkspace: "فضای کاری",
    navGroupSystem: "سیستم",
    leadDashboard: "حکم، پروایدرها و فعالیت تست‌ها در یک نگاه.",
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
}: {
  label: string;
  value: string;
  series: number[];
  tone: "violet" | "blue" | "green" | "amber";
  note: string;
}) {
  return (
    <article className={`stat tone-${tone}`}>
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
    return hash === "dashboard" || hash === "providers" || hash === "run" || hash === "results" || hash === "updates"
      ? hash
      : "dashboard";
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
  const searchRef = useRef<HTMLInputElement>(null);
  const [jumpQuery, setJumpQuery] = useState("");
  const [jumpOpen, setJumpOpen] = useState(false);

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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        setJumpOpen(true);
      }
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
  const jumpNeedle = jumpQuery.trim().toLowerCase();
  const pageMatches = jumpNeedle
    ? ([
        ["dashboard", t.navDashboard],
        ["providers", t.navProviders],
        ["run", t.navRun],
        ["results", t.navResults],
        ["updates", t.navUpdates],
      ] as Array<[NavSection, string]>).filter(([, label]) => label.toLowerCase().includes(jumpNeedle))
    : [];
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

  const navItems: Array<{ key: NavSection; label: string; icon: ReactElement; badge?: string }> = [
    {
      key: "dashboard",
      label: t.navDashboard,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
        </svg>
      ),
    },
    {
      key: "providers",
      label: t.navProviders,
      badge: formatNumber(locale, providers.length),
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="4" width="18" height="6.5" rx="2" />
          <rect x="3" y="13.5" width="18" height="6.5" rx="2" />
          <path d="M7 7.25h.01M7 16.75h.01" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      key: "run",
      label: t.navRun,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: "results",
      label: t.navResults,
      badge: allExecutions.length ? formatNumber(locale, allExecutions.length) : undefined,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      key: "updates",
      label: t.navUpdates,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v5h-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
  ];

  return (
    <div className="app" data-section={activeSection}>
      <aside className="rail">
        <a className="brand" href="#dashboard" onClick={() => selectSection("dashboard")} aria-label="ModelMirage">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none">
              <defs>
                <linearGradient id="mm-brand-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#a78bfa" />
                  <stop offset="0.55" stopColor="#8b5cf6" />
                  <stop offset="1" stopColor="#3e9bff" />
                </linearGradient>
              </defs>
              <path
                d="M7 30V12.5c0-1.1 1.3-1.6 2-.8l11 12.4 11-12.4c.7-.8 2-.3 2 .8V30"
                stroke="url(#mm-brand-grad)"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-text">
            <strong>ModelMirage</strong>
            <small>{t.brandSubtitle}</small>
          </span>
        </a>

        <nav className="rail-nav" aria-label={t.workspaceLabel}>
          <p className="rail-label">{t.navGroupWorkspace}</p>
          {navItems.slice(0, 4).map((item) => (
            <a
              key={item.key}
              href={`#${item.key}`}
              className={activeSection === item.key ? "rail-item active" : "rail-item"}
              aria-current={activeSection === item.key ? "page" : undefined}
              onClick={() => selectSection(item.key)}
            >
              <span className="rail-icon">{item.icon}</span>
              <span className="rail-text">{item.label}</span>
              {item.badge ? <span className="rail-badge mono">{item.badge}</span> : null}
            </a>
          ))}
          <p className="rail-label">{t.navGroupSystem}</p>
          {navItems.slice(4).map((item) => (
            <a
              key={item.key}
              href={`#${item.key}`}
              className={activeSection === item.key ? "rail-item active" : "rail-item"}
              aria-current={activeSection === item.key ? "page" : undefined}
              onClick={() => selectSection(item.key)}
            >
              <span className="rail-icon">{item.icon}</span>
              <span className="rail-text">{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="rail-foot">
          <div className="rail-status">
            <span className="status-dot" aria-hidden="true" />
            <span>
              <strong>{isRunning ? t.testingConnection : t.sidebarStatus}</strong>
              <small className="mono" dir="ltr">
                v{APP_VERSION}
              </small>
            </span>
          </div>
          <p className="rail-note">{t.localPill}</p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div
            className="search"
            role="search"
            onFocus={() => setJumpOpen(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setJumpOpen(false);
            }}
          >
            <span className="search-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="11" cy="11" r="7" />
                <path d="m16.5 16.5 4 4" strokeLinecap="round" />
              </svg>
            </span>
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
              aria-expanded={jumpOpen && jumpNeedle.length > 0}
              aria-controls="search-results"
              role="combobox"
              aria-autocomplete="list"
            />
            <kbd className="search-kbd mono" aria-hidden="true">
              Ctrl K
            </kbd>

            {jumpOpen && jumpNeedle ? (
              <div className="search-pop" id="search-results" role="listbox" aria-label={t.searchPlaceholder}>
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
            <button
              type="button"
              className="icon-button"
              onClick={() => {
                selectSection("updates");
                void checkUpdates();
              }}
              disabled={isCheckingUpdates}
              aria-label={isCheckingUpdates ? t.checkingUpdates : t.checkUpdates}
              title={t.checkUpdates}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                <path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v5h-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className="lang-switch" role="group" aria-label={t.languageLabel}>
              <button
                type="button"
                aria-pressed={locale === "fa"}
                className={locale === "fa" ? "active" : undefined}
                onClick={() => changeLocale("fa")}
              >
                فارسی
              </button>
              <button
                type="button"
                aria-pressed={locale === "en"}
                className={locale === "en" ? "active" : undefined}
                onClick={() => changeLocale("en")}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        <main id="top" className="page">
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
            <div className="stack">
              <div className="dash-top">
                <section className="hero" aria-labelledby="dash-title">
                  <div className="hero-copy">
                    <p className="kicker">{t.heroKicker}</p>
                    <h1 id="dash-title">{t.heroTitle}</h1>
                    <p className="hero-body">{t.heroBody}</p>
                    <div className="hero-actions">
                      <button type="button" className="btn btn-primary" onClick={() => selectSection("run")}>
                        {t.runFingerprint}
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={loadMockDemo} disabled={isRunning}>
                        {t.loadMock}
                      </button>
                    </div>
                  </div>
                  <div className="hero-visual tilt3d" aria-hidden="true" onMouseMove={handleTilt} onMouseLeave={resetTilt}>
                    <div className="hero-orbit">
                      <span className="orbit-ring" />
                      <Cube3d />
                    </div>
                    <dl className="hero-facts">
                      <div>
                        <dt>{t.claimedModel}</dt>
                        <dd className="mono" dir="ltr">
                          {providers[0]?.model || "-"}
                        </dd>
                      </div>
                      <div>
                        <dt>{t.baseUrl}</dt>
                        <dd className="mono hero-truncate" dir="ltr" title={providers[0]?.baseUrl}>
                          {providers[0]?.baseUrl || "-"}
                        </dd>
                      </div>
                      <div>
                        <dt>{t.probeSuite}</dt>
                        <dd>{mode === "full" ? t.full : t.quick}</dd>
                      </div>
                    </dl>
                  </div>
                </section>

                <section className="panel quick" aria-labelledby="quick-title">
                  <h2 id="quick-title" className="panel-title">
                    {t.quickActions}
                  </h2>
                  <div className="quick-list">
                    <button type="button" className="quick-item" onClick={() => selectSection("run")}>
                      <span className="quick-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" stroke="none" />
                        </svg>
                      </span>
                      <span className="quick-body">
                        <strong>{t.navRun}</strong>
                        <small className="mono">
                          {formatNumber(locale, plannedRequests)} · {t.kpiExecutions}
                        </small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="quick-item"
                      onClick={() => {
                        addProvider();
                        selectSection("providers");
                      }}
                      disabled={isRunning}
                    >
                      <span className="quick-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="quick-body">
                        <strong>{t.add}</strong>
                        <small className="mono">
                          {t.configuredProviders}: {formatNumber(locale, providers.length)}
                        </small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="quick-item"
                      onClick={() => {
                        selectSection("updates");
                        void checkUpdates();
                      }}
                      disabled={isCheckingUpdates}
                    >
                      <span className="quick-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v5h-5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="quick-body">
                        <strong>{t.checkUpdates}</strong>
                        <small className="mono" dir="ltr">
                          v{APP_VERSION}
                        </small>
                      </span>
                    </button>
                    <button type="button" className="quick-item" onClick={loadMockDemo} disabled={isRunning}>
                      <span className="quick-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="quick-body">
                        <strong>{t.loadMock}</strong>
                        <small className="mono" dir="ltr">
                          127.0.0.1:8787
                        </small>
                      </span>
                    </button>
                  </div>
                </section>
              </div>

              <section className="stat-row" aria-label={t.kpiExecutions}>
                <StatCard
                  label={t.kpiProviders}
                  value={assessments.length ? formatNumber(locale, assessments.length) : "-"}
                  series={[]}
                  tone="violet"
                  note={
                    assessments.length
                      ? fill(t.statConfigured, { n: formatNumber(locale, providers.length) })
                      : t.noRunData
                  }
                />
                <StatCard
                  label={t.kpiExecutions}
                  value={allExecutions.length ? formatNumber(locale, allExecutions.length) : "-"}
                  series={[]}
                  tone="blue"
                  note={
                    allExecutions.length
                      ? fill(t.statPerProvider, {
                          n: formatNumber(
                            locale,
                            Math.round(allExecutions.length / Math.max(1, assessments.length)),
                          ),
                        })
                      : t.noRunData
                  }
                />
                <StatCard
                  label={t.kpiSuccessful}
                  value={allExecutions.length ? formatNumber(locale, successfulExecutions.length) : "-"}
                  series={[]}
                  tone="green"
                  note={
                    allExecutions.length
                      ? fill(t.statSuccessRate, {
                          p: formatPercent(locale, (successfulExecutions.length / allExecutions.length) * 100),
                        })
                      : t.noRunData
                  }
                />
                <StatCard
                  label={t.kpiAvgLatency}
                  value={averageLatencyMs === null ? "-" : `${formatNumber(locale, averageLatencyMs)}ms`}
                  series={latencyValues}
                  tone="violet"
                  note={t.noRunData}
                />
              </section>

              <div className="dash-grid">
                <section className="panel" aria-labelledby="activity-title">
                  <div className="panel-head">
                    <h2 id="activity-title" className="panel-title">
                      {t.recentRuns}
                    </h2>
                    {runHistory.length ? (
                      <button type="button" className="link-btn" onClick={() => selectSection("results")}>
                        {t.navResults}
                      </button>
                    ) : null}
                  </div>
                  {runHistory.length ? (
                    <ol className="activity">
                      {[...runHistory]
                        .slice(-5)
                        .reverse()
                        .map((snapshot) => (
                          <li key={snapshot.verificationId} className="activity-row">
                            <span className="provider-avatar" aria-hidden="true">
                              {(snapshot.claimedModel?.trim().charAt(0) || snapshot.providerLabel.trim().charAt(0) || "M").toUpperCase()}
                            </span>
                            <span className="activity-body">
                              <strong>{snapshot.providerLabel}</strong>
                              <small className="mono" dir="ltr">
                                {snapshot.claimedModel || "-"}
                              </small>
                            </span>
                            <span className="activity-meta">
                              <span className="mono">{formatPercent(locale, snapshot.evidenceQuality)}</span>
                              <small>
                                {new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-nu-latn" : "en-US", {
                                  dateStyle: "short",
                                }).format(new Date(snapshot.timestamp))}
                              </small>
                            </span>
                          </li>
                        ))}
                    </ol>
                  ) : (
                    <div className="panel-empty">
                      <p>{t.noRecentRuns}</p>
                      <button type="button" className="btn btn-ghost" onClick={() => selectSection("run")}>
                        {t.navRun}
                      </button>
                    </div>
                  )}
                </section>

                <section className="panel" aria-labelledby="verdict-title">
                  <div className="panel-head">
                    <h2 id="verdict-title" className="panel-title">
                      {t.resultsTitle}
                    </h2>
                    {selected ? <span className={`verdict-pill ${selected.status}`}>{statusText(selected.status)}</span> : null}
                  </div>
                  {selected ? (
                    <>
                      <EvidenceGauge
                        value={selected.scores.evidenceQuality}
                        label={formatPercent(locale, selected.scores.evidenceQuality)}
                        caption={t.evidenceQuality}
                      />
                      <p className="dash-model">
                        <span className="mono" dir="ltr">
                          {selected.claimedModel}
                        </span>
                        <span className="muted">
                          {t.claimedFamily}: {familyLabel(selected.claimedFamily)}
                        </span>
                      </p>
                      <FamilyBars families={selected.families} locale={locale} limit={3} />
                      <button type="button" className="link-btn self-start" onClick={() => selectSection("results")}>
                        {t.navResults}
                      </button>
                    </>
                  ) : (
                    <div className="panel-empty">
                      <p>{t.dashNoRun}</p>
                      <button type="button" className="btn btn-primary" onClick={() => selectSection("run")}>
                        {t.dashQuickRun}
                      </button>
                    </div>
                  )}
                </section>

                <section className="panel" aria-labelledby="providers-mini-title">
                  <h2 id="providers-mini-title" className="panel-title">
                    {t.navProviders}
                  </h2>
                  <ul className="provider-mini">
                    {providers.map((provider) => {
                      const conn = connections[provider.id] ?? { state: "idle" as ConnectionState, message: "" };
                      return (
                        <li key={provider.id}>
                          <button type="button" className="provider-mini-row" onClick={() => selectSection("providers")}>
                            <span className="provider-avatar" aria-hidden="true">
                              {(provider.model.trim().charAt(0) || provider.label.trim().charAt(0) || "M").toUpperCase()}
                            </span>
                            <span className="provider-mini-body">
                              <strong>{provider.label}</strong>
                              <small className="mono" dir="ltr">
                                {provider.baseUrl || "-"}
                              </small>
                            </span>
                            <span className={`conn-chip ${conn.state}`}>
                              {conn.state === "ok" ? t.filterConnected : conn.state === "error" ? t.filterError : t.filterUntested}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section className="panel" aria-labelledby="system-title">
                  <h2 id="system-title" className="panel-title">
                    {t.systemStatus}
                  </h2>
                  <dl className="kv">
                    <div>
                      <dt>{t.configuredProviders}</dt>
                      <dd className="mono">{formatNumber(locale, providers.length)}</dd>
                    </div>
                    <div>
                      <dt>{t.filterConnected}</dt>
                      <dd className="mono" dir="ltr">
                        {formatNumber(locale, connectedCount)} / {formatNumber(locale, providers.length)}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.sysScoring}</dt>
                      <dd>{t.calibrationState}</dd>
                    </div>
                    <div>
                      <dt>{t.datasetVersion}</dt>
                      <dd className="mono" dir="ltr">
                        {REFERENCE_DATASET_VERSION}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.sysStorage}</dt>
                      <dd className="mono">{formatNumber(locale, runHistory.length)}</dd>
                    </div>
                  </dl>
                </section>

                <section className="panel" aria-labelledby="dash-log-title">
                  <div className="panel-head">
                    <h2 id="dash-log-title" className="panel-title">
                      {t.dashLiveLog}
                    </h2>
                    {isRunning ? <span className="live-tag">LIVE</span> : null}
                  </div>
                  {renderTerminal(6)}
                </section>

                <section className="panel" aria-labelledby="dash-security-title">
                  <h2 id="dash-security-title" className="panel-title">
                    {t.securityTitle}
                  </h2>
                  <p className="body-text">{t.securityBody}</p>
                  <p className="chip-static mono">{t.localPill}</p>
                </section>
              </div>
            </div>
          ) : null}

          {activeSection === "providers" ? (
            <div className="stack" id="providers">
              <section className="page-section" aria-labelledby="providers-title">
                <div className="section-head">
                  <div>
                    <h1 id="providers-title">{t.providersTitle}</h1>
                    <p>{t.providersIntro}</p>
                  </div>
                  <div className="section-actions">
                    <button type="button" className="btn btn-ghost" onClick={loadMockDemo} disabled={isRunning}>
                      {t.loadMock}
                    </button>
                    <button type="button" className="btn btn-primary" onClick={addProvider} disabled={isRunning}>
                      {t.add}
                    </button>
                  </div>
                </div>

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
                                className="icon-button danger"
                                onClick={() => removeProvider(provider.id)}
                                disabled={providers.length === 1 || isRunning}
                                aria-label={fill(t.removeProvider, { label: provider.label })}
                                title={t.remove}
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

          {activeSection === "run" ? (
            <div className="stack narrow" id="run">
              <section className="run-card" aria-labelledby="run-title">
                <div className="section-head">
                  <div>
                    <h1 id="run-title">{t.runTitle}</h1>
                    <p>{t.leadRun}</p>
                  </div>
                  <span className="badge-mono mono" dir="ltr">
                    {formatNumber(locale, providers.length)} × {formatNumber(locale, getProbeSuite(mode).length)} ×{" "}
                    {formatNumber(locale, rounds)}
                  </span>
                </div>

                <p className="body-text muted">
                  {fill(t.plannedRequests, { n: formatNumber(locale, plannedRequests) })} · {t.progressReady}
                </p>

                <fieldset className="seg">
                  <legend className="field-label">{t.probeSuite}</legend>
                  <label className={mode === "quick" ? "seg-opt active" : "seg-opt"}>
                    <input type="radio" name="probe-mode" checked={mode === "quick"} onChange={() => setMode("quick")} />
                    <span>{t.quick}</span>
                  </label>
                  <label className={mode === "full" ? "seg-opt active" : "seg-opt"}>
                    <input type="radio" name="probe-mode" checked={mode === "full"} onChange={() => setMode("full")} />
                    <span>{t.full}</span>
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
              </section>
            </div>
          ) : null}

          {activeSection === "results" ? (
            <div className="stack" id="results">
              <div className="section-head">
                <div>
                  <h1>{t.resultsTitle}</h1>
                  <p>{t.resultsIntro}</p>
                </div>
                {assessments.length ? (
                  <div className="section-actions">
                    <button type="button" className="btn btn-ghost" onClick={exportMarkdown}>
                      {t.exportMarkdown}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={exportCsv}>
                      {t.exportCsv}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => void exportPdf()}>
                      {t.exportPdf}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => void copyJson()}>
                      {t.copyJson}
                    </button>
                  </div>
                ) : null}
              </div>

              {!assessments.length ? (
                <div className="empty-state">
                  <div className="empty-hero">
                    <div className="empty-orbit" aria-hidden="true">
                      <Cube3d />
                    </div>
                    <div className="empty-copy">
                      <p className="kicker">{t.noResultsKicker}</p>
                      <h2>{t.noResultsTitle}</h2>
                      <p className="body-text">
                        {t.noResultsBefore} <code dir="ltr">npm run dev:mock</code>
                        {t.noResultsAfter}
                      </p>
                      <div className="hero-actions">
                        <button type="button" className="btn btn-primary" onClick={loadMockDemo}>
                          {t.loadMock}
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={() => selectSection("providers")}>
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
                      tone="violet"
                      note={t.noRunData}
                    />
                    <StatCard
                      label={t.kpiTokens}
                      value={reportedTokens ? formatNumber(locale, reportedTokens) : "-"}
                      series={[]}
                      tone="blue"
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

                  <article className="verdict tilt3d" aria-labelledby="verdict-card-title" onMouseMove={handleTilt} onMouseLeave={resetTilt}>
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
                        <ul className="evidence-list">
                          {selected.antiSpoofing.map((finding) => (
                            <li key={finding.id}>
                              <strong>{finding.classification}:</strong> {finding.detail}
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
                            {driftAlerts.map((alert) => (
                              <li key={`${alert.kind}-${alert.detail}`}>
                                <strong>{alert.kind}:</strong> {alert.detail}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="body-text muted">{t.noAntiSpoofing}</p>
                        )
                      ) : (
                        <p className="body-text muted">{t.driftNoData}</p>
                      )}
                    </section>
                  </div>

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
            <div className="stack narrow" id="updates">
              <section className="run-card" aria-labelledby="updates-title">
                <div className="section-head">
                  <div>
                    <h1 id="updates-title">{t.updatesTitle}</h1>
                    <p className="body-text">{t.updatesIntro}</p>
                  </div>
                  <span className="badge-mono mono" dir="ltr">
                    {APP_VERSION}
                  </span>
                </div>

                <dl className="kv">
                  <div>
                    <dt>{t.officialRepository}</dt>
                    <dd className="mono" dir="ltr">
                      {githubRepository || GITHUB_REPOSITORY}
                    </dd>
                  </div>
                  <div>
                    <dt>{t.currentVersion}</dt>
                    <dd className="mono" dir="ltr">
                      {APP_VERSION}
                    </dd>
                  </div>
                  <div>
                    <dt>{t.datasetVersion}</dt>
                    <dd className="mono" dir="ltr">
                      {REFERENCE_DATASET_VERSION}
                    </dd>
                  </div>
                  <div>
                    <dt>{t.sysScoring}</dt>
                    <dd>{t.calibrationState}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => void checkUpdates()}
                  disabled={isCheckingUpdates}
                >
                  {isCheckingUpdates ? t.checkingUpdates : t.checkUpdates}
                </button>

                {updateNotice ? (
                  <div className="alert success" role="status">
                    {updateNotice}
                  </div>
                ) : null}
                {updateError ? (
                  <div className="alert error" role="alert">
                    {updateError}
                  </div>
                ) : null}
                {updateInfo?.updateAvailable ? (
                  <div className="update-available" role="status">
                    <strong>
                      {fill(t.updateAvailable, {
                        latest: updateInfo.latestVersion,
                        current: updateInfo.currentVersion,
                      })}
                    </strong>
                    <span>{updateInfo.releaseName}</span>
                    <div className="hero-actions">
                      <a className="btn btn-primary" href={updateInfo.downloadUrl} target="_blank" rel="noreferrer">
                        {t.downloadUpdate}
                      </a>
                      <a className="btn btn-ghost" href={updateInfo.releaseUrl} target="_blank" rel="noreferrer">
                        {t.viewRelease}
                      </a>
                    </div>
                  </div>
                ) : null}

                <div className="divider" />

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

                <p className="body-text muted">{t.securityBody}</p>
              </section>
            </div>
          ) : null}
        </main>

        <footer className="foot">
          <span>{t.footerSecurity}</span>
          <span>{t.footerScores}</span>
        </footer>
      </div>
    </div>
  );
}
