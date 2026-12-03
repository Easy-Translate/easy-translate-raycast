import { LaunchProps } from "@raycast/api";
import { TranslateForm } from "./components/TranslateForm";

export default function Command(props: LaunchProps) {
  return <TranslateForm initialText={props.fallbackText} />;
}
