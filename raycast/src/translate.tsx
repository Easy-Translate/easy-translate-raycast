import { LaunchProps } from "@raycast/api";
import { AUTO_DETECT } from "./core";
import { TranslateForm } from "./components/TranslateForm";
import { TranslationView } from "./components/TranslationView";

interface LaunchContext {
  /** Text to translate right away (used by Translate Screen Region). */
  text?: string;
}

export default function Command(props: LaunchProps<{ launchContext?: LaunchContext }>) {
  const text = props.launchContext?.text;
  if (text?.trim()) {
    return <TranslationView input={text} source={AUTO_DETECT} />;
  }
  return <TranslateForm initialText={props.fallbackText} />;
}
