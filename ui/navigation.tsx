import { ActivityPulseIcon, DatabaseIcon, FileTextBoxIcon, HomeIcon, PlaySolidIcon, RadarIcon, RefreshIcon, ScaleIcon, ServerStackIcon, SettingsGearIcon, ShieldAlertIcon, ShieldCheckIcon } from "./components/Icons";

export type Locale = "fa" | "en";
export interface DesktopPreferences { effects: boolean; motion: boolean; }
export type WorkspaceSection = "database" | "benchmark" | "trust" | "monitoring" | "adversarial" | "settings";
export const NAVIGATION = [
  { key: "dashboard", en: "Command center", fa: "مرکز فرماندهی", icon: HomeIcon, group: "workspace" },
  { key: "run", en: "Model verification", fa: "اعتبارسنجی مدل", icon: PlaySolidIcon, group: "workspace" },
  { key: "database", en: "Fingerprint database", fa: "پایگاه اثر انگشت", icon: DatabaseIcon, group: "workspace" },
  { key: "benchmark", en: "Benchmark lab", fa: "آزمایشگاه بنچمارک", icon: ScaleIcon, group: "intelligence" },
  { key: "trust", en: "Provider trust", fa: "اعتماد به ارائه‌دهنده", icon: ShieldCheckIcon, group: "intelligence" },
  { key: "monitoring", en: "Monitoring", fa: "پایش عملکرد", icon: ActivityPulseIcon, group: "intelligence" },
  { key: "adversarial", en: "Adversarial testing", fa: "آزمون خصمانه", icon: ShieldAlertIcon, group: "intelligence" },
  { key: "stress", en: "Stress lab", fa: "آزمایشگاه استرس", icon: RadarIcon, group: "intelligence" },
  { key: "results", en: "Results & reports", fa: "نتایج و گزارش‌ها", icon: FileTextBoxIcon, group: "workspace" },
  { key: "providers", en: "Providers", fa: "ارائه‌دهندگان", icon: ServerStackIcon, group: "system" },
  { key: "settings", en: "Settings", fa: "تنظیمات", icon: SettingsGearIcon, group: "system" },
  { key: "updates", en: "Updates", fa: "به‌روزرسانی‌ها", icon: RefreshIcon, group: "system" },
] as const;
export type NavSection = typeof NAVIGATION[number]["key"];
export function isNavSection(value: string): value is NavSection {
  return NAVIGATION.some(item => item.key === value);
}
export function isWorkspaceSection(section: NavSection): section is WorkspaceSection {
  return ["database", "benchmark", "trust", "monitoring", "adversarial", "settings"].includes(section);
}
export function sectionLabel(key: NavSection, locale: Locale): string {
  return NAVIGATION.find(item => item.key === key)![locale];
}
