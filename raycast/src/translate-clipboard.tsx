import { Clipboard, Detail } from "@raycast/api";
import { useEffect, useState } from "react";
import { AUTO_DETECT } from "./core";
import { ErrorView } from "./components/ErrorView";
import { TranslationView } from "./components/TranslationView";

type State = { status: "loading" } | { status: "ready"; text: string } | { status: "error"; message: string };

export default function Command() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setState({ status: "loading" });
    Clipboard.readText()
      .then((text) =>
        setState(
          text?.trim()
            ? { status: "ready", text }
            : { status: "error", message: "The clipboard does not contain text." },
        ),
      )
      .catch(() => setState({ status: "error", message: "Could not read the clipboard." }));
  }, [attempt]);

  if (state.status === "loading") {
    return <Detail isLoading markdown="" />;
  }
  if (state.status === "error") {
    return <ErrorView title="Nothing to Translate" message={state.message} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  return <TranslationView input={state.text} source={AUTO_DETECT} />;
}
