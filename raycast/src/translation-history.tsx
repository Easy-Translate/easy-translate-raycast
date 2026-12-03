import { Action, ActionPanel, Alert, confirmAlert, Icon, Keyboard, List, showToast, Toast } from "@raycast/api";
import { useEffect, useState } from "react";
import { getLanguageName } from "./core";
import { TranslateForm } from "./components/TranslateForm";
import { describeSource, summarize, toDisplayMarkdown } from "./lib/format";
import { clearHistory, deleteHistoryEntry, HistoryEntry, loadHistory } from "./lib/history";
import { getSettings } from "./lib/settings";

function detailMarkdown(entry: HistoryEntry): string {
  return `${toDisplayMarkdown(entry.translation)}\n\n---\n\n${toDisplayMarkdown(entry.input)}`;
}

export default function Command() {
  const [entries, setEntries] = useState<HistoryEntry[]>();
  const saveHistory = getSettings().saveHistory;

  useEffect(() => {
    loadHistory().then(setEntries);
  }, []);

  const remove = async (entry: HistoryEntry) => {
    setEntries(await deleteHistoryEntry(entry.id));
    await showToast({ style: Toast.Style.Success, title: "Deleted from history" });
  };

  const clearAll = async () => {
    const confirmed = await confirmAlert({
      title: "Clear all history?",
      message: "All saved translations will be deleted. This cannot be undone.",
      icon: Icon.Trash,
      primaryAction: { title: "Clear All", style: Alert.ActionStyle.Destructive },
    });
    if (!confirmed) {
      return;
    }
    await clearHistory();
    setEntries([]);
    await showToast({ style: Toast.Style.Success, title: "History cleared" });
  };

  return (
    <List
      isLoading={entries === undefined}
      isShowingDetail={(entries?.length ?? 0) > 0}
      searchBarPlaceholder="Search history"
    >
      <List.EmptyView
        icon={Icon.Clock}
        title="No translations yet"
        description={saveHistory ? "Translations will appear here." : "Save History is turned off in the preferences."}
      />
      {entries?.map((entry) => {
        const date = new Date(entry.createdAt);
        return (
          <List.Item
            key={entry.id}
            title={summarize(entry.input)}
            keywords={[entry.translation]}
            accessories={[{ date, tooltip: date.toLocaleString() }]}
            detail={
              <List.Item.Detail
                markdown={detailMarkdown(entry)}
                metadata={
                  <List.Item.Detail.Metadata>
                    <List.Item.Detail.Metadata.Label
                      title="From"
                      text={describeSource(entry.source, entry.sourceDetected)}
                    />
                    <List.Item.Detail.Metadata.Label title="To" text={getLanguageName(entry.target)} />
                    <List.Item.Detail.Metadata.Label title="Model" text={entry.model} />
                    <List.Item.Detail.Metadata.Label title="Date" text={date.toLocaleString()} />
                  </List.Item.Detail.Metadata>
                }
              />
            }
            actions={
              <ActionPanel>
                <ActionPanel.Section>
                  <Action.CopyToClipboard title="Copy Translation" content={entry.translation} />
                  <Action.CopyToClipboard
                    title="Copy Input"
                    content={entry.input}
                    shortcut={Keyboard.Shortcut.Common.Copy}
                  />
                  <Action.Push
                    title="Edit Input"
                    icon={Icon.Pencil}
                    shortcut={Keyboard.Shortcut.Common.Edit}
                    target={
                      <TranslateForm
                        initialText={entry.input}
                        initialSource={entry.sourceDetected || !entry.source ? "auto" : entry.source}
                        initialTarget={entry.target}
                      />
                    }
                  />
                </ActionPanel.Section>
                <ActionPanel.Section>
                  <Action
                    title="Delete Entry"
                    icon={Icon.Trash}
                    style={Action.Style.Destructive}
                    shortcut={Keyboard.Shortcut.Common.Remove}
                    onAction={() => remove(entry)}
                  />
                  <Action
                    title="Clear All History"
                    icon={Icon.Trash}
                    style={Action.Style.Destructive}
                    shortcut={Keyboard.Shortcut.Common.RemoveAll}
                    onAction={clearAll}
                  />
                </ActionPanel.Section>
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}
