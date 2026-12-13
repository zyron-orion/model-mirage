import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const FONT_DIR = "node_modules/shabnam-font/dist";
const OUT_DIR = "docs/report";
const font = (name) => readFileSync(`${FONT_DIR}/${name}`).toString("base64");

const regular = font("Shabnam.woff2");
const medium = font("Shabnam-Medium.woff2");
const bold = font("Shabnam-Bold.woff2");

const modules = [
  ["providers/executeProbe.ts", 34, "انتخاب آداپتور بر اساس پروتکل و تحویل یک قرارداد واحد کاوش", "هسته"],
  ["providers/openAiCompatible.ts", 236, "کلاینت chat completions؛ تشخیص مدل‌های reasoning، اصلاح پارامترها، پارس پاسخ", "هسته"],
  ["providers/anthropic.ts", 152, "آداپتور بومی Messages با هدر دسترسی مرورگر و retry بودجه‌ی توکن", "هسته"],
  ["providers/gemini.ts", 155, "آداپتور بومی generateContent با استخراج thought و modelVersion", "هسته"],
  ["providers/errors.ts", 66, "طبقه‌بندی خطای HTTP/شبکه و پاک‌سازی کلیدها از متن خطا", "هسته"],
  ["providers/router.ts", 43, "fallback ترتیبی فقط برای درخواست عادی (هرگز داخل اثرانگشت)", "هسته"],
  ["providers/httpClient.ts", 18, "جمع‌آوری هدرهای امن سرویس‌دهنده برای شواهد زیرساخت", "هسته"],
  ["fingerprint/probes.ts", 140, "مجموعه‌ی کاوش سریع/کامل با مارکرهای مرزدار و الگوهای دقیق", "اثرانگشت"],
  ["fingerprint/stressProbes.ts", 84, "آزمایشگاه تنش: زمینه‌ی بلند، ابهام، تناقض، محدودیت خروجی", "اثرانگشت"],
  ["fingerprint/adaptive.ts", 181, "شافل قطعی، بازنویسی پرامپت، برنامه‌ریز کاوش بعدی و بودجه", "اثرانگشت"],
  ["fingerprint/runner.ts", 61, "اجرای تک‌به‌تک کاوش‌ها با سقف درخواست و پیشرفت", "اثرانگشت"],
  ["fingerprint/observations.ts", 378, "استخراج شواهد، تطبیق مارکر و یافته‌های ضدجعل", "اثرانگشت"],
  ["fingerprint/family.ts", 150, "استنباط خانواده از نام مدل و تشخیص خودشناسی داخل متن", "اثرانگشت"],
  ["fingerprint/dna.ts", 274, "پروفایل DNA رفتاری نسخه‌دار و مقایسه‌ی توصیفی", "تحلیل"],
  ["fingerprint/scoring.ts", 369, "امتیازدهی خانواده، پیش‌بینی وضعیت و مونتاژ تحلیل‌ها", "تحلیل"],
  ["fingerprint/consensus.ts", 340, "اجماع هشت موتور با وزن، تضاد و رفع همبستگی", "تحلیل"],
  ["fingerprint/routing.ts", 142, "تحلیل مسیریابی پنهان و جایگزینی در تکرارها", "تحلیل"],
  ["fingerprint/explanation.ts", 136, "رکورد توضیح‌پذیر: موافق/مخالف/مفقود/غیرقابل‌اثبات", "تحلیل"],
  ["fingerprint/differential.ts", 108, "مقایسه‌ی A/B و جداسازی اثر تنظیمات از اثر مدل", "تحلیل"],
  ["fingerprint/lineage.ts", 95, "گراف نزدیکی رفتاری و خوشه‌بندی (بدون ادعای تبار)", "تحلیل"],
  ["fingerprint/openSet.ts", 64, "تشخیص مدل ناشناخته و نامزد در انتظار بازبینی انسانی", "تحلیل"],
  ["fingerprint/drift.ts", 95, "اسنپ‌شات اجرا و هشدار تغییر رفتار در طول زمان", "تحلیل"],
  ["evaluation/metrics.ts", 153, "معیارهای علمی خالص (Brier، ECE، ROC-AUC) و نگهبان نشت داده", "علمی"],
  ["reference/profiles.ts", 138, "رجیستری نسخه‌دار ۱۶ خانواده‌ی مرجع و استنباط ارائه‌دهنده از دامنه", "مرجع"],
  ["updates/github.ts", 225, "بررسی دستی نسخه از GitHub با مقایسه‌ی semver", "زیرساخت"],
  ["report.ts", 288, "رندر گزارش Markdown و CSV با خنثی‌سازی فرمول", "خروجی"],
  ["config.ts", 163, "پارس آرگومان، فایل پروایدر، اعتبارسنجی و کلید محیطی", "خروجی"],
  ["cli.ts", 70, "نقطه‌ی ورود CLI با کد خروج معنادار", "خروجی"],
  ["types.ts", 421, "قراردادهای مشترک پروایدر، کاوش، اجرا و ارزیابی", "هسته"],
  ["hostname.ts", 21, "تطبیق دامنه برای تشخیص پروتکل و ارائه‌دهنده", "هسته"],
  ["id.ts", 7, "تولید شناسه‌ی یکتا برای اجرا و ارزیابی", "هسته"],
  ["index.ts", 29, "صادرات عمومی کتابخانه", "خروجی"],
  ["reference/providerPresets.ts", 56, "پریست‌های ارائه‌دهنده‌های شناخته‌شده، بدون کلید", "مرجع"],
  ["version.ts", 9, "نسخه‌ی برنامه و اسلاگ ریپوی رسمی", "زیرساخت"],
];

const uiRows = [
  ["ui/App.tsx", 3003, "پوسته‌ی برنامه: پروایدرها، اجرا، نتیجه‌ها، مقایسه، صادرکردن"],
  ["ui/engineText.ts", 484, "لایه‌ی ترجمه‌ی نمایشی برای واژگان و جمله‌های موتور تحلیل"],
  ["ui/Dashboard.tsx", 475, "داشبورد: وضعیت، آمار، فعالیت اخیر، DNA"],
  ["ui/components/*", 1135, "آیکون‌ها، اجزای صفحه و ویژوال‌های SVG"],
  ["ui/pdfReport.ts + pdfText.ts", 225, "تولید PDF درون‌مرورگری از گزارش Markdown"],
  ["ui/main.tsx", 17, "ورودی React و بارگذاری فونت/CSS"],
  ["ui/vite-env.d.ts", 1, "تعریف تایپ‌های محیط Vite"],
  ["ui/*.css", 3640, "سه لایه‌ی استایل: سیستم طراحی، صفحات، کامپوننت‌ها"],
];

const engineRows = [
  ["رفتار مدل", "خودشناسی در جمله‌های خودارجاع", "۲", "شاهد ضعیف؛ واسط می‌تواند تغییرش دهد"],
  ["توانمندی", "نرخ عبور مارکرهای مورد انتظار", "۱–۲", "موفقیت در کار ≠ اثبات هویت"],
  ["آماری", "پراکنش طول پاسخ و تأخیر", "۱–۲", "فقط هشدار؛ هرگز به نفع ادعا رأی نمی‌دهد"],
  ["فراداده", "سازگاری فیلد مدل برگشتی", "۱–۳", "ادعای سرور، تأییدنشده"],
  ["پایداری پاسخ", "یکسانی پاسخ‌های تکرارشده (با تنظیمات برابر)", "۱–۲", "تنظیمات متفاوت قابل مقایسه نیست"],
  ["مسیریابی", "تحلیل اختصاصی مسیریابی/جایگزینی", "۲", "سیگنال آزمون دوباره، نه اثبات"],
  ["ناهنجاری", "یافته‌های ضدجعل", "۱–۳", "نبودِ یافته اثبات اصالت نیست"],
  ["مقایسه با مرجع", "رتبه‌بندی شباهت خانواده‌ها", "۲", "پروفایل‌های اولیه و کالیبره‌نشده"],
];

