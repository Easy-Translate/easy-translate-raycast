import { ApiSettings, streamChatCompletion } from "./openai";
import { buildMessages } from "./prompt";
import { ResolvedLanguages } from "./resolve";

export interface TranslateOptions extends ApiSettings {
  input: string;
  languages: ResolvedLanguages;
  additionalPrompt?: string;
  signal?: AbortSignal;
  /** Called with the full translation so far, each time it grows. */
  onUpdate: (translation: string) => void;
}

/**
 * Removes reasoning blocks such as `<think>...</think>` that some local models
 * put in front of the answer. An unfinished block is hidden while streaming.
 */
export function stripReasoning(text: string): string {
  let result = text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, "");
  if (/^\s*<think>/i.test(result)) {
    result = "";
  }
  return result;
}

/** Translates `input` and returns the final translation. */
export async function translate(options: TranslateOptions): Promise<string> {
  const { input, languages, additionalPrompt, signal, onUpdate, ...api } = options;
  let raw = "";
  await streamChatCompletion({
    ...api,
    signal,
    messages: buildMessages(input, { source: languages.source, target: languages.target, additionalPrompt }),
    onDelta: (delta) => {
      raw += delta;
      onUpdate(stripReasoning(raw));
    },
  });
  return stripReasoning(raw).trim();
}
