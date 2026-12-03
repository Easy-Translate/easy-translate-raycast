import { OcrError, OcrResult } from "./types";

export { OcrError } from "./types";
export type { OcrResult } from "./types";

// Hangul is not included: Korean separates words with spaces.
const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々〆〇、。，．・「」『』（）！？：；";
const SPACE_BETWEEN_CJK = new RegExp(`(?<=[${CJK}])[ \\t\\u3000]+(?=[${CJK}])`, "gu");

const CJK_LETTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

/** A line is Latin when CJK letters are under 10% of its letters (a few are misread icons). */
function isLatinLine(line: string): boolean {
  const letters = line.match(/\p{L}/gu)?.length ?? 0;
  return letters > 0 && (line.match(CJK_LETTER)?.length ?? 0) / letters < 0.1;
}

/**
 * Fixes typical misreads of a CJK OCR engine on a line of Latin text:
 * "・" for dashes, bullets and quotes, full-width forms, "I" for "l"
 * ("CIick", "aIIow") and "O" for "o" at the end of a word ("tO").
 */
function fixLatinLine(line: string): string {
  let fixed = line.normalize("NFKC").replace(/\s*・\s*/g, " · ");
  for (let previous = ""; previous !== fixed;) {
    previous = fixed;
    fixed = fixed.replace(/(?<=\p{Ll})I|(?<=\p{L})I(?=\p{Ll})/gu, "l");
  }
  return fixed.replace(/(?<=\p{Ll})O(?!\p{L})/gu, "o");
}

/**
 * Tidies OCR output. Windows OCR puts spaces between Japanese/Chinese
 * characters; they are removed. When the engine is a CJK one, mostly Latin
 * lines get common Latin misreads fixed.
 */
export function cleanOcrText(text: string, engineLanguage?: string): string {
  const cjkEngine = /^(ja|zh|ko)/i.test(engineLanguage ?? "");
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      const cleaned = line.replace(SPACE_BETWEEN_CJK, "").trim();
      return cjkEngine && isLatinLine(cleaned) ? fixLatinLine(cleaned) : cleaned;
    })
    .join("\n")
    .trim();
}

interface OcrPlatform {
  recognizeClipboardImage(): Promise<OcrResult>;
  recognizeImageFile(path: string): Promise<OcrResult>;
  recognizeScreenRegion(): Promise<OcrResult>;
}

function loadPlatform(): Promise<OcrPlatform> {
  switch (process.platform) {
    case "win32":
      return import("./windows");
    default:
      throw new OcrError("Text recognition is not supported on this platform.", "unsupported");
  }
}

async function run(recognize: (platform: OcrPlatform) => Promise<OcrResult>): Promise<OcrResult> {
  const { text, language } = await recognize(await loadPlatform());
  return { text: cleanOcrText(text, language), language };
}

export function recognizeClipboardImage(): Promise<OcrResult> {
  return run((platform) => platform.recognizeClipboardImage());
}

export function recognizeImageFile(path: string): Promise<OcrResult> {
  return run((platform) => platform.recognizeImageFile(path));
}

export function recognizeScreenRegion(): Promise<OcrResult> {
  return run((platform) => platform.recognizeScreenRegion());
}

const IMAGE_EXTENSIONS = /\.(png|jpe?g|bmp|gif|tiff?|webp|heic)$/i;

export function isImagePath(path: string): boolean {
  return IMAGE_EXTENSIONS.test(path);
}
