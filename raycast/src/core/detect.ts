import { detect } from "tinyld";
import { LanguageCode } from "./languages";

/** tinyld (ISO 639-1) codes mapped to our language codes. */
const TINYLD_TO_LANGUAGE: Record<string, LanguageCode> = {
  ja: "ja",
  en: "en",
  zh: "zh-Hans",
  ko: "ko",
  fr: "fr",
  de: "de",
  es: "es",
  pt: "pt",
  it: "it",
  ru: "ru",
  vi: "vi",
  th: "th",
  id: "id",
  ar: "ar",
};

const TINYLD_CANDIDATES = Object.keys(TINYLD_TO_LANGUAGE);

/**
 * Kana letters. Excludes the prolonged sound mark and the middle dot (ー・),
 * which OCR engines also output for dashes, bullets and quotes in Latin text.
 */
const KANA_LETTER = /[ぁ-ゖゝ-ゟァ-ヺヽ-ヿㇰ-ㇿｦ-ｯｱ-ﾝ]/u;

/** Share of kana among letters above which the text is Japanese. */
const KANA_SHARE = 0.1;

/** Han and kana letters. */
const CJK_LETTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
/** Han, kana and Japanese punctuation, for removing noise. */
const CJK_CHARACTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・、。「」]/gu;
/** Below this share of letters, Han and kana are treated as noise. */
const CJK_NOISE_SHARE = 0.1;

/** Scripts used by exactly one of the supported languages. */
const SCRIPT_RULES: [RegExp, LanguageCode][] = [
  [/\p{Script=Hangul}/u, "ko"],
  [/\p{Script=Thai}/u, "th"],
  [/\p{Script=Arabic}/u, "ar"],
  [/\p{Script=Cyrillic}/u, "ru"],
];

function letterCount(text: string): number {
  return text.match(/\p{L}/gu)?.length ?? 0;
}

function scriptShare(text: string, pattern: RegExp): number {
  const letters = letterCount(text);
  if (letters === 0) {
    return 0;
  }
  const global = new RegExp(pattern.source, "gu");
  return (text.match(global)?.length ?? 0) / letters;
}

/** Characters that only appear in Simplified Chinese, and their Traditional counterparts. */
const SIMPLIFIED_ONLY =
  "们这个来说时国会对学发经动过后为现还实进种应开关长问间门东车书话认让头见气电业写爱买卖钱听读语万与产体点网号场边难题数样华区级习处机线条极观报总结农广张给没吗么从";
const TRADITIONAL_ONLY =
  "們這個來說時國會對學發經動過後為現還實進種應開關長問間門東車書話認讓頭見氣電業寫愛買賣錢聽讀語萬與產體點網號場邊難題數樣華區級習處機線條極觀報總結農廣張給沒嗎麼從";

function countChars(text: string, chars: string): number {
  let count = 0;
  for (const char of text) {
    if (chars.includes(char)) {
      count++;
    }
  }
  return count;
}

function detectChineseScript(text: string): LanguageCode {
  return countChars(text, TRADITIONAL_ONLY) > countChars(text, SIMPLIFIED_ONLY) ? "zh-Hant" : "zh-Hans";
}

/**
 * Detects the language of `text`. Returns `undefined` when the language cannot
 * be determined or is not one of the supported languages.
 */
export function detectLanguage(text: string): LanguageCode | undefined {
  const sample = text.trim();
  if (!sample) {
    return undefined;
  }

  // Short Japanese sentences are often misdetected, so kana decides. A share
  // is required so that a stray kana (e.g. an OCR misread in English text)
  // does not turn the whole text into Japanese.
  if (scriptShare(sample, KANA_LETTER) >= KANA_SHARE) {
    return "ja";
  }
  // A script that dominates the text decides the language (more reliable than
  // statistics for short text). Mixed text such as Latin with a few Cyrillic
  // letters falls through to statistical detection.
  for (const [pattern, language] of SCRIPT_RULES) {
    if (scriptShare(sample, pattern) >= 0.5) {
      return language;
    }
  }

  // tinyld answers Japanese or Chinese for a single kana or Han character, so a
  // few of them in other text (e.g. icons misread by OCR) are left out.
  const statistical = scriptShare(sample, CJK_LETTER) < CJK_NOISE_SHARE ? sample.replace(CJK_CHARACTER, " ") : sample;

  const detected = TINYLD_TO_LANGUAGE[detect(statistical, { only: TINYLD_CANDIDATES })];
  if (detected === "zh-Hans") {
    return detectChineseScript(sample);
  }
  return detected;
}
