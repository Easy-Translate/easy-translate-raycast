import { Keyboard } from "@raycast/api";

// Defined per platform because "cmd" is ignored on Windows.
export const SWAP_LANGUAGES: Keyboard.Shortcut = {
  macOS: { modifiers: ["cmd", "shift"], key: "s" },
  Windows: { modifiers: ["ctrl", "shift"], key: "s" },
};

export const CHANGE_TARGET_LANGUAGE: Keyboard.Shortcut = {
  macOS: { modifiers: ["cmd"], key: "l" },
  Windows: { modifiers: ["ctrl"], key: "l" },
};
