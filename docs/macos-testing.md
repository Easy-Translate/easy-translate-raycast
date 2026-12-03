# macOS Test Guide

The extension has not been run on macOS yet. Thank you for trying it.

## Requirements

- Apple Silicon Mac with macOS Tahoe
- Raycast 2
- Node.js 22.22.2 or later
- An OpenAI-compatible API, such as a cloud service or a local llama-server

## Install

Clone this repository, open the `raycast` folder in it, and run:

```bash
npm ci
npm run build
npm run dev
```

`npm run dev` adds the extension to Raycast. Open **Translate** and fill in the preferences. See the [extension README](../raycast/README.md) for API examples.

## Checklist

1. `npm run build` succeeds.
2. Raycast shows four commands: Translate, Translate Selected Text, Translate Clipboard and Translation History.
3. Translate: English text is translated into Japanese, and Japanese text into English (default settings).
4. The translation appears gradually while it is generated.
5. Swap Languages (`⌘⇧S`) translates the result back.
6. Change Target Language (`⌘L`) translates into the chosen language.
7. Paste to Active App (`⌘↵`) pastes the translation into the previous app.
8. Translate Selected Text works in another app.
9. Translate Clipboard translates copied text.
10. Translation History lists the translations, and Edit Input (`⌘E`) opens one in the form.

## Report

Open an issue with the **macOS test report** form. Never include your API key or private text in logs and screenshots.

To remove the extension afterwards, stop `npm run dev` and uninstall it in the Raycast settings.
