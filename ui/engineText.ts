type Locale = "fa" | "en";

interface Phrase {
  pattern: RegExp;
  render: (match: RegExpExecArray) => string;
}

/**
 * Persian rendering of the analysis-engine vocabulary.
 *
 * The analyzers (consensus, routing, explanation, DNA) intentionally produce
 * English sentences: they are also the text of the Markdown/JSON reports the
 * CLI writes. The GUI is Persian-first, so the labels and the generated
 * sentences are mapped here instead of duplicating the analysis logic with
 * locale strings. Anything that is not matched is shown unchanged, so a new
 * engine sentence degrades to English rather than disappearing.
 */
const ENUM_LABELS: Record<string, string> = {
  "supports-claim": "به نفع ادعا",
  "contradicts-claim": "علیه ادعا",
  inconclusive: "نامشخص",
  "strong-agreement": "اتفاق قوی",
  agreement: "اتفاق نظر",
  mixed: "نظر مختلط",
  conflict: "تضاد",
  "insufficient-evidence": "شواهد ناکافی",
  "consistent-behavior": "رفتار پایدار",
  "behavioral-variation": "نوسان رفتاری",
  "possible-routing-change": "تغییر مسیریابی محتمل",
  "possible-model-substitution": "جایگزینی مدل محتمل",
  support: "حمایت",
  oppose: "مخالفت",
  neutral: "بی‌طرف",
  behavioral: "رفتار مدل",
  capability: "توانمندی",
  statistical: "آماری",
  metadata: "فراداده",
  consistency: "پایداری پاسخ",
  routing: "مسیریابی",
  anomaly: "ناهنجاری",
  "reference-comparison": "مقایسه با مرجع",
  "metadata-mismatch": "ناسازگاری فراداده",
  "strong-behavioral-mismatch": "ناسازگاری شدید رفتاری",
  "possible-proxy-interference": "دخالت واسط محتمل",
  "metadata-inconsistency": "ناهمخوانی فراداده",
  "top-family-change": "تغییر خانواده‌ی برتر",
  "status-change": "تغییر وضعیت",
  "evidence-quality-change": "تغییر کیفیت شواهد",
  "capability-change": "تغییر توانمندی",
  "latency-change": "تغییر تأخیر",
  "returned-model-variance": "اختلاف در مدل برگشتی",
  "self-identification-variance": "اختلاف در خودشناسی",
  "repeated-answer-variation": "اختلاف پاسخ‌های تکرارشده",
  "repeats-not-comparable": "تکرارها قابل مقایسه نیستند",
  "latency-shift": "جهش تأخیر",
  "finish-reason-variance": "اختلاف دلیل پایان",
  "insufficient-samples": "نمونه‌ی ناکافی",
  none: "هیچ",
  low: "کم",
  medium: "متوسط",
  high: "زیاد",
};

export function engineLabel(value: string, locale: Locale): string {
  if (locale === "en") return value;
  return ENUM_LABELS[value] ?? value;
}

