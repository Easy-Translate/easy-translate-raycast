import {
  Action,
  ActionPanel,
  Detail,
  Icon,
  Keyboard,
  openExtensionPreferences,
  showToast,
  Toast,
  useNavigation,
} from "@raycast/api";
import { useEffect, useState } from "react";
import {
  ApiError,
  LANGUAGES,
  LanguageCode,
  resolveLanguages,
  ResolvedLanguages,
  SourceSelection,
  swapLanguages,
  translate,
  TranslationRequest,
} from "../core";
import { addHistoryEntry } from "../lib/history";
import { describeDirection, toDisplayMarkdown } from "../lib/format";
import { getSettings, getTargetLanguage, saveTargetLanguage } from "../lib/settings";
import { CHANGE_TARGET_LANGUAGE, SWAP_LANGUAGES } from "../lib/shortcuts";
import { TranslateForm } from "./TranslateForm";

export interface TranslationViewProps {
  input: string;
  source: SourceSelection;
  /** Defaults to the saved target language. */
  target?: LanguageCode;
}

interface State {
  request?: TranslationRequest;
  /** Incremented to run the same request again. */
  run: number;
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.status ? `${error.message} (HTTP ${error.status})` : error.message;
  }
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: { message?: string } }).cause;
    return cause?.message ? `${error.message}: ${cause.message}` : error.message;
  }
  return String(error);
}

export function TranslationView(props: TranslationViewProps) {
  const settings = getSettings();
  const { push } = useNavigation();
  const [state, setState] = useState<State>({ run: 0 });
  const [languages, setLanguages] = useState<ResolvedLanguages>();
  const [translation, setTranslation] = useState("");
  const [error, setError] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);

  // Resolve the initial target language (saved value or setting).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const target = props.target ?? (await getTargetLanguage());
      if (!cancelled) {
        setState({ request: { input: props.input, source: props.source, target }, run: 0 });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.input, props.source, props.target]);

  useEffect(() => {
    const request = state.request;
    if (!request) {
      return;
    }
    const controller = new AbortController();
    const resolved = resolveLanguages(request, settings.secondaryLanguage);
    setLanguages(resolved);
    setTranslation("");
    setError(undefined);
    setIsLoading(true);

    translate({
      baseUrl: settings.apiBaseUrl,
      apiKey: settings.apiKey,
      model: settings.model,
      additionalPrompt: settings.additionalPrompt,
      input: request.input,
      languages: resolved,
      signal: controller.signal,
      onUpdate: (text) => {
        if (!controller.signal.aborted) {
          setTranslation(text);
        }
      },
    })
      .then(async (result) => {
        if (controller.signal.aborted) {
          return;
        }
        setTranslation(result);
        setIsLoading(false);
        if (!result) {
          setError("The API returned an empty translation.");
          return;
        }
        if (settings.saveHistory) {
          await addHistoryEntry({
            input: request.input,
            translation: result,
            source: resolved.source,
            sourceDetected: resolved.sourceDetected,
            target: resolved.target,
            model: settings.model,
          });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message = errorMessage(err);
        setError(message);
        setIsLoading(false);
        showToast({ style: Toast.Style.Failure, title: "Translation failed", message });
      });

    return () => controller.abort();
  }, [state]);

  const request = state.request;
  const text = translation;

  const retranslate = () => setState((prev) => ({ ...prev, run: prev.run + 1 }));

  const changeTarget = async (target: LanguageCode) => {
    if (!request) {
      return;
    }
    await saveTargetLanguage(target);
    setState((prev) => ({ request: { ...request, target }, run: prev.run + 1 }));
  };

  const swap = async () => {
    if (!languages || !text) {
      return;
    }
    const swapped = swapLanguages(languages, text);
    if (!swapped) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Cannot swap languages",
        message: "The source language could not be detected. Choose it with Edit Input.",
      });
      return;
    }
    setState((prev) => ({ request: swapped, run: prev.run + 1 }));
  };

  let markdown: string;
  if (error) {
    markdown = `## Translation failed\n\n${error}\n\nCheck **API Base URL**, **API Key** and **Model** in the extension preferences.`;
  } else if (!text) {
    markdown = isLoading ? "_Translating…_" : "";
  } else {
    markdown = toDisplayMarkdown(text);
  }

  return (
    <Detail
      isLoading={isLoading}
      navigationTitle={isLoading ? "Translating…" : "Translation"}
      markdown={markdown}
      metadata={
        languages ? (
          <Detail.Metadata>
            <Detail.Metadata.Label
              title="Languages"
              text={describeDirection(languages.source, languages.sourceDetected, languages.target)}
            />
            {languages.switchedToSecondary ? (
              <Detail.Metadata.Label title="Note" text="Switched to the Secondary Language" />
            ) : null}
            <Detail.Metadata.Label title="Model" text={settings.model} />
          </Detail.Metadata>
        ) : undefined
      }
      actions={
        <ActionPanel>
          {text ? (
            <ActionPanel.Section>
              <Action.CopyToClipboard title="Copy Translation" content={text} />
              <Action.Paste title="Paste to Active App" content={text} />
            </ActionPanel.Section>
          ) : null}
          {request ? (
            <ActionPanel.Section>
              {text && !isLoading ? (
                <Action title="Swap Languages" icon={Icon.Switch} shortcut={SWAP_LANGUAGES} onAction={swap} />
              ) : null}
              <ActionPanel.Submenu title="Change Target Language…" icon={Icon.Globe} shortcut={CHANGE_TARGET_LANGUAGE}>
                {LANGUAGES.map((language) => (
                  <Action
                    key={language.code}
                    title={`${language.name} (${language.nativeName})`}
                    icon={language.code === languages?.target ? Icon.CheckCircle : Icon.Circle}
                    onAction={() => changeTarget(language.code)}
                  />
                ))}
              </ActionPanel.Submenu>
              <Action
                title="Edit Input"
                icon={Icon.Pencil}
                shortcut={Keyboard.Shortcut.Common.Edit}
                onAction={() =>
                  push(
                    <TranslateForm
                      initialText={request.input}
                      initialSource={request.source}
                      initialTarget={request.target}
                    />,
                  )
                }
              />
              <Action
                title="Retranslate"
                icon={Icon.ArrowClockwise}
                shortcut={Keyboard.Shortcut.Common.Refresh}
                onAction={retranslate}
              />
              <Action.CopyToClipboard
                title="Copy Input"
                content={request.input}
                shortcut={Keyboard.Shortcut.Common.Copy}
              />
            </ActionPanel.Section>
          ) : null}
          <ActionPanel.Section>
            <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}
