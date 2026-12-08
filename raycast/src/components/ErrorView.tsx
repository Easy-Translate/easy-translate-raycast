import { Action, ActionPanel, Detail, Icon, openExtensionPreferences } from "@raycast/api";
import type { ReactNode } from "react";

export function ErrorView(props: { title: string; message: string; onRetry?: () => void; actions?: ReactNode }) {
  return (
    <Detail
      markdown={`## ${props.title}\n\n${props.message}`}
      actions={
        <ActionPanel>
          {props.actions}
          {props.onRetry ? <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={props.onRetry} /> : null}
          <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
        </ActionPanel>
      }
    />
  );
}
