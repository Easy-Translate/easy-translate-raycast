/**
 * Supported languages. Codes are BCP 47 style tags so they can be shared with
 * other Easy Translate LLM clients (Obsidian plugin, Chromium extension).
 */
export const LANGUAGE_CODES = [
  "ja",
  "en",
  "zh-Hans",
  "zh-Hant",
  "ko",
  "fr",
  "de",
  "es",
  "pt",
  "it",
  "ru",
  "vi",
  "th",
  "id",
  "ar",
] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

/** Value of the source language selector meaning "detect automatically". */
export const AUTO_DETECT = "auto";
export type SourceSelection = LanguageCode | typeof AUTO_DETECT;

/** Value of the Secondary Language setting meaning "do not switch". */
export const NO_LANGUAGE = "none";
export type SecondarySelection = LanguageCode | typeof NO_LANGUAGE;

export interface Language {
  code: LanguageCode;
  /** English name, used in prompts and in the UI. */
  name: string;
  /** Name in the language itself. */
  nativeName: string;
}

export const LANGUAGES: readonly Language[] = [
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "en", name: "English", nativeName: "English" },
  { code: "zh-Hans", name: "Chinese (Simplified)", nativeName: "简体中文" },
  { code: "zh-Hant", name: "Chinese (Traditional)", nativeName: "繁體中文" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && (LANGUAGE_CODES as readonly string[]).includes(value);
}

export function getLanguage(code: LanguageCode): Language {
  const language = LANGUAGES.find((item) => item.code === code);
  if (!language) {
    throw new Error(`Unsupported language: ${code}`);
  }
  return language;
}

export function getLanguageName(code: LanguageCode): string {
  return getLanguage(code).name;
}
