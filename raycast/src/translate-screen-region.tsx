import { closeMainWindow, launchCommand, LaunchType, showHUD } from "@raycast/api";
import { OcrError, recognizeScreenRegion } from "./lib/ocr";

// A no-view command: Raycast's window is hidden so it does not appear in the
// capture, then the "translate" command is opened with the recognized text.
export default async function Command() {
  await closeMainWindow();
  try {
    const { text } = await recognizeScreenRegion();
    if (!text.trim()) {
      await showHUD("No text found in the selected region");
      return;
    }
    await launchCommand({ name: "translate", type: LaunchType.UserInitiated, context: { text } });
  } catch (error) {
    if (error instanceof OcrError && error.code === "canceled") {
      await showHUD("Screen capture canceled");
      return;
    }
    await showHUD(error instanceof Error ? error.message : "Text recognition failed");
  }
}
