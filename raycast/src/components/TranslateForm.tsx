import { Action, ActionPanel, Form, Icon, useNavigation } from "@raycast/api";
import { useEffect, useState } from "react";
import { AUTO_DETECT, isLanguageCode, LANGUAGES, LanguageCode, SourceSelection } from "../core";
import { getTargetLanguage, saveTargetLanguage } from "../lib/settings";
import { TranslationView } from "./TranslationView";

export interface TranslateFormProps {
  initialText?: string;
  initialSource?: SourceSelection;
  initialTarget?: LanguageCode;
}

export function TranslateForm(props: TranslateFormProps) {
  const { push } = useNavigation();
  const [text, setText] = useState(props.initialText ?? "");
  const [textError, setTextError] = useState<string>();
  const [source, setSource] = useState<SourceSelection>(props.initialSource ?? AUTO_DETECT);
  const [target, setTarget] = useState<LanguageCode | undefined>(props.initialTarget);

  useEffect(() => {
    if (props.initialTarget) {
      return;
    }
    getTargetLanguage().then((saved) => setTarget((current) => current ?? saved));
  }, [props.initialTarget]);

  const submit = () => {
    if (!text.trim()) {
      setTextError("Enter text to translate");
      return;
    }
    if (!target) {
      return;
    }
    push(<TranslationView input={text} source={source} target={target} />);
  };

  return (
    <Form
      isLoading={!target}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Translate" icon={Icon.Globe} onSubmit={submit} />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="text"
        title="Text"
        placeholder="Text to translate"
        value={text}
        error={textError}
        onChange={(value) => {
          setText(value);
          if (textError && value.trim()) {
            setTextError(undefined);
          }
        }}
        enableMarkdown={false}
      />
      <Form.Dropdown
        id="source"
        title="From"
        value={source}
        onChange={(value) => setSource(value === AUTO_DETECT || !isLanguageCode(value) ? AUTO_DETECT : value)}
      >
        <Form.Dropdown.Item value={AUTO_DETECT} title="Auto-detect" icon={Icon.Wand} />
        {LANGUAGES.map((language) => (
          <Form.Dropdown.Item
            key={language.code}
            value={language.code}
            title={`${language.name} (${language.nativeName})`}
          />
        ))}
      </Form.Dropdown>
      {target ? (
        <Form.Dropdown
          id="target"
          title="To"
          value={target}
          onChange={(value) => {
            if (isLanguageCode(value) && value !== target) {
              setTarget(value);
              saveTargetLanguage(value);
            }
          }}
        >
          {LANGUAGES.map((language) => (
            <Form.Dropdown.Item
              key={language.code}
              value={language.code}
              title={`${language.name} (${language.nativeName})`}
            />
          ))}
        </Form.Dropdown>
      ) : null}
    </Form>
  );
}
