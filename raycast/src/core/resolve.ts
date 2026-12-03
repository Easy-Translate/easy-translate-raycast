import { detectLanguage } from "./detect";
import { AUTO_DETECT, LanguageCode, NO_LANGUAGE, SecondarySelection, SourceSelection } from "./languages";

export interface TranslationRequest {
  input: string;
  /** Source chosen by the user, or `"auto"`. */
  source: SourceSelection;
  /** Target chosen by the user. */
  target: LanguageCode;
}

export interface ResolvedLanguages {
  /** Source chosen by the user, or the detected language. `undefined` if detection failed. */
  source: LanguageCode | undefined;
  /** `true` when `source` comes from automatic detection. */
  sourceDetected: boolean;
  /** Language the text is actually translated into. */
  target: LanguageCode;
  /** `true` when `target` was switched to the Secondary Language. */
  switchedToSecondary: boolean;
}

/**
 * Decides the actual source and target languages of a request.
 *
 * When the source is auto-detected and equals the target, the text is
 * translated into the Secondary Language instead. A manually chosen source
 * never triggers this switch.
 */
export function resolveLanguages(request: TranslationRequest, secondary: SecondarySelection): ResolvedLanguages {
  if (request.source !== AUTO_DETECT) {
    return { source: request.source, sourceDetected: false, target: request.target, switchedToSecondary: false };
  }

  const detected = detectLanguage(request.input);
  const shouldSwitch =
    detected !== undefined && detected === request.target && secondary !== NO_LANGUAGE && secondary !== request.target;

  return {
    source: detected,
    sourceDetected: true,
    target: shouldSwitch ? secondary : request.target,
    switchedToSecondary: shouldSwitch,
  };
}

/**
 * Builds the request for "Swap Languages" (like DeepL's ⇄ button): the previous
 * translation becomes the input, the previous target becomes an explicit
 * source, and the previous (possibly detected) source becomes the target.
 *
 * Returns `undefined` when the previous source language is unknown.
 */
export function swapLanguages(previous: ResolvedLanguages, translation: string): TranslationRequest | undefined {
  if (previous.source === undefined) {
    return undefined;
  }
  return { input: translation, source: previous.target, target: previous.source };
}
