import { getPreferenceValues, LocalStorage } from "@raycast/api";
import { isLanguageCode, LanguageCode, NO_LANGUAGE, SecondarySelection } from "../core";

export interface Settings {
  apiBaseUrl: string;
  apiKey: string;
  model: string;
  additionalPrompt: string;
  defaultTargetLanguage: LanguageCode;
  secondaryLanguage: SecondarySelection;
  saveHistory: boolean;
}

export function getSettings(): Settings {
  const prefs = getPreferenceValues<Preferences>();
  return {
    apiBaseUrl: prefs.apiBaseUrl.trim(),
    apiKey: prefs.apiKey?.trim() ?? "",
    model: prefs.model.trim(),
    additionalPrompt: prefs.additionalPrompt?.trim() ?? "",
    defaultTargetLanguage: isLanguageCode(prefs.defaultTargetLanguage) ? prefs.defaultTargetLanguage : "ja",
    secondaryLanguage: isLanguageCode(prefs.secondaryLanguage) ? prefs.secondaryLanguage : NO_LANGUAGE,
    saveHistory: prefs.saveHistory ?? true,
  };
}

const TARGET_LANGUAGE_KEY = "targetLanguage";

/** Target language last chosen by the user, or the Default Target Language setting. */
export async function getTargetLanguage(): Promise<LanguageCode> {
  const saved = await LocalStorage.getItem<string>(TARGET_LANGUAGE_KEY);
  return isLanguageCode(saved) ? saved : getSettings().defaultTargetLanguage;
}

export async function saveTargetLanguage(language: LanguageCode): Promise<void> {
  await LocalStorage.setItem(TARGET_LANGUAGE_KEY, language);
}
