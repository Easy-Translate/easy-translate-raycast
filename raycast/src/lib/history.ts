import { LocalStorage } from "@raycast/api";
import { isLanguageCode, LanguageCode } from "../core";

export interface HistoryEntry {
  id: string;
  input: string;
  translation: string;
  /** Source language (detected or chosen). `undefined` if detection failed. */
  source?: LanguageCode;
  sourceDetected: boolean;
  target: LanguageCode;
  model: string;
  /** ISO 8601 date string. */
  createdAt: string;
}

const HISTORY_KEY = "history";
export const HISTORY_LIMIT = 100;

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== "object") {
    return false;
  }
  const entry = value as Partial<HistoryEntry>;
  return (
    typeof entry.id === "string" &&
    typeof entry.input === "string" &&
    typeof entry.translation === "string" &&
    isLanguageCode(entry.target) &&
    typeof entry.createdAt === "string"
  );
}

/** Newest first. */
export async function loadHistory(): Promise<HistoryEntry[]> {
  const raw = await LocalStorage.getItem<string>(HISTORY_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isHistoryEntry) : [];
  } catch {
    return [];
  }
}

async function saveHistory(entries: HistoryEntry[]): Promise<void> {
  await LocalStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
}

export async function addHistoryEntry(entry: Omit<HistoryEntry, "id" | "createdAt">): Promise<void> {
  const entries = await loadHistory();
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await saveHistory([{ ...entry, id, createdAt: new Date().toISOString() }, ...entries]);
}

export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  const entries = (await loadHistory()).filter((entry) => entry.id !== id);
  await saveHistory(entries);
  return entries;
}

export async function clearHistory(): Promise<void> {
  await LocalStorage.removeItem(HISTORY_KEY);
}