const capabilityRows = [
  ["کاوش اندپوینت OpenAI-compatible", "پیاده و آزموده", "نرمال‌سازی URL، اجرا، تایم‌اوت، طبقه‌بندی خطا، mock"],
  ["اندپوینت محلی (Ollama/LM Studio)", "پیاده‌شده", "از همان قرارداد؛ CORS وابسته به اندپوینت"],
  ["fallback ترتیبی بین پروایدرها", "پیاده و آزموده", "روی quota/rate-limit/billing/server/timeout/network"],
  ["مجموعه‌ی کاوش قطعی", "پیاده و آزموده", "۸ کاوش سریع، ۱۶ کامل، ۸ تنش، ۸ دسته"],
  ["استنباط خانواده از نام مدل", "پیاده و آزموده", "۱۶ خانواده + unknown، الگوهای مرزدار"],
  ["امتیازدهی رفتاری", "آزمایشی", "softmax شفاف روی شواهد؛ کالیبره‌نشده"],
  ["تشخیص مدل ناشناخته (open-set)", "آزمایشی", "نامزد بازبینی، بدون نام‌سازی"],
  ["آداپتور بومی Anthropic و Gemini", "پیاده و آزموده", "پارس پاسخ، retry بودجه، بدون اجرای واقعی"],
  ["رکوردهای ضدجعل", "پیاده و آزموده", "ناسازگاری فراداده و خودشناسی، جدا از شباهت"],
  ["اجماع چندموتوره / مسیریابی / توضیح‌پذیری", "پیاده و آزموده", "۸ موتور، رفع همبستگی، همترازی با وضعیت"],
  ["معیارهای علمی و نگهبان نشت", "پیاده و آزموده", "Brier/ECE/ROC-AUC؛ بدون دیتاست"],
  ["کالیبراسیون و احتمال واقعی", "پشتیبانی‌نشده", "calibratedProbability عمداً null است"],
  ["بسته‌بندی دسکتاپ (Tauri)", "پشتیبانی‌نشده", "فقط نمونه‌ی مرورگری"],
  ["ذخیره‌ی کلید در keychain سیستم", "پشتیبانی‌نشده", "کلید فقط در حافظه‌ی تب"],
];

const scoreRows = [
  ["هسته‌ی فنی و پوشش پروتکل", 88, "سه آداپتور، تشخیص مدل reasoning، retry هدفمند، رابطه‌ی URL و پارس دفاعی"],
  ["صداقت سنجه‌ها", 86, "null در نبود داده، حذف اعداد ساختگی، مرز شاهدی مرزدار، عدم ادعای کالیبراسیون"],
  ["کیفیت آزمون و بازتولید", 82, "۸۳ تست، mock قطعی، اجرای بدون شبکه، CI؛ بدون provider واقعی"],
  ["تجربه‌ی کاربری و رابط فارسی", 84, "RTL کامل، صفحات هدفمند، اعتبارسنجی، ماندگاری تنظیمات؛ PDF فارسی تصویری"],
  ["امنیت و حریم خصوصی", 80, "local-first، بدون تلمتری، redaction کامل؛ کلید در حافظه و اعتماد به base URL"],
  ["مستندسازی", 85, "چهار سند اصلی + جدول وضعیت قابلیت‌ها + گزارش‌های میدانی"],
  ["آمادگی انتشار/تولید", 58, "بدون بسته‌بندی، بدون دیتاست برچسب‌دار، بدون اعتبارسنجی چندخانواده‌ی واقعی"],
];
const weights = [20, 20, 15, 15, 10, 10, 10];
const overall = Math.round(scoreRows.reduce((sum, row, i) => sum + (row[1] * weights[i]) / 100, 0));

const fa = (value) => String(value).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

const bubble = (kind, label) => `<span class="tag ${kind}">${label}</span>`;

const moduleTable = () =>
  modules
    .map(
      ([file, loc, role, group]) =>
        `<tr><td class="mono">${file}</td><td class="num">${fa(loc)}</td><td>${role}</td><td>${group}</td></tr>`,
    )
    .join("");

const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>ModelMirage: معماری و ارزیابی موفقیت</title>
<style>
@font-face { font-family: Shabnam; src: url(data:font/woff2;base64,${regular}) format("woff2"); font-weight: 400; }
@font-face { font-family: Shabnam; src: url(data:font/woff2;base64,${medium}) format("woff2"); font-weight: 500; }
@font-face { font-family: Shabnam; src: url(data:font/woff2;base64,${bold}) format("woff2"); font-weight: 700; }

:root {
  --ink: #101828;
  --muted: #5b6478;
  --brand: #6d28d9;
  --brand-soft: #f3efff;
  --cyan: #0891b2;
  --ok: #0f766e;
  --warn: #b45309;
  --bad: #b91c1c;
  --line: #e3e7f0;
  --soft: #f7f8fc;
  --navy: #0b0e1a;
}
* { box-sizing: border-box; }
@page { size: A4; margin: 16mm 15mm 18mm 15mm; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  font-family: Shabnam, Tahoma, sans-serif;
  color: var(--ink);
  margin: 0;
  font-size: 10.2pt;
  line-height: 1.95;
  background: #fff;
}
h1, h2, h3, h4 { margin: 0; font-weight: 700; line-height: 1.6; }
p { margin: 0 0 7pt; text-align: justify; }
ul, ol { margin: 0 0 8pt; padding-inline-start: 16pt; }
li { margin-bottom: 3pt; }
.mono { font-family: "Cascadia Mono", Consolas, monospace; direction: ltr; unicode-bidi: embed; letter-spacing: 0; }
.muted { color: var(--muted); }
.small { font-size: 8.6pt; }
.center { text-align: center; }
.nowrap { white-space: nowrap; }
section { break-inside: auto; }
.page-break { break-before: page; }
.avoid, .callout, .note, figure, .score-total, .kpis, .flow { break-inside: avoid; }
h2.sec, h3 { break-after: avoid; }

