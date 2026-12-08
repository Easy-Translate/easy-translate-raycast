import { Action, Detail, getSelectedText, Icon, launchCommand, LaunchType } from "@raycast/api";
import { useEffect, useState } from "react";
import { AUTO_DETECT } from "./core";
import { ErrorView } from "./components/ErrorView";
import { TranslationView } from "./components/TranslationView";

type State = { status: "loading" } | { status: "ready"; text: string } | { status: "error"; message: string };

const CLIPBOARD_HINT =
  "Some apps don't share their selection with Raycast. Copy the text instead, then run **Translate Clipboard**.";

export default function Command() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    getSelectedText()
      .then((text) =>
        setState(
          text.trim()
            ? { status: "ready", text }
            : { status: "error", message: "No text is selected in the frontmost app." },
        ),
      )
      .catch(() =>
        setState({
          status: "error",
          message: "Could not read the selected text. Select some text in the frontmost app and try again.",
        }),
      );
  }, []);

  if (state.status === "loading") {
    return <Detail isLoading markdown="" />;
  }
  if (state.status === "error") {
    return (
      <ErrorView
        title="No Selected Text"
        message={`${state.message}\n\n${CLIPBOARD_HINT}`}
        actions={
          <Action
            title="Translate Clipboard"
            icon={Icon.Clipboard}
            onAction={() => launchCommand({ name: "translate-clipboard", type: LaunchType.UserInitiated })}
          />
        }
      />
    );
  }
  return <TranslationView input={state.text} source={AUTO_DETECT} />;
}
