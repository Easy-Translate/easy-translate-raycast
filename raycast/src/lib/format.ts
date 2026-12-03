import { getLanguageName, LanguageCode } from "../core";

export function describeSource(source: LanguageCode | undefined, detected: boolean): string {
  if (!detected) {
    return source ? getLanguageName(source) : "Unknown";
  }
  return source ? `${getLanguageName(source)} (detected)` : "Auto-detect (unknown)";
}

export function describeDirection(source: LanguageCode | undefined, detected: boolean, target: LanguageCode): string {
  return `${describeSource(source, detected)} → ${getLanguageName(target)}`;
}

/**
 * Makes plain-text line breaks visible in Raycast's Markdown view while leaving
 * fenced code blocks untouched.
 */
export function toDisplayMarkdown(text: string): string {
  let inFence = false;
  return text
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence;
        return line;
      }
      return inFence || line.trim() === "" ? line : `${line}  `;
    })
    .join("\n");
}

/** First line of `text`, shortened for list titles. */
export function summarize(text: string, maxLength = 80): string {
  const firstLine = text.trim().split(/\r?\n/)[0] ?? "";
  return firstLine.length > maxLength ? `${firstLine.slice(0, maxLength - 1)}…` : firstLine;
}
