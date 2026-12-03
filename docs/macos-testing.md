# macOS Test Guide

The macOS code is on the `macos` branch. It has not been tested in Raycast yet.

## Requirements

- Apple Silicon Mac with macOS Tahoe
- Raycast 2
- Xcode 16.3 or later
- Node.js 22.22.2 or later
- An OpenAI-compatible API, such as a cloud service or a local llama-server

## Install

Clone the `macos` branch of this repository, open the `raycast` folder in it, and run:

```bash
npm ci
npm run build
npm run dev
```

`npm run dev` adds the extension to Raycast. Open **Translate** and fill in the preferences. See the [extension README](../raycast/README.md) for API examples.

If the build cannot find Xcode, run this and try again:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

## Checklist

1. `npm run build` succeeds.
2. Raycast shows five commands: Translate, Translate Selected Text, Translate Clipboard, Translate Screen Region and Translation History.
3. Translate: English text is translated into Japanese, and Japanese text into English (default settings).
4. Swap Languages (`⌘⇧S`) translates the result back.
5. Translate Selected Text works in another app.
6. Translate Clipboard works with plain text.
7. Translate Clipboard works with a screenshot copied with `⌃⇧⌘4`.
8. Translate Clipboard works with an image file copied in Finder.
9. Translate Screen Region translates the selected region. macOS asks for the Screen Recording permission the first time.
10. Pressing `Esc` during the selection shows "Screen capture canceled".
11. Translation History lists the translations.

Please also note any language that is recognized badly in images.

## Report

Open an issue with the **macOS test report** form. Never include your API key or private text in logs and screenshots.

To remove the extension afterwards, stop `npm run dev` and uninstall it in the Raycast settings.