const PHRASES: Phrase[] = [
  {
    pattern: /^Engines do not justify a firm claim \(agreement: (.+), supporting weight (\d+), opposing weight (\d+)\)\.$/,
    render: (m) => `موتورها ادعای قاطعی را توجیه نمی‌کنند (اتفاق: ${engineLabel(m[1]!, "fa")}، وزن حمایت ${m[2]}، وزن مخالفت ${m[3]}).`,
  },
  {
    pattern: /^Independent engines mostly support the claimed identity \(agreement: (.+), supporting weight (\d+), opposing weight (\d+)\)\. This is corroborating evidence, not proof\.$/,
    render: (m) => `موتورها عمدتاً از هویت ادعاشده حمایت می‌کنند (اتفاق: ${engineLabel(m[1]!, "fa")}، وزن حمایت ${m[2]}، وزن مخالفت ${m[3]}). این شواهد همسوست، نه اثبات.`,
  },
  {
    pattern: /^Independent engines mostly contradict the claimed identity \(agreement: (.+), supporting weight (\d+), opposing weight (\d+)\)\. Investigations should treat the claim as doubtful, not as disproven\.$/,
    render: (m) => `موتورها عمدتاً با هویت ادعاشده مخالف‌اند (اتفاق: ${engineLabel(m[1]!, "fa")}، وزن حمایت ${m[2]}، وزن مخالفت ${m[3]}). این ادعا مشکوک است، نه ردشده.`,
  },
  {
    pattern: /^Self-identification matched the claimed (.+) family in (\d+)\/(\d+) identity probe\(s\); (\d+)\/(\d+) successful answers were substantive\.$/,
    render: (m) => `خودشناسی در ${m[2]} از ${m[3]} کاوش هویت با خانواده‌ی ادعایی ${m[1]} خواند؛ ${m[4]} از ${m[5]} پاسخ کامل بود.`,
  },
  {
    pattern: /^Self-identification never matched the claimed (.+) family \((.+) observed\)\. Wrappers can rename models, so this is weak evidence\.$/,
    render: (m) => `خودشناسی هرگز با خانواده‌ی ادعایی ${m[1]} نخواند (مشاهده‌شده: ${m[2]}). واسط‌ها می‌توانند نام مدل را عوض کنند؛ این شاهد ضعیفی است.`,
  },
  {
    pattern: /^No decisive self-identification signal was observed\.$/,
    render: () => "هیچ نشانه‌ی قاطعی از خودشناسی مشاهده نشد.",
  },
  {
    pattern: /^No capability probe with an expected marker succeeded\.$/,
    render: () => "هیچ کاوش توانمندی با مارکر مورد انتظار موفق نشد.",
  },
  {
    pattern:
      /^Expected markers were present in (\d+)\/(\d+) checked capability probe\(s\)\. Capability success is not identity proof; it only shows the endpoint performed the tasks\.$/,
    render: (m) =>
      `مارکرهای مورد انتظار در ${m[1]} از ${m[2]} کاوش توانمندی دیده شد. موفقیت در توانمندی اثبات هویت نیست؛ فقط نشان می‌دهد اندپوینت کارها را انجام داده است.`,
  },
  {
    pattern:
      /^Response-length coefficient of variation (.+), latency coefficient of variation (.+?) across (\d+) successful probe\(s\)\. Extreme dispersion can indicate mixed routing, but workload differences also contribute\.$/,
    render: (m) =>
      `ضریب تغییرات طول پاسخ ${m[1]} و تأخیر ${m[2]} در ${m[3]} کاوش موفق. پراکنش زیاد می‌تواند نشانه‌ی مسیریابی مختلط باشد، ولی تفاوت حجم کار هم در آن اثر دارد.`,
  },
  {
    pattern: /^Metadata consistency score (\d+|null) over (\d+) probe\(s\) that returned a model field\./,
    render: (m) => `سازگاری فراداده ${m[1]} روی ${m[2]} کاوشی که فیلد مدل را برگرداند.`,
  },
  {
    pattern: /^The endpoint returned no model metadata; this engine has no signal\.$/,
    render: () => "اندپوینت هیچ فراداده‌ی مدلی برنگرداند؛ این موتور سیگنالی ندارد.",
  },
  {
    pattern: /^Identical normalized answers in (\d+)\/(\d+) repeated group\(s\)\./,
    render: (m) => `پاسخ یکسان در ${m[1]} از ${m[2]} گروه تکرارشده.`,
  },
  {
    pattern: /^No repeated probe groups ran, so consistency across rounds is unobserved\.$/,
    render: () => "هیچ گروه تکرارشده‌ای اجرا نشد؛ پایداری بین دورها مشاهده نشد.",
  },
  {
    pattern: /^Routing analysis classified this run as (.+) with (\d+) finding\(s\)\.$/,
    render: (m) => `تحلیل مسیریابی این اجرا را ${engineLabel(m[1]!, "fa")} با ${m[2]} یافته دسته‌بندی کرد.`,
  },
  {
    pattern: /^(\d+) anti-spoofing finding\(s\) were recorded: (.+)\.$/,
    render: (m) => `${m[1]} یافته‌ی ضدجعل ثبت شد: ${m[2]}.`,
  },
  {
    pattern: /^No anomaly was observed in this run\. Absence of a finding is not proof of authenticity\.$/,
    render: () => "در این اجرا ناهنجاری‌ای دیده نشد؛ نبودِ یافته اثبات اصالت نیست.",
  },
  {
    pattern: /^No claimed family to compare against the reference ranking\.$/,
    render: () => "خانواده‌ی ادعایی برای مقایسه با رتبه‌بندی مرجع وجود ندارد.",
  },
  {
    pattern:
      /^Reference similarity ranks (.+) first \((.+)%\) and the claimed (.+) at (.+)%\. These are uncalibrated experimental similarities\.$/,
    render: (m) =>
      `رتبه‌بندی مرجع ${m[1]} را اول نشان می‌دهد (${m[2]}٪) و خانواده‌ی ادعایی ${m[3]} را در ${m[4]}٪. این‌ها شباهت‌های آزمایشی و کالیبره‌نشده‌اند.`,
  },
  {
    pattern: /^Returned model metadata \((.+)\) maps to (.+), not the claimed (.+) family\.$/,
    render: (m) => `فراداده‌ی برگشتی (${m[1]}) به ${m[2]} نگاشت می‌شود، نه خانواده‌ی ادعایی ${m[3]}.`,
  },
  {
    pattern:
      /^Self-identification suggests (.+), while the claimed family is (.+)\. System prompts or wrappers can cause this, so it is not proof of substitution\.$/,
    render: (m) =>
      `خودشناسی به ${m[1]} اشاره دارد، در حالی که خانواده‌ی ادعایی ${m[2]} است. پرامپت سیستم یا واسط می‌تواند باعث این شود، پس اثبات جایگزینی نیست.`,
  },
  {
    pattern: /^Returned model metadata \((.+)\) does not exactly match the claimed model \((.+)\), although both map to the same family\.$/,
    render: (m) => `فراداده‌ی برگشتی (${m[1]}) با مدل ادعایی (${m[2]}) دقیقاً یکی نیست، هرچند هر دو یک خانواده‌اند.`,
  },
  {
    pattern: /^Self-identification was inconsistent across probes: (.+)\.$/,
    render: (m) => `خودشناسی بین کاوش‌ها ناسازگار بود: ${m[1]}.`,
  },
  {
    pattern: /^No routing or substitution signal was observed in this run\. That is not proof that the endpoint never routes differently\.$/,
    render: () => "در این اجرا هیچ نشانه‌ای از مسیریابی یا جایگزینی دیده نشد. این اثبات نمی‌کند که اندپوینت هرگز مسیر دیگری نمی‌رود.",
  },
  {
    pattern: /^This classification is a signal for further testing, not proof of substitution\. Re-run the same suite in separate sessions to corroborate it\.$/,
    render: () => "این دسته‌بندی نشانه‌ای برای آزمون بیشتر است، نه اثبات جایگزینی. برای تأیید، همان مجموعه را در نشست‌های جداگانه تکرار کن.",
  },
  {
    pattern: /^The endpoint returned different model identifiers across probes: (.+)\./,
    render: (m) => `اندپوینت شناسه‌های مدل متفاوتی برگرداند: ${m[1]}.`,
  },
  {
    pattern: /^Self-identification differed across identity probes: (.+)\./,
    render: (m) => `خودشناسی بین کاوش‌های هویت متفاوت بود: ${m[1]}.`,
  },
  {
    pattern: /^Repeated probes returned different normalized answers in most repeated groups \(identical ratio (.+) over (\d+) group\(s\)\)\./,
    render: (m) => `پاسخ‌های تکرارشده در بیشتر گروه‌ها متفاوت بود (نسبت یکسانی ${m[1]} روی ${m[2]} گروه).`,
  },
  {
    pattern: /^Average latency rose from (\d+)ms in round 1 to (\d+)ms in later rounds\./,
    render: (m) => `میانگین تأخیر از ${m[1]}ms در دور اول به ${m[2]}ms در دورهای بعد رسید.`,
  },
  {
    pattern: /^Finish reasons varied across probes: (.+)\./,
    render: (m) => `دلیل پایان بین کاوش‌ها متفاوت بود: ${m[1]}.`,
  },
  {
    pattern: /^Only (\d+) successful probe\(s\); routing cannot be assessed reliably\.$/,
    render: (m) => `فقط ${m[1]} کاوش موفق؛ مسیریابی قابل ارزیابی نیست.`,
  },
  {
    pattern: /^No status could be derived/,
    render: () => "وضعیتی استخراج نشد",
  },
  {
    pattern: /^Exact model match: insufficient evidence/,
    render: () => "تطابق دقیق مدل: شواهد ناکافی (فراداده‌ی مدل قابل مقایسه نبود).",
  },
  {
    pattern: /^Provider match: insufficient evidence/,
    render: () => "تطابق ارائه‌دهنده: شواهد ناکافی (ارائه‌دهنده قابل استنباط نبود).",
  },
  {
    pattern: /^Version match: insufficient evidence/,
    render: () => "تطابق نسخه: شواهد ناکافی (نسخه‌ی قابل خواندن روی یکی از طرف‌ها نبود).",
  },
  {
    pattern: /^Infrastructure similarity: not measured/,
    render: () => "شباهت زیرساخت: اندازه‌گیری نشد (سیگنال معتبری وجود ندارد).",
  },
  {
    pattern: /^Returned-model metadata was absent from all successful probes\.$/,
    render: () => "در هیچ‌یک از کاوش‌های موفق فراداده‌ی مدل وجود نداشت.",
  },
  {
    pattern: /^Token-usage metadata was not reported\.$/,
    render: () => "فراداده‌ی مصرف توکن گزارش نشد.",
  },
  {
    pattern: /^No structured-output \(JSON\) probe ran\.$/,
    render: () => "هیچ کاوش خروجی ساختاریافته (JSON) اجرا نشد.",
  },
  {
    pattern: /^No repeated probes ran, so consistency across rounds is unobserved\.$/,
    render: () => "هیچ کاوش تکرارشده‌ای اجرا نشد؛ پایداری بین دورها مشاهده نشد.",
  },
  {
    pattern: /^Calibrated probability: unavailable/,
    render: () => "احتمال کالیبره‌شده: در دسترس نیست (دیتاست برچسب‌دار معتبری وجود ندارد).",
  },
  {
    pattern: /^Multiple sampling temperatures were used \((.+)\);/,
    render: (m) => `چند دمای نمونه‌گیری استفاده شده (${m[1]})؛ تفاوت پاسخ‌ها می‌تواند ناشی از تنظیمات باشد.`,
  },
  {
    pattern: /^Later probe rounds used paraphrased prompts;/,
    render: () => "دورهای بعدی از پرامپت‌های بازنویسی‌شده استفاده کردند؛ تغییر جمله‌بندی روی پاسخ اثر دارد.",
  },
  {
    pattern: /^Some answers ended at the output-token limit/,
    render: () => "بعضی پاسخ‌ها به سقف توکن خروجی رسیدند؛ پاسخ ناقص توانمندی را کم‌نمایی می‌کند.",
  },
  {
    pattern: /^Behavioral evidence cannot prove the exact model version/,
    render: () => "شواهد رفتاری نسخه‌ی دقیق، معماری یا تبار آموزشی مدل را اثبات نمی‌کند.",
  },
  {
    pattern: /^A returned model name or self-identification can be set by a wrapper/,
    render: () => "نام مدل یا خودشناسی را می‌توان با واسط یا پرامپت سیستم جعل کرد؛ اثبات هویت نیست.",
  },
  {
    pattern: /^Absence of anomalies in this run is not proof of authenticity\.$/,
    render: () => "نبود ناهنجاری در این اجرا اثبات اصالت نیست.",
  },
  {
    pattern: /^The claimed version cannot be confirmed or refuted from this run\.$/,
    render: () => "نسخه‌ی ادعایی با این اجرا نه تأیید می‌شود نه رد.",
  },
  {
    pattern: /^Possible substitution is a signal for retesting, not proof that a different model answered\.$/,
    render: () => "جایگزینی محتمل نشانه‌ی آزمون دوباره است، نه اثبات این‌که مدل دیگری پاسخ داده.",
  },
  {
    pattern: /^Behavioral DNA is a descriptive feature record/,
    render: () => "DNA رفتاری یک رکورد توصیفی از پاسخ‌های مشاهده‌شده است، نه هویت رمزنگاری‌شده.",
  },
  {
    pattern: /^No successful probes: behavioral features are unavailable\.$/,
    render: () => "هیچ کاوش موفقی نبود؛ ویژگی‌های رفتاری در دسترس نیست.",
  },
  {
    pattern: /^Server returned no model metadata, so metadata consistency cannot be assessed\.$/,
    render: () => "سرور فراداده‌ی مدل برنگرداند؛ سازگاری فراداده ارزیابی نمی‌شود.",
  },
  {
    pattern: /^No repeated probe groups: answer consistency cannot be assessed\.$/,
    render: () => "گروه تکرارشده‌ای نبود؛ پایداری پاسخ ارزیابی نمی‌شود.",
  },
  {
    pattern: /^No token-usage metadata was reported by the endpoint\.$/,
    render: () => "اندپوینت فراداده‌ی مصرف توکن را گزارش نکرد.",
  },
  {
    pattern: /^No JSON probes ran: structured-output behavior is unobserved\.$/,
    render: () => "کاوش JSON اجرا نشد؛ رفتار خروجی ساختاریافته مشاهده نشد.",
  },
  {
    pattern: /^Only (\d+) probe categories were observed; the profile is narrow\.$/,
    render: (m) => `فقط ${m[1]} دسته‌ی کاوش مشاهده شد؛ پروفایل محدود است.`,
  },
  {
    pattern: /^Routing and metadata engines both used returned-model variance; routing weight reduced/,
    render: () => "موتور مسیریابی و فراداده هر دو از اختلاف مدل برگشتی استفاده کردند؛ وزن مسیریابی کم شد تا شاهد دوباره شمرده نشود.",
  },
  {
    pattern: /^Consensus stance was downgraded to inconclusive/,
    render: () => "جمع‌بندی موتورها به «نامشخص» تقلیل یافت چون وضعیت خود اجرا نامشخص است.",
  },
  {
    pattern: /^Consensus stance was downgraded to inconclusive because evidence quality/,
    render: () => "جمع‌بندی موتورها به «نامشخص» تقلیل یافت چون کیفیت شواهد کمتر از ۴۰ است.",
  },
  {
    pattern: /^Statistical dispersion is a weak, warning-only signal/,
    render: () => "پراکنش آماری سیگنالی ضعیف و فقط هشدار است و هرگز به نفع هویت رأی نمی‌دهد.",
  },
  {
    pattern: /^Dedicated routing analysis over metadata variance/,
    render: () => "تحلیل مسیریابی اختصاصی روی اختلاف فراداده، تکرارها و جهش تأخیر.",
  },
  {
    pattern: /^Reference seed profiles only; no labeled calibration exists\.$/,
    render: () => "فقط پروفایل‌های مرجع اولیه؛ هیچ کالیبراسیون برچسب‌داری وجود ندارد.",
  },
  {
    pattern: /^Concrete inconsistency findings exist\.$/,
    render: () => "یافته‌های مشخصی از ناسازگاری وجود دارد.",
  },
  {
    pattern: /^No findings; this engine stays neutral\.$/,
    render: () => "یافته‌ای نیست؛ این موتور بی‌طرف می‌ماند.",
  },
  {
    pattern: /^Identity probes ran\.$/,
    render: () => "کاوش‌های هویت اجرا شدند.",
  },
  {
    pattern: /^No identity probes succeeded; weight reduced\.$/,
    render: () => "کاوش هویت موفقی نبود؛ وزن کاهش یافت.",
  },
  {
    pattern: /^Four or more checked probes\.$/,
    render: () => "چهار کاوش بررسی‌شده یا بیشتر.",
  },
  {
    pattern: /^Fewer than four checked probes; weight reduced\.$/,
    render: () => "کمتر از چهار کاوش بررسی‌شده؛ وزن کاهش یافت.",
  },
  {
    pattern: /^Most probes returned model metadata\.$/,
    render: () => "بیشتر کاوش‌ها فراداده‌ی مدل برگرداندند.",
  },
  {
    pattern: /^Sparse model metadata; weight reduced\.$/,
    render: () => "فراداده‌ی مدل کم بود؛ وزن کاهش یافت.",
  },
  {
    pattern: /^Repeated groups were executed\.$/,
    render: () => "گروه‌های تکرارشده اجرا شدند.",
  },
  {
    pattern: /^No repeats executed; weight reduced\.$/,
    render: () => "هیچ تکراری اجرا نشد؛ وزن کاهش یافت.",
  },
  {
    pattern:
      /^Metadata consistency score (\d+) over (\d+) probe\(s\) that returned a model field\. Returned fields are unverified server claims\.$/,
    render: (m) =>
      `سازگاری فراداده ${m[1]} روی ${m[2]} کاوشی که فیلد مدل را برگرداند. فیلدهای برگشتی ادعای تأییدنشده‌ی سرورند.`,
  },
  {
    pattern:
      /^Identical normalized answers in (\d+)\/(\d+) repeated group\(s\)\. Variation can come from sampling settings, not only from model changes\.$/,
    render: (m) =>
      `پاسخ یکسان در ${m[1]} از ${m[2]} گروه تکرارشده. تفاوت می‌تواند از تنظیمات نمونه‌گیری باشد؛ تغییر مدل تنها توضیح نیست.`,
  },
  {
    pattern: /^Exact model match: insufficient evidence \(no comparable returned model metadata\)\.$/,
    render: () => "تطابق دقیق مدل: شواهد ناکافی (فراداده‌ی مدل قابل مقایسه نبود).",
  },
  {
    pattern: /^Provider match: insufficient evidence \(provider could not be inferred or claimed\)\.$/,
    render: () => "تطابق ارائه‌دهنده: شواهد ناکافی (ارائه‌دهنده نه استنباط شد نه ادعا شده است).",
  },
  {
    pattern: /^Version match: insufficient evidence \(no parseable version on one side\)\.$/,
    render: () => "تطابق نسخه: شواهد ناکافی (نسخه‌ی قابل خواندن روی یکی از طرف‌ها نبود).",
  },
  {
    pattern: /^Infrastructure similarity: not measured \(no validated infrastructure signals\)\.$/,
    render: () => "شباهت زیرساخت: اندازه‌گیری نشد (سیگنال معتبری وجود ندارد).",
  },
  {
    pattern: /^Calibrated probability: unavailable because no labeled reference dataset has been validated yet\.$/,
    render: () => "احتمال کالیبره‌شده: در دسترس نیست چون هیچ دیتاست مرجع برچسب‌دار معتبری وجود ندارد.",
  },
  {
    pattern:
      /^Multiple sampling temperatures were used \((.+)\); answer variation may reflect sampling settings rather than model identity\.$/,
    render: (m) => `چند دمای نمونه‌گیری استفاده شده (${m[1]})؛ تفاوت پاسخ‌ها می‌تواند ناشی از تنظیمات باشد، نه هویت مدل.`,
  },
  {
    pattern:
      /^Later probe rounds used paraphrased prompts; wording changes can affect answers independently of the model\.$/,
    render: () => "دورهای بعدی از پرامپت‌های بازنویسی‌شده استفاده کردند؛ تغییر جمله‌بندی مستقل از مدل روی پاسخ اثر دارد.",
  },
  {
    pattern:
      /^Some answers ended at the output-token limit, so truncated answers may understate capability\.$/,
    render: () => "بعضی پاسخ‌ها به سقف توکن خروجی رسیدند؛ پاسخ ناقص می‌تواند توانمندی را کم‌نمایی کند.",
  },
  {
    pattern:
      /^Behavioral evidence cannot prove the exact model version, internal architecture, or training lineage\.$/,
    render: () => "شواهد رفتاری نسخه‌ی دقیق، معماری داخلی یا تبار آموزشی مدل را اثبات نمی‌کند.",
  },
  {
    pattern:
      /^A returned model name or self-identification can be set by a wrapper or system prompt and is not proof of identity\.$/,
    render: () => "نام مدل یا خودشناسی را می‌توان با واسط یا پرامپت سیستم جعل کرد؛ اثبات هویت نیست.",
  },
  {
    pattern:
      /^Behavioral DNA is a descriptive feature record from observed responses\. It is not a cryptographic identity, and similarity between two DNA profiles does not prove shared weights, fine-tuning, or derivation\.$/,
    render: () =>
      "DNA رفتاری یک رکورد توصیفی از پاسخ‌های مشاهده‌شده است. هویت رمزنگاری‌شده نیست و شباهت دو پروفایل DNA اثبات وزن مشترک، فاین‌تیون یا اشتقاق نیست.",
  },
  {
    pattern:
      /^The endpoint returned different model identifiers across probes: (.+)\. Server metadata is an unverified claim, but variance is a routing signal\.$/,
    render: (m) =>
      `اندپوینت شناسه‌های مدل متفاوتی برگرداند: ${m[1]}. فراداده‌ی سرور ادعای تأییدنشده است، ولی اختلاف آن سیگنال مسیریابی است.`,
  },
  {
    pattern:
      /^Self-identification differed across identity probes: (.+)\. Wrappers and system prompts can cause this, so it is not proof of substitution\.$/,
    render: (m) =>
      `خودشناسی بین کاوش‌های هویت متفاوت بود: ${m[1]}. واسط و پرامپت سیستم می‌تواند باعث آن شود، پس اثبات جایگزینی نیست.`,
  },
  {
    pattern:
      /^Repeated probes returned different normalized answers in most repeated groups \(identical ratio (.+) over (\d+) group\(s\)\)\. Sampling temperature, routing, or model changes can all contribute\.$/,
    render: (m) =>
      `پاسخ‌های تکرارشده در بیشتر گروه‌ها متفاوت بود (نسبت یکسانی ${m[1]} روی ${m[2]} گروه). دمای نمونه‌گیری، مسیریابی یا تغییر مدل هر سه می‌توانند اثر داشته باشند.`,
  },
  {
    pattern:
      /^Average latency rose from (\d+)ms in round 1 to (\d+)ms in later rounds\. Load and routing can both cause latency shifts\.$/,
    render: (m) => `میانگین تأخیر از ${m[1]}ms در دور اول به ${m[2]}ms در دورهای بعد رسید. بار سرور و مسیریابی هر دو می‌توانند باعث این جهش شوند.`,
  },
  {
    pattern: /^Finish reasons varied across probes: (.+)\. This is weak evidence on its own\.$/,
    render: (m) => `دلیل پایان بین کاوش‌ها متفاوت بود: ${m[1]}. این به‌تنهایی شاهد ضعیفی است.`,
  },
  {
    pattern:
      /^(\d+) repeated group\(s\) were skipped because their sampling settings differed; answer variation there cannot be attributed to routing\.$/,
    render: (m) => `${m[1]} گروه تکرارشده حذف شد چون تنظیمات نمونه‌گیری‌شان متفاوت بود؛ تفاوت پاسخ آن‌ها به مسیریابی نسبت داده نمی‌شود.`,
  },
  {
    pattern:
      /^Only (\d+) successful probe\(s\); routing cannot be assessed reliably\. Absence of a routing signal is not proof that routing is stable\.$/,
    render: (m) =>
      `فقط ${m[1]} کاوش موفق؛ مسیریابی قابل ارزیابی نیست. نبود سیگنال مسیریابی اثبات پایداری مسیر نیست.`,
  },
];

export function localizeEngineText(text: string, locale: Locale): string {
  if (locale === "en" || !text) return text;
  // Explanation items are prefixed with their classification/engine, e.g.
  // "metadata-mismatch: Self-identification suggests ...".
  const prefixed = /^([a-z][a-z0-9-]*):\s*([\s\S]+)$/.exec(text);
  if (prefixed?.[1] && ENUM_LABELS[prefixed[1]] && prefixed[2]) {
    return `${ENUM_LABELS[prefixed[1]]}: ${localizeEngineText(prefixed[2], locale)}`;
  }
  // Only whole-sentence matches are rewritten: half-translated sentences read
  // worse than the original English, so an unmatched sentence stays English.
  for (const phrase of PHRASES) {
    const match = phrase.pattern.exec(text);
    if (match && match[0].length === text.length) return phrase.render(match);
  }
  return text;
}

export function localizeEngineList(items: string[], locale: Locale): string[] {
  return items.map((item) => localizeEngineText(item, locale));
}