/* ---------- cover ---------- */
.cover {
  position: relative;
  height: 240mm;
  margin: 0;
  border-radius: 16px;
  padding: 22mm 16mm 14mm;
  color: #f5f3ff;
  background:
    radial-gradient(120% 80% at 82% 8%, rgba(139, 92, 246, .55) 0%, rgba(11, 14, 26, 0) 55%),
    radial-gradient(90% 70% at 12% 92%, rgba(34, 211, 238, .30) 0%, rgba(11, 14, 26, 0) 60%),
    linear-gradient(160deg, #0b0e1a 0%, #141a33 55%, #0b0e1a 100%);
  overflow: hidden;
}
.cover .grid {
  position: absolute; inset: 0;
  background-image: linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px);
  background-size: 26px 26px;
  mask-image: radial-gradient(70% 60% at 50% 40%, #000 30%, transparent 100%);
}
.cover-inner { position: relative; }
.brand { display: flex; align-items: center; gap: 12px; }
.brand-mark {
  width: 54px; height: 48px; border-radius: 12px;
  background: linear-gradient(140deg, #a855f7, #6366f1 60%, #22d3ee);
  display: grid; place-items: center; font-size: 26px; font-weight: 700; color: #0b0e1a;
}
.brand-text strong { display: block; font-size: 15pt; letter-spacing: .2px; }
.brand-text span { font-size: 8.6pt; color: rgba(245,243,255,.65); }
.cover-kicker { margin-top: 42mm; font-size: 9pt; color: #c4b5fd; letter-spacing: 1px; }
.cover h1 { font-size: 27pt; margin-top: 6px; line-height: 1.45; }
.cover h1 em { font-style: normal; color: #a5f3fc; }
.cover-lead { margin-top: 10px; max-width: 132mm; font-size: 11pt; color: rgba(245,243,255,.86); line-height: 2.05; }
.meta-grid {
  margin-top: 16mm; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6mm;
}
.meta-grid div {
  background: rgba(255,255,255,.055);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 10px; padding: 8px 10px;
}
.meta-grid dt { font-size: 8pt; color: rgba(245,243,255,.62); margin-bottom: 2px; }
.meta-grid dd { margin: 0; font-size: 11pt; font-weight: 700; }
.cover-foot {
  position: absolute; inset-inline: 20mm; bottom: 14mm;
  display: flex; justify-content: space-between; align-items: center;
  font-size: 8.4pt; color: rgba(245,243,255,.55);
  border-top: 1px solid rgba(255,255,255,.12); padding-top: 6px;
}

/* ---------- headings ---------- */
h2.sec {
  display: flex; align-items: center; gap: 8px;
  font-size: 15pt; margin: 0 0 8pt; color: #1b1338;
}
h2.sec .n {
  display: inline-grid; place-items: center;
  width: 24px; height: 24px; border-radius: 7px;
  background: linear-gradient(140deg, #7c3aed, #22d3ee);
  color: #fff; font-size: 11pt; font-weight: 700;
}
h3 { font-size: 11.4pt; margin: 12pt 0 5pt; color: #241a4d; }
h3 .dash { color: var(--brand); }
.rule { height: 3px; background: linear-gradient(90deg, #7c3aed, #22d3ee 45%, transparent 100%); border-radius: 2px; margin: 0 0 10pt; }

/* ---------- boxes ---------- */
.note, .callout {
  border-radius: 10px; padding: 9px 12px; margin: 9pt 0;
  border: 1px solid var(--line); background: var(--soft);
}
.note strong, .callout strong { color: #2b1d59; }
.callout.ok { background: #effaf6; border-color: #cdece2; }
.callout.warn { background: #fff8ec; border-color: #f5e2c0; }
.callout.info { background: #eef6ff; border-color: #cfe4fb; }
.callout .title { display: block; font-weight: 700; margin-bottom: 3px; }
blockquote {
  margin: 10pt 0; padding: 10px 14px; border-inline-start: 4px solid var(--brand);
  background: var(--brand-soft); border-radius: 0 10px 10px 0; font-size: 10.4pt; color: #2f2358;
}

/* ---------- tables ---------- */
@counter-style farsi { system: numeric; symbols: "۰" "۱" "۲" "۳" "۴" "۵" "۶" "۷" "۸" "۹"; }
ol { list-style: farsi; }
table { width: 100%; border-collapse: collapse; font-size: 8.9pt; margin: 6pt 0 10pt; break-inside: avoid; }
table.split { break-inside: auto; }
thead th {
  background: #f1eefb; color: #3b2c6e; text-align: right; font-weight: 700;
  padding: 6px 7px; border-bottom: 1.5px solid #d8d2ef;
}
tbody td { padding: 5px 7px; border-bottom: 1px solid var(--line); vertical-align: top; }
tbody tr:nth-child(even) { background: #fafafe; }
td.num { text-align: center; font-weight: 700; color: #4b3a8f; width: 52px; }
.tag {
  display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 7.8pt;
  font-weight: 700; border: 1px solid;
}
.tag.ok { background: #e9f9f3; color: #0f766e; border-color: #bfe9dc; }
.tag.exp { background: #fdf6e7; color: #92400e; border-color: #f3ddb0; }
.tag.no { background: #fdecec; color: #991b1b; border-color: #f5c7c7; }
.tag.part { background: #eef2ff; color: #3730a3; border-color: #cdd6fb; }

/* ---------- figures ---------- */
figure { margin: 8pt 0 10pt; break-inside: avoid; }
figure svg { width: 100%; height: auto; display: block; }
figcaption { font-size: 8.4pt; color: var(--muted); text-align: center; margin-top: 3pt; }

/* ---------- kpi ---------- */
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8pt 0 10pt; }
.kpi {
  border: 1px solid var(--line); border-radius: 10px; padding: 7px 9px; background: #fff;
}
.kpi b { display: block; font-size: 15pt; color: #3b2c6e; line-height: 1.3; }
.kpi span { font-size: 8pt; color: var(--muted); }

/* ---------- score ---------- */
.score-total {
  display: flex; align-items: center; gap: 14px;
  border: 1px solid #ddd6fe; background: linear-gradient(120deg, #f6f2ff, #eefcff);
  border-radius: 14px; padding: 12px 14px; margin: 8pt 0 12pt;
}
.score-total .big { font-size: 34pt; font-weight: 700; color: #5b21b6; line-height: 1; }
.score-total .big small { font-size: 11pt; color: var(--muted); font-weight: 500; }
.bar { height: 7px; border-radius: 999px; background: #e9e6f6; overflow: hidden; }\n.bar.track { width: 96px; }
.bar > i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #7c3aed, #22d3ee); }
.score-table td.mid { width: 150px; }
.score-table td.sc { width: 70px; text-align: center; font-weight: 700; }

.toc { columns: 2; column-gap: 12mm; font-size: 9.6pt; }
.toc a { color: inherit; text-decoration: none; display: block; padding: 3px 0; border-bottom: 1px dotted #d8dbe6; }
.toc a span { color: var(--brand); font-weight: 700; margin-inline-end: 6px; }
.footer-note { font-size: 8pt; color: var(--muted); border-top: 1px solid var(--line); padding-top: 5px; margin-top: 12pt; }
.flow { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin: 6pt 0 4pt; }
.step { border: 1px solid var(--line); border-radius: 10px; padding: 7px 8px; background: #fff; }
.step .n { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 6px;
  background: linear-gradient(140deg, #7c3aed, #22d3ee); color: #fff; font-size: 8pt; font-weight: 700; }
.step b { display: block; font-size: 9.4pt; margin-top: 3px; }
.step small { display: block; font-size: 7.8pt; color: var(--muted); line-height: 1.6; min-height: 22px; }
.step code { display: inline-block; margin-top: 3px; font-family: Consolas, monospace; font-size: 6.6pt; color: #6d28d9; direction: ltr; }
.flow-note { background: #0b0e1a; color: #c7d2fe; border-radius: 8px; padding: 5px 8px; font-size: 8pt; text-align: center; }
.statline { background: #f7f8fc; border: 1px solid var(--line); border-radius: 9px; padding: 6px 10px; font-size: 9.4pt; text-align: center; color: #334155; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pill-list { list-style: none; padding: 0; margin: 0; }
.pill-list li { position: relative; padding-inline-start: 15px; }
.pill-list li::before { content: ""; position: absolute; inset-inline-start: 2px; top: 9px; width: 6px; height: 6px; border-radius: 2px; background: linear-gradient(135deg,#7c3aed,#22d3ee); }
</style>
</head>
<body>

<!-- ============ COVER ============ -->
<section class="cover">
  <div class="grid"></div>
  <div class="cover-inner">
    <div class="brand">
      <div class="brand-mark">M</div>
      <div class="brand-text"><strong>ModelMirage</strong><span>اثرانگشت‌گیری محلی برای اندپوینت‌های مدل زبانی</span></div>
    </div>
    <p class="cover-kicker">سند معماری و ارزیابی</p>
    <h1>معماری پروژه و <em>ارزیابی موفقیت</em></h1>
    <p class="cover-lead">
      ModelMirage با فرستادن مجموعه‌ای کوچک از کاوش‌های مصنوعی به یک اندپوینت، رفتار و فراداده‌ی پاسخ‌ها را
      ثبت می‌کند و برآورد می‌کند که آن اندپوینت به خانواده‌ی مدلی که ادعا می‌کند شبیه است یا نه. این سند
      اجزای آن را از آداپتور پروتکل تا گزارش نهایی توضیح می‌دهد و در پایان با شواهد قابل‌سنجش می‌گوید
      پروژه تا کجا رسیده و برای قدم بعدی چه چیزی کم دارد.
    </p>
    <dl class="meta-grid">
      <div><dt>نسخه‌ی پروژه</dt><dd>0.1.0</dd></div>
      <div><dt>تاریخ گزارش</dt><dd>۲۲ آذر ۱۴۰۵</dd></div>
      <div><dt>پشته‌ی فنی</dt><dd>TypeScript / React</dd></div>
      <div><dt>امتیاز کلی</dt><dd>${fa(overall)} از ۱۰۰</dd></div>
    </dl>
  </div>
  <div class="cover-foot">
    <span>ModelMirage، سند تحلیل داخلی</span>
    <span>بدون سرور · بدون تلمتری · BYOK</span>
  </div>
</section>

<!-- ============ TOC + EXEC SUMMARY ============ -->
<section class="page-break">
  <h2 class="sec"><span class="n">۰</span>فهرست و خلاصه‌ی اجرایی</h2>
  <div class="rule"></div>

  <div class="toc">
    <a href="#s1"><span>۱</span>مسئله و ایده‌ی محوری</a>
    <a href="#s2"><span>۲</span>نمای کلی معماری و لایه‌ها</a>
    <a href="#s3"><span>۳</span>جریان یک اجرای کامل</a>
    <a href="#s4"><span>۴</span>نقشه‌ی ماژول‌ها</a>
    <a href="#s5"><span>۵</span>قراردادهای داده</a>
    <a href="#s6"><span>۶</span>موتورهای تحلیل (فاز ۴)</a>
    <a href="#s7"><span>۷</span>رابط کاربری و تجربه‌ی فارسی</a>
    <a href="#s8"><span>۸</span>کیفیت، آزمون و اعتبارسنجی میدانی</a>
    <a href="#s9"><span>۹</span>ارزیابی موفقیت پروژه</a>
    <a href="#s10"><span>۱۰</span>محدودیت‌ها و مسیر پیش‌رو</a>
  </div>

  <h3 style="margin-top:14pt">خلاصه‌ی اجرایی</h3>
  <p>
    ModelMirage ابزاری محلی (CLI + رابط وب) است که با فرستادن مجموعه‌ای کوچک از کاوش‌های مصنوعی به یک
    اندپوینت، رفتار و فراداده‌ی پاسخ‌ها را ثبت می‌کند و برآورد می‌کند که آن اندپوینت واقعاً به خانواده‌ی
    مدلی که ادعا می‌کند شبیه است یا نه. معماری آن از چهار لایه‌ی روشن ساخته شده است: <b>آداپتورهای پروتکل</b>،
    <b>موتور اجرای کاوش</b>، <b>لایه‌ی استخراج شواهد</b> و <b>لایه‌ی تحلیل و روایت</b>؛ هر لایه فقط با قرارداد
    تایپ‌شده‌ی لایه‌ی قبلی حرف می‌زند و خروجی‌اش قابل بازتولید است.
    ارزیابی کلی این گزارش <b>${fa(overall)} از ۱۰۰</b> است: نمونه‌ی مهندسی قابل استفاده که هدفش را انجام
    می‌دهد، اما برای ادعای علمی کالیبره یا انتشار تجاری هنوز به دیتاست برچسب‌دار، بسته‌بندی دسکتاپ و
    آزمون روی اندپوینت‌های واقعی نیاز دارد.
  </p>

  <div class="kpis">
    <div class="kpi"><b>۴٬۹۰۱</b><span>خط کد هسته (۳۴ ماژول)</span></div>
    <div class="kpi"><b>۵٬۳۴۰</b><span>خط کد رابط (۱۱ فایل)</span></div>
    <div class="kpi"><b>۸۳ / ۸۳</b><span>تست موفق</span></div>
    <div class="kpi"><b>۸ موتور</b><span>تحلیل مستقل روی هر اجرا</span></div>
  </div>

  <div class="callout info">
    <span class="title">هیچ‌جا ادعای اثبات نمی‌شود</span>
    ابزار هیچ‌جا ادعای اثبات نمی‌کند: خروجی نهایی «شباهت آزمایشی و کالیبره‌نشده» است،
    احتمال کالیبره‌شده عمداً <span class="mono">null</span> می‌ماند، و نبودِ داده همیشه به‌صورت
    <span class="mono">null</span> یا «نامشخص» گزارش می‌شود، نه صفر یا درصد ساختگی.
  </div>
</section>

<!-- ============ 1. PROBLEM ============ -->
<section id="s1">
  <h2 class="sec"><span class="n">۱</span>مسئله و ایده‌ی محوری</h2>
  <div class="rule"></div>
  <p>
    بازار واسطه‌های API مدل‌های زبانی پر از ادعاست: یک سرویس می‌گوید «همان مدل رده‌بالا» را می‌فروشد،
    ولی ممکن است در واقع به مدل ارزان‌تر، نسخه‌ی تقطیرشده، کوانتیزه‌شده یا خانواده‌ی دیگری مسیر بدهد.
    فیلد <span class="mono">model</span> در پاسخ، ادعای سرور است و به‌تنهایی قابل اعتماد نیست.
  </p>
  <p>
    ModelMirage این شکاف را با یک رویکرد محلی و مالکیت‌محور پر می‌کند: کاربر کلید خودش را می‌دهد (BYOK)،
    ابزار فقط با همان اندپوینتی که کاربر انتخاب کرده حرف می‌زند، و همه‌ی محاسبات، ذخیره‌سازی و گزارش‌ها
    روی ماشین خود کاربر می‌ماند. هیچ سرور، حساب یا تلمتری وجود ندارد.
  </p>

  <div class="callout ok">
    <span class="title">قواعدی که محصول روی آن بنا شده</span>
    <ul class="pill-list" style="margin:6px 0 0">
      <li>«شبیه‌بودن رفتاری» شاهد است، نه اثبات؛ ابزار دقیقاً همین را می‌گوید.</li>
      <li>هر عدد بدون داده، به‌جای صفر یا درصد ساختگی، «شواهد ناکافی» گزارش می‌شود.</li>
      <li>هیچ نسخه‌ای از مدل یا نام خانوادگی جدید اختراع نمی‌شود؛ مدل ناشناخته، ناشناخته می‌ماند.</li>
    </ul>
  </div>

  <h3>آنچه این ابزار را از یک تست ساده جدا می‌کند</h3>
  <p>
    <b>جداسازی حالت اثرانگشت از حالت fallback.</b> وقتی هدف، ممیزی یک اندپوینت است، هیچ پاسخی نباید از
    پروایدر دیگری بیاید؛ اگر fallback وسط کار بگذارد، شواهد آلوده می‌شود. در کد، این جداسازی صریح است:
    اجرای اثرانگشت هرگز از مسیریاب fallback استفاده نمی‌کند.
  </p>
  <p>
    <b>بازتولیدپذیری.</b> مجموعه‌ی کاوش قطعی است، شافل با seed ثابت انجام می‌شود، و دمای دورهای بعدی
    به‌طور پیش‌فرض ثابت می‌ماند تا ابزار، خودش نوسانی نسازد که بعد آن را «ناهنجاری» گزارش کند.
  </p>
  <p>
    <b>قرارداد واحد برای پروتکل‌های متفاوت.</b> OpenAI-compatible، Anthropic و Gemini همه پشت یک تابعِ
    <span class="mono">executeProbe</span> قرار می‌گیرند؛ لایه‌های بالاتر فقط همان قرارداد را می‌بینند و
    نمی‌دانند پاسخ از کدام پروتکل آمده است.
  </p>
</section>

<!-- ============ 2. ARCHITECTURE ============ -->
<section id="s2">
  <h2 class="sec"><span class="n">۲</span>نمای کلی معماری و لایه‌ها</h2>
  <div class="rule"></div>

  <figure>
    <svg viewBox="0 0 760 430" role="img" aria-label="نمودار لایه‌های معماری">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#4f46e5"/>
        </linearGradient>
        <linearGradient id="g2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#0891b2"/><stop offset="1" stop-color="#22d3ee"/>
        </linearGradient>
        <linearGradient id="g3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#0f766e"/><stop offset="1" stop-color="#34d399"/>
        </linearGradient>
        <linearGradient id="g4" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#b45309"/><stop offset="1" stop-color="#f59e0b"/>
        </linearGradient>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8"/>
        </marker>
      </defs>
      <style>
        .lbl, .sub, .side, .cap { font-family: Shabnam, Tahoma; direction: rtl; }
        .lbl { font-size: 12px; fill: #ffffff; font-weight: 700; }
        .sub { font-size: 9.5px; fill: rgba(255,255,255,.85); }
        .side { font-size: 9.5px; fill: #475569; }
        .cap { font-size: 10px; fill: #334155; font-weight: 700; }
      </style>

      <rect x="8" y="8" width="744" height="414" rx="16" fill="#fbfbfe" stroke="#e3e7f0"/>
      <text x="740" y="30" text-anchor="start" class="side">مرورگر کاربر · ماشین کاربر · بدون سرور</text>

      <!-- layer 1 -->
      <rect x="30" y="46" width="700" height="58" rx="12" fill="url(#g1)"/>
      <text x="712" y="70" text-anchor="start" class="lbl">۱. رابط کاربری: React + Vite</text>
      <text x="712" y="90" text-anchor="start" class="sub">داشبورد · پروایدرها · اجرا · نتیجه‌ها · مقایسه · صادرکردن · به‌روزرسانی</text>

      <!-- arrow -->
      <line x1="380" y1="104" x2="380" y2="126" stroke="#94a3b8" stroke-width="1.6" marker-end="url(#arrow)"/>

      <!-- layer 2 -->
      <rect x="30" y="128" width="700" height="58" rx="12" fill="url(#g2)"/>
      <text x="712" y="152" text-anchor="start" class="lbl">۲. آداپتورهای پروتکل: یک قرارداد واحد</text>
      <text x="712" y="172" text-anchor="start" class="sub">OpenAI-compatible · Anthropic Messages · Gemini generateContent · طبقه‌بندی خطا · پاک‌سازی کلید</text>

      <line x1="380" y1="186" x2="380" y2="208" stroke="#94a3b8" stroke-width="1.6" marker-end="url(#arrow)"/>

      <!-- layer 3 -->
      <rect x="30" y="210" width="700" height="58" rx="12" fill="url(#g3)"/>
      <text x="712" y="234" text-anchor="start" class="lbl">۳. اجرای کاوش: قطعی و بازتولیدپذیر</text>
      <text x="712" y="254" text-anchor="start" class="sub">مجموعه‌ی سریع/کامل · آزمایشگاه تنش · شافل با seed · بودجه‌ی درخواست · سقف توکن</text>

      <line x1="380" y1="268" x2="380" y2="290" stroke="#94a3b8" stroke-width="1.6" marker-end="url(#arrow)"/>

      <!-- layer 4 -->
      <rect x="30" y="292" width="700" height="58" rx="12" fill="url(#g4)"/>
      <text x="712" y="316" text-anchor="start" class="lbl">۴. تحلیل، امتیازدهی و روایت</text>
      <text x="712" y="336" text-anchor="start" class="sub">شواهد · DNA رفتاری · ۸ موتور اجماع · مسیریابی · توضیح‌پذیری · open-set · drift</text>

      <!-- side rail -->
      <rect x="30" y="362" width="700" height="42" rx="10" fill="#0b0e1a"/>
      <text x="712" y="388" text-anchor="start" class="lbl" style="font-size:11px">خروجی‌ها: گزارش Markdown / JSON / CSV / PDF · اسنپ‌شات drift · تاریخچه‌ی محلی</text>
    </svg>
    <figcaption>شکل ۱: چهار لایه‌ی ModelMirage. جهت جریان داده از رابط به تحلیل است و هیچ لایه‌ای به سرور بیرونی وابسته نیست.</figcaption>
  </figure>

  <p>
    مرز بیرونی سیستم فقط یک چیز است: <b>اندپوینتی که کاربر انتخاب می‌کند</b>. برای یک اندپوینت ابری، همان
    درخواست کاوش طبعاً از شبکه می‌گذرد؛ اما ذخیره‌سازی، امتیازدهی، مقایسه و ساخت گزارش کاملاً محلی است.
    برای اندپوینت محلی مثل Ollama یا LM Studio، کل چرخه روی یک ماشین می‌ماند.
  </p>

  <table>
    <thead><tr><th>لایه</th><th>مسئولیت</th><th>قرارداد خروجی</th><th>اگر عوض شود، چه چیزی دست‌نخورده می‌ماند</th></tr></thead>
    <tbody>
      <tr><td>آداپتور پروتکل</td><td>ساخت درخواست، پارس پاسخ، خطا، تایم‌اوت</td><td class="mono">ProbeExecution</td><td>کل تحلیل، فقط شواهد تولیدشده عوض می‌شود</td></tr>
      <tr><td>اجرای کاوش</td><td>ترتیب، تکرار، بودجه، پیشرفت</td><td class="mono">ProbeExecution[]</td><td>آداپتور و رابط کاربری</td></tr>
      <tr><td>استخراج شواهد</td><td>مارکر، خودشناسی، فراداده، ضدجعل</td><td class="mono">EvidenceObservation[]</td><td>موتورهای تصمیم</td></tr>
      <tr><td>تحلیل و امتیازدهی</td><td>خانواده‌ی محتمل، وضعیت، اجماع</td><td class="mono">ProviderAssessment</td><td>رابط، گزارش، CLI</td></tr>
    </tbody>
  </table>
</section>

<!-- ============ 3. FLOW ============ -->
<section id="s3">
  <h2 class="sec"><span class="n">۳</span>جریان یک اجرای کامل</h2>
  <div class="rule"></div>

  <figure>
    <div class="flow">
      <div class="step"><span class="n">۱</span><b>تنظیم هدف</b><small>آدرس پایه، کلید و مدلِ ارسالی</small><code>ProviderConfig</code></div>
      <div class="step"><span class="n">۲</span><b>اجرای کاوش</b><small>۸ یا ۱۶ کاوش در ۸ دسته</small><code>Probe[] → ProbeExecution[]</code></div>
      <div class="step"><span class="n">۳</span><b>ثبت شواهد</b><small>مارکر، خودشناسی، فراداده</small><code>EvidenceObservation[]</code></div>
      <div class="step"><span class="n">۴</span><b>امتیازدهی</b><small>خانواده‌ی محتمل و وضعیت</small><code>ScoreBreakdown</code></div>
      <div class="step"><span class="n">۵</span><b>تحلیل‌ها</b><small>هشت موتور + روایت</small><code>ProviderAssessment</code></div>
    </div>
    <div class="flow-note">هر گام با همان ورودی همان خروجی را می‌دهد؛ seed ثابت است و تست‌ها روی mock قطعی اجرا می‌شوند</div>
    <figcaption>شکل ۲: خط لوله‌ی اجرا؛ هر گام فقط قرارداد تایپ‌شده‌ی گام قبل را می‌بیند.</figcaption>
  </figure>

  <h3>جریان اجرا در کد</h3>
  <ol>
    <li><b>اعتبارسنجی و تنظیم.</b> آدرس باید <span class="mono">http/https</span> باشد و «مدلِ ارسالی» الزامی است؛
      ادعای مدل اختیاری است و اگر نباشد از همان شناسه مشتق می‌شود.</li>
    <li><b>ساخت مجموعه.</b> کاوش‌های سریع (۸) یا کامل (۱۶) با دسته‌های هویت، ریاضی، استدلال، JSON، کدنویسی،
      دستور، چندزبانه و دانش؛ در دورهای بعد پرامپت بازنویسی می‌شود و ترتیب با seed ثابت جابه‌جا می‌شود.</li>
    <li><b>اجرا.</b> هر کاوش جدا و ترتیبی اجرا می‌شود؛ سقف درخواست و سقف توکن دقیقاً رعایت می‌شود و پیشرفت زنده گزارش می‌شود.</li>
    <li><b>استخراج شواهد.</b> تطبیق مارکرها مرزدار است (عدد با عدد، واژه با واژه)، ارقام فارسی/عربی نرمال می‌شوند،
      خودشناسی فقط داخل جمله‌ی خودارجاع پذیرفته می‌شود و فراداده‌ی برگشتی به‌عنوان «ادعای سرور» ثبت می‌شود.</li>
    <li><b>امتیازدهی.</b> prior نام مدل، شواهد هویت، JSON معتبر و پاسخ‌های کامل با softmax شفاف جمع می‌شوند؛
      آستانه‌های وضعیت با کیفیت شواهد ترکیب می‌شوند و در حالت blind تصمیم از شواهد گرفته می‌شود، نه از softmax.</li>
    <li><b>تحلیل‌های فاز ۴.</b> DNA، اجماع هشت‌موتوره، مسیریابی، رکورد توضیح‌پذیر و open-set روی همان اجراها سوار می‌شوند
      و در قرارداد خروجی به‌صورت فیلدهای اختیاری اضافه می‌شوند.</li>
    <li><b>خروجی.</b> گزارش Markdown/JSON/CSV (CLI) یا Markdown/CSV/PDF و مقایسه‌ی چندپروایدری (رابط)؛
      به‌علاوه اسنپ‌شات سبک برای مقایسه‌ی اجراهای بعدی.</li>
  </ol>
</section>

<!-- ============ 4. MODULES ============ -->
<section id="s4">
  <h2 class="sec"><span class="n">۴</span>نقشه‌ی ماژول‌ها</h2>
  <div class="rule"></div>
  <p class="small muted">
    مجموع هسته: <b>۴٬۹۰۱ خط</b> در <b>۳۴ فایل</b>. ساختار پوشه‌ها بر اساس «نقش در خط لوله» است، نه نوع فنی.
  </p>
  <table class="split">
    <thead><tr><th>ماژول</th><th>خط</th><th>نقش</th><th>گروه</th></tr></thead>
    <tbody>${moduleTable()}</tbody>
  </table>

  <h3>رابط کاربری</h3>
  <table>
    <thead><tr><th>فایل</th><th>خط</th><th>نقش</th></tr></thead>
    <tbody>${uiRows.map(([f, l, r]) => `<tr><td class="mono">${f}</td><td class="num">${fa(l)}</td><td>${r}</td></tr>`).join("")}</tbody>
  </table>

  <div class="note">
    <strong>راهبرد پوشه‌بندی:</strong> هر ماژول یک وظیفه دارد و تست خودش را دارد؛ ماژول‌های تحلیل
    (<span class="mono">dna</span>، <span class="mono">consensus</span>، <span class="mono">routing</span>،
    <span class="mono">explanation</span>، <span class="mono">openSet</span>) کاملاً خالص‌اند: ورودی‌شان اجراهاست،
    خروجی‌شان داده؛ هیچ‌کدام شبکه یا فایل لمسی نمی‌کنند. همین باعث می‌شود بدون هیچ اندپوینت واقعی هم
    با mock قابل تست باشند.
  </div>
</section>

<!-- ============ 5. DATA CONTRACTS ============ -->
<section id="s5">
  <h2 class="sec"><span class="n">۵</span>قراردادهای داده</h2>
  <div class="rule"></div>
  <p>
    کل سیستم یک نوع خروجی دارد: <span class="mono">ProviderAssessment</span>. این قرارداد هم رابط را
    تغذیه می‌کند، هم گزارش‌ها را، هم ذخیره‌سازی در حافظه را. فیلدهای فاز ۴ اختیاری‌اند تا ارزیابی‌های قدیمی
    ذخیره‌شده هم قابل خواندن بمانند.
  </p>

  <table>
    <thead><tr><th>قرارداد</th><th>نقش</th><th>نکته‌ی طراحی</th></tr></thead>
    <tbody>
      <tr><td class="mono">ProviderConfig</td><td>آدرس، کلید، مدل ارسالی، ادعای مدل/ارائه‌دهنده، پروتکل، هدرها، دما</td><td>کلید هرگز به گزارش یا localStorage نمی‌رود</td></tr>
      <tr><td class="mono">Probe / ProbeExecution</td><td>تعریف کاوش و نتیجه‌ی خام آن (محتوا، استدلال، فراداده، تأخیر، مصرف، خطا)</td><td>مارکرها مرزدار + الگو/دقیق/ممنوع</td></tr>
      <tr><td class="mono">EvidenceObservation</td><td>شاهد اتمیک با دسته، عنوان، جزئیات و قابلیت اعتماد</td><td>قابلیت اعتماد کم، هرگز به‌عنوان پشتوانه بالا نمی‌آید</td></tr>
      <tr><td class="mono">ScoreBreakdown</td><td>تطابق خانواده/مدل/ارائه‌دهنده/نسخه، شباهت رفتاری و توانمندی، سازگاری فراداده، کیفیت شواهد</td><td>نبود داده ⇒ <span class="mono">null</span></td></tr>
      <tr><td class="mono">ProviderAssessment</td><td>وضعیت، حکم، خانواده‌های رتبه‌بندی‌شده، شواهد، ضدجعل + پنج تحلیل فاز ۴</td><td>وضعیت و حکم از هم جدا نگه داشته می‌شوند</td></tr>
    </tbody>
  </table>

  <h3>وضعیت‌ها: از شاهد تا حکم</h3>
  <table>
    <thead><tr><th>وضعیت</th><th>معنا</th><th>حکم متناظر</th></tr></thead>
    <tbody>
      <tr><td><span class="tag ok">strong-match</span></td><td>شواهد کافی و همسو با ادعا</td><td>consistent</td></tr>
      <tr><td><span class="tag ok">likely-match</span></td><td>شواهد نسبتاً همسو</td><td>consistent</td></tr>
      <tr><td><span class="tag part">partial-match</span></td><td>بخشی همسو، بخشی ناهمخوان</td><td>mixed</td></tr>
      <tr><td><span class="tag no">mismatch-detected</span></td><td>شاهد مستقیم ناسازگاری (فراداده/خودشناسی)</td><td>inconsistent</td></tr>
      <tr><td><span class="tag part">unknown-model</span></td><td>ادعای مشخصی وجود ندارد</td><td>inconclusive</td></tr>
      <tr><td><span class="tag part">inconclusive</span></td><td>شواهد کافی نیست یا متناقض است</td><td>inconclusive</td></tr>
    </tbody>
  </table>

  <div class="callout warn">
    <span class="title">دلیل null بودن <span class="mono">calibratedProbability</span></span>
    کالیبراسیون یعنی نگاشت یک امتیاز به احتمالِ درست‌بودن، و این فقط با دیتاست برچسب‌دار و تقسیم بدون نشت
    (train / calibration / test) معنا دارد. پروژه عمداً به‌جای عدد بی‌پایه، <span class="mono">null</span> برمی‌گرداند
    و ابزار معیارهای لازم (Brier، ECE، ROC-AUC، نگهبان نشت) را از قبل آماده کرده است.
  </div>
</section>

<!-- ============ 6. ENGINES ============ -->
<section id="s6">
  <h2 class="sec"><span class="n">۶</span>موتورهای تحلیل (فاز ۴)</h2>
  <div class="rule"></div>
  <p>
    تمایز اصلی پروژه، لایه‌ی تحلیلی است که روی هر اجرا سوار می‌شود. هر موتور از یک خانواده‌ی
    سیگنال متفاوت رأی می‌دهد؛ سپس وزن‌ها جمع می‌شوند و اگر دو موتور از یک سیگنال مشترک تغذیه کنند
    (فراداده و مسیریابی)، وزن دومی کم می‌شود تا شاهد دوباره شمرده نشود.
  </p>

  <table>
    <thead><tr><th>موتور</th><th>سیگنال</th><th>وزن</th><th>محدودیت صریح</th></tr></thead>
    <tbody>${engineRows.map(([n, s, w, l]) => `<tr><td><b>${n}</b></td><td>${s}</td><td class="num">${w}</td><td class="small">${l}</td></tr>`).join("")}</tbody>
  </table>

  <div class="two-col">
    <div class="callout info">
      <span class="title">اجماع (Consensus)</span>
      وزن‌های ۱ تا ۳ بر اساس پوشش داده، نه احتمال. اگر مجموع وزن‌ها قاطع نباشد، خروجی «نامشخص» است و
      اگر وضعیت خود اجرا نامشخص باشد، اجماع هم نمی‌تواند «حمایت» اعلام کند.
    </div>
    <div class="callout ok">
      <span class="title">مسیریابی (Routing)</span>
      اختلاف شناسه‌ی مدل، اختلاف خودشناسی، نوسان پاسخ‌های تکرارشده و جهش تأخیر را می‌سنجد؛
      ولی هیچ‌کدام به‌تنهایی «جایگزینی» محسوب نمی‌شود.
    </div>
    <div class="callout info">
      <span class="title">DNA رفتاری</span>
      پروفایل نسخه‌دار از نرخ موفقیت، اعتبار JSON، دقیق‌بودن دستور، توزیع تأخیر و طول پاسخ؛
      مقایسه فقط روی ویژگی‌های مشترک و با فاصله‌ی توصیفی در بازه‌ی ۰ تا ۱.
    </div>
    <div class="callout warn">
      <span class="title">open-set / مدل ناشناخته</span>
      اگر شواهد خانواده‌ی دیگری را ترجیح دهد، «مدل ناشناخته» با نامزد در انتظار بازبینی انسانی برمی‌گردد؛
      هرگز نام جدید اختراع نمی‌شود.
    </div>
  </div>

  <p class="small muted">
    موتورهای دیگر: <b>مقایسه‌ی تفاضلی</b> (جداسازی اثر تنظیمات از اثر مدل)، <b>drift</b> (مقایسه‌ی دو اسنپ‌شات و هشدار
    تغییر خانواده/وضعیت/کیفیت/تأخیر) و <b>برنامه‌ریز کاوش</b> (اولویت دسته‌های پوشش‌نداده، سپس کاوش‌های شکست‌خورده، سپس تکرار).
  </p>
</section>

<!-- ============ 7. UI ============ -->
<section id="s7">
  <h2 class="sec"><span class="n">۷</span>رابط کاربری و تجربه‌ی فارسی</h2>
  <div class="rule"></div>
  <p>
    رابط، یک اپلیکیشن React با باندلر Vite است و به‌طور پیش‌فرض فارسی و راست‌به‌چپ است؛ انگلیسی با یک کلیک
    از سربرگ. پنج صفحه‌ی مستقل دارد: داشبورد، پروایدرها، اجرای تست، نتیجه‌ها و به‌روزرسانی؛ هرکدام با
    هدر، آیکون و نمایش گرافیکی اختصاصی خودش.
  </p>

  <table>
    <thead><tr><th>ویژگی</th><th>وضعیت عملی</th><th>نکته</th></tr></thead>
    <tbody>
      <tr><td>مدیریت چند پروایدر</td><td>افزودن، جابه‌جایی، حذف، فیلتر وضعیت</td><td>حذف پروایدر، تب نتیجه‌اش را هم پاک می‌کند</td></tr>
      <tr><td>تست اتصال تک‌پروایدری</td><td>کاوش کوتاه + نمایش تأخیر و مدل برگشتی</td><td>اعتبارسنجی آدرس و مدل پیش از ارسال</td></tr>
      <tr><td>اجرای اثرانگشت</td><td>سریع/کامل، تعداد دور، سقف درخواست، سقف توکن، توقف</td><td>لاگ زنده‌ی کاوش‌ها</td></tr>
      <tr><td>نتیجه‌ها</td><td>کارت حکم، گیج کیفیت، خانواده‌ها، شواهد، امتیازها، ضدجعل، drift، اجماع، مسیریابی، توضیح</td><td>همه‌ی متن‌های موتور به فارسی ترجمه می‌شوند</td></tr>
      <tr><td>صادرکردن</td><td>Markdown، CSV، PDF، کپی JSON</td><td>CSV با BOM و خنثی‌سازی فرمول</td></tr>
      <tr><td>به‌روزرسانی</td><td>بررسی دستی نسخه از GitHub</td><td>هیچ بررسی خودکاری در استارتاپ انجام نمی‌شود</td></tr>
      <tr><td>پایداری</td><td>تنظیمات اندپوینت در localStorage، تاریخچه‌ی اسنپ‌شات</td><td>کلید API هرگز ذخیره نمی‌شود</td></tr>
    </tbody>
  </table>

  <div class="callout info">
    <span class="title">سیاست حریم خصوصی</span>
    کلید API فقط در حافظه‌ی تب می‌ماند و تنها به همان Base URL واردشده فرستاده می‌شود؛
    تنظیمات غیرحساس (آدرس، مدل، برچسب، پروتکل) برای راحتی در مرورگر ذخیره می‌شود و پس از رفرش، کلید
    دوباره پرسیده می‌شود.
  </div>

  <h3>دسترسی‌پذیری و کیفیت بصری</h3>
  <p>
    رابط با کنتراست بالا، فوکوس واضح، برچسب‌های ARIA روی مناطق اصلی، پیام‌های خطای درون‌فرمی و
    بازخورد وضعیت زنده (<span class="mono">role="status"</span>) ساخته شده است. در بررسی میدانی،
    چیدمان در عرض ۳۹۰ پیکسل بدون سرریز افقی باقی می‌ماند و سوییچ زبان، جهت صفحه را درست عوض می‌کند.
  </p>
</section>

<!-- ============ 8. QUALITY ============ -->
<section id="s8">
  <h2 class="sec"><span class="n">۸</span>کیفیت، آزمون و اعتبارسنجی میدانی</h2>
  <div class="rule"></div>

  <p class="statline">
    <b>۸۳ تست موفق</b> · ۸ فایل تست (۱٬۷۰۸ خط) · ۲ تایپ‌چک مستقل · ۰ خطای کنسول در اجرای زنده
  </p>

  <table>
    <thead><tr><th>فایل تست</th><th>چه چیزی را می‌سنجد</th></tr></thead>
    <tbody>
      <tr><td class="mono">phase4.test.ts</td><td>DNA، اجماع، مسیریابی، توضیح‌پذیری، تفاضلی، open-set، متریک‌ها، رندر گزارش، آداپتورها</td></tr>
      <tr><td class="mono">regressions.test.ts</td><td>مارکرهای مرزدار، ریاضی، خودشناسی، حالت blind، نبود داده، CSV، آرگومان‌ها</td></tr>
      <tr><td class="mono">scoring.test.ts</td><td>استنباط خانواده و رفتار امتیازدهی پایه</td></tr>
      <tr><td class="mono">router.test.ts</td><td>fallback ترتیبی و شرایط توقف</td></tr>
      <tr><td class="mono">updates.test.ts / upgrades.test.ts</td><td>مقایسه‌ی نسخه، انتخاب فایل انتشار، ارتقای بی‌خطر</td></tr>
      <tr><td class="mono">probes.test.ts</td><td>یکتایی شناسه‌ها و انتخاب مجموعه</td></tr>
    </tbody>
  </table>

  <h3>آنچه به‌صورت زنده آزمایش شد</h3>
  <p>
    رابط در یک مرورگر واقعی (Chromium) و در برابر یک اندپوینت mock محلی، سرتاسر اجرا شد: داشبورد، تنظیم
    دو پروایدر، تست اتصال، اجرای ۸ کاوشی، جدول مقایسه‌ی دو پروایدر، صادرکردن Markdown/CSV/PDF، فیلتر و حذف
    پروایدر، حالت خالی نتیجه‌ها، جست‌وجوی Ctrl+K، سوییچ زبان و چیدمان موبایل. در این اجرا هیچ خطای کنسول،
    استثنای مدیریت‌نشده یا درخواست ناموفقی دیده نشد.
  </p>
  <div class="callout warn">
    <span class="title">آنچه هنوز آزمایش نشده</span>
    هیچ اجرای واقعی روی اندپوینت‌های بیرونی (OpenAI، Anthropic، Gemini یا واسطه‌ها) انجام نشده است، چون کلید
    معتبر در دسترس نبود. همه‌ی ادعاهای پوشش پروتکل، با تست‌های شبیه‌سازی و mock تأیید شده‌اند، نه با ترافیک واقعی.
  </div>
</section>

<!-- ============ 9. SUCCESS ============ -->
<section id="s9" class="page-break">
  <h2 class="sec"><span class="n">۹</span>ارزیابی موفقیت پروژه</h2>
  <div class="rule"></div>

  <div class="score-total">
    <div class="big">${fa(overall)}<small> / ۱۰۰</small></div>
    <div>
      <b>نمونه‌ی مهندسی قابل استفاده؛ برای انتشار محصول آماده نیست</b>
      <p class="small" style="margin:2px 0 0">
        هدفی که پروژه برای خودش تعریف کرده (برآورد محتمل خانواده‌ی مدل با شواهد شفاف و محلی) محقق شده است؛
        آنچه کم است، اعتبارسنجی بیرونی و بسته‌بندی محصول است، نه معماری.
      </p>
    </div>
  </div>

  <table class="score-table">
    <thead><tr><th>بُعد</th><th class="mid">شاهد</th><th class="sc">امتیاز</th><th style="width:110px">وزن</th></tr></thead>
    <tbody>
      ${scoreRows
        .map(
          (row, i) => `<tr>
        <td><b>${row[0]}</b></td>
        <td class="small">${row[2]}</td>
        <td class="sc">${fa(row[1])}</td>
        <td class="num">${fa(weights[i])}٪</td>
      </tr>`,
        )
        .join("")}
    </tbody>
  </table>

  <div class="two-col">
    <div>
      <h3 style="margin-top:4pt">نقاط قوت</h3>
      <ul class="pill-list">
        <li>صداقت سنجه‌ها: نبود داده هرگز با عدد ساختگی پر نمی‌شود.</li>
        <li>قرارداد واحد برای سه پروتکل و پوشش مدل‌های reasoning.</li>
        <li>بازتولیدپذیری: seed ثابت، mock قطعی، دمای ثابت بین دورها.</li>
        <li>لایه‌ی تحلیلی با هشت موتور، گزارش تضاد و رفع همبستگی.</li>
        <li>رابط فارسی کامل با RTL واقعی و ترجمه‌ی متن‌های موتور.</li>
        <li>آزمون‌های رگرسیون برای هر باگ واقعی که پیدا شد.</li>
      </ul>
    </div>
    <div>
      <h3 style="margin-top:4pt">شکاف‌ها</h3>
      <ul class="pill-list">
        <li>هیچ اجرای واقعی روی پروایدر بیرونی ثبت نشده است.</li>
        <li>دیتاست برچسب‌دار و کالیبراسیون وجود ندارد.</li>
        <li>بسته‌بندی دسکتاپ (Tauri) و keychain انجام نشده.</li>
        <li>کلید در حافظه‌ی تب می‌ماند؛ مناسب استفاده‌ی روزمره نیست.</li>
        <li>PDF فارسی تصویری رندر می‌شود و متنش قابل استخراج نیست (راه‌حل: CSV/JSON).</li>
        <li>پروفایل‌های مرجع اولیه و اعتبارسنجی‌نشده‌اند.</li>
      </ul>
    </div>
  </div>

  <div class="callout ok">
    <span class="title">جمع‌بندی ارزیابی</span>
    اگر معیار موفقیت را «ابزار قابل اعتماد برای ممیزی محتمل، با شواهد قابل ردیابی و بدون ادعای اضافه» بگیریم،
    پروژه موفق است: منطق تصمیم شفاف، تست‌شده و بازتولیدپذیر است. اگر معیار «محصولی که بتوان روی
    نتیجه‌اش به‌عنوان احتمال عددی حساب کرد یا آن را به کاربر نهایی فروخت» باشد، پروژه هنوز به کالیبراسیون،
    بسته‌بندی و اعتبارسنجی چندخانواده‌ی واقعی نیاز دارد.
  </div>
</section>

<!-- ============ 10. LIMITS + ROADMAP ============ -->
<section id="s10">
  <h2 class="sec"><span class="n">۱۰</span>محدودیت‌ها و مسیر پیش‌رو</h2>
  <div class="rule"></div>

  <h3>محدودیت‌هایی که به‌عنوان واقعیت پذیرفته شده‌اند</h3>
  <table>
    <thead><tr><th>محدودیت</th><th>اثر</th><th>کاهش‌دهنده در طراحی</th></tr></thead>
    <tbody>
      <tr><td>شواهد رفتاری، هویت را اثبات نمی‌کند</td><td>نمی‌توان گفت دقیقاً کدام نسخه اجرا می‌شود</td><td>گزارش «شباهت آزمایشی» + بخش «آنچه اثبات نمی‌شود»</td></tr>
      <tr><td>واسط‌ها و پرامپت سیستم</td><td>خودشناسی و سبک پاسخ را تغییر می‌دهند</td><td>خودشناسی فقط شاهد ضعیف؛ ثبت تضاد در اجماع</td></tr>
      <tr><td>رابط مرورگری و CORS</td><td>بعضی اندپوینت‌ها از تب کاربر پاسخ نمی‌دهند</td><td>پیام خطای شفاف + مسیر CLI برای همان اندپوینت</td></tr>
      <tr><td>تأخیر و بار شبکه</td><td>نوسان تأخیر سیگنال ضعیفی است</td><td>وزن کم، آستانه‌ی ۱.۵ برابر و ۳۰۰ms</td></tr>
      <tr><td>نبود دیتاست برچسب‌دار</td><td>احتمال کالیبره وجود ندارد</td><td><span class="mono">null</span> صریح + کتابخانه‌ی معیارها آماده</td></tr>
    </tbody>
  </table>

  <h3>اولویت‌های پیشنهادی برای ادامه</h3>
  <ol>
    <li><b>دیتاست برچسب‌دار و کالیبراسیون واقعی.</b> جمع‌آوری نمونه از اندپوینت‌های شناخته‌شده، تقسیم بدون نشت،
      و فعال‌کردن <span class="mono">calibratedProbability</span> فقط پس از عبور از معیارهای Brier/ECE.</li>
    <li><b>بسته‌بندی دسکتاپ با Tauri و keychain.</b> همان رابط، اما کلید در مخزن اعتبارنامه‌ی سیستم.</li>
    <li><b>اعتبارسنجی چندخانواده‌ی واقعی.</b> اجرای کامل روی چند ارائه‌دهنده و ثبت نتایج در سند پذیرش.</li>
    <li><b>پایش زمان‌بندی‌شده‌ی drift.</b> تبدیل مقایسه‌ی دستی به هشدار خودکار با آستانه‌های فعلی.</li>
    <li><b>بهبود گزارش فارسی.</b> PDF فارسی اکنون تصویری رندر می‌شود؛ قدم بعدی متن قابل استخراج با فونت جاسازی‌شده است.</li>
  </ol>

  <div class="footer-note">
    این سند بر اساس وضعیت مخزن در تاریخ ۲۲ آذر ۱۴۰۵ (۱۳ دسامبر ۲۰۲۶) نوشته شده است:
    ۴٬۹۰۱ خط هسته، ۵٬۳۴۰ خط رابط، ۳٬۶۴۰ خط استایل، ۱٬۷۰۸ خط تست، ۸۳ تست موفق.
    اعداد این گزارش از خودِ کد اندازه‌گیری شده‌اند.
  </div>
</section>

</body>
</html>`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(`${OUT_DIR}/architecture-report.html`, html, "utf8");
console.log("HTML written:", `${OUT_DIR}/architecture-report.html`, html.length, "chars");
console.log("overall score:", overall);
