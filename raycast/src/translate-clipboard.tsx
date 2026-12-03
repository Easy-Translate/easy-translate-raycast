import { Clipboard, Detail } from "@raycast/api";
import { fileURLToPath } from "node:url";
import { useEffect, useState } from "react";
import { AUTO_DETECT } from "./core";
import { ErrorView } from "./components/ErrorView";
import { TranslationView } from "./components/TranslationView";
import { isImagePath, OcrError, recognizeClipboardImage, recognizeImageFile } from "./lib/ocr";

type State =
  | { status: "loading"; message: string }
  | { status: "ready"; text: string }
  | { status: "error"; title: string; message: string };

function toPath(file: string): string {
  return file.startsWith("file://") ? fileURLToPath(file) : file;
}

async function readClipboardText(onOcr: () => void): Promise<string> {
  const content = await Clipboard.read();
  if (content.file) {
    const path = toPath(content.file);
    if (isImagePath(path)) {
      onOcr();
      return (await recognizeImageFile(path)).text;
    }
  }
  if (content.text.trim() && !content.file) {
    return content.text;
  }
  // No usable text: the clipboard may hold a bitmap (e.g. a Win+Shift+S snip).
  onOcr();
  return (await recognizeClipboardImage()).text;
}

export default function Command() {
  const [state, setState] = useState<State>({ status: "loading", message: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setState({ status: "loading", message: "" });
    readClipboardText(() => setState({ status: "loading", message: "_Recognizing text in the image…_" }))
      .then((text) =>
        setState(
          text.trim()
            ? { status: "ready", text }
            : { status: "error", title: "No Text Found", message: "No text was found in the clipboard." },
        ),
      )
      .catch((error: unknown) => {
        if (error instanceof OcrError && error.code === "no-image") {
          setState({
            status: "error",
            title: "Nothing to Translate",
            message: "The clipboard contains neither text nor an image.",
          });
          return;
        }
        setState({
          status: "error",
          title: "Text Recognition Failed",
          message: error instanceof Error ? error.message : String(error),
        });
      });
  }, [attempt]);

  if (state.status === "loading") {
    return <Detail isLoading markdown={state.message} />;
  }
  if (state.status === "error") {
    return <ErrorView title={state.title} message={state.message} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  return <TranslationView input={state.text} source={AUTO_DETECT} />;
}
