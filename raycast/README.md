# Easy Translate LLM

Translate text with the LLM of your choice. Connect any OpenAI-compatible API, a cloud service or a server on your own computer, and translate typed text, selected text, the clipboard or a region of the screen.

## Commands

| Command                 | What it does                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Translate               | Type or paste text, choose the languages and translate it.                                    |
| Translate Selected Text | Translates the text selected in the frontmost app.                                            |
| Translate Clipboard     | Translates the clipboard text. If the clipboard holds an image, its text is recognized first. |
| Translate Screen Region | Select a region of the screen to recognize and translate its text.                            |
| Translation History     | Browse, copy, edit and delete past translations.                                              |

## Setup

The extension needs an API that supports OpenAI-style Chat Completions with streaming. Fill in these preferences:

| Preference        | Value                                                                |
| ----------------- | -------------------------------------------------------------------- |
| API Base URL      | The base URL of the API, including the version path such as `/v1`.   |
| API Key           | The key for the API. Leave it empty if the server does not need one. |
| Model             | The model ID, exactly as the API expects it.                         |
| Additional Prompt | Optional instructions, for example `Use a polite tone.`              |

Examples of API Base URLs:

| Service              | API Base URL                   |
| -------------------- | ------------------------------ |
| OpenAI               | `https://api.openai.com/v1`    |
| Anthropic            | `https://api.anthropic.com/v1` |
| OpenRouter           | `https://openrouter.ai/api/v1` |
| llama-server (local) | `http://localhost:8080/v1`     |

If you get a 404 error, check the version path in the API Base URL and the model ID.

## Languages

- The source language is detected automatically. If the detection is wrong, which can happen with a single word, choose the language in the **From** dropdown.
- The target language you choose is remembered. **Default Target Language** is used until you choose one.
- If the detected language is the same as the target language, the text is translated into the **Secondary Language**. With the default settings, Japanese is translated into English and everything else into Japanese. Set it to **None** to turn this off.

Supported languages: Japanese, English, Chinese (Simplified and Traditional), Korean, French, German, Spanish, Portuguese, Italian, Russian, Vietnamese, Thai, Indonesian and Arabic.

## Shortcuts in the Result View

| Action                 | Windows            |
| ---------------------- | ------------------ |
| Copy Translation       | `Enter`            |
| Paste to Active App    | `Ctrl` `Enter`     |
| Swap Languages         | `Ctrl` `Shift` `S` |
| Change Target Language | `Ctrl` `L`         |
| Edit Input             | `Ctrl` `E`         |
| Retranslate            | `Ctrl` `R`         |

**Swap Languages** uses the translation as the new input and translates it back.

## Text Recognition

Text in images is recognized on your device.

Windows can only recognize languages whose OCR component is installed. To add one:

1. Open **Settings → Time & language → Language & region**.
2. Select **Add a language** and choose the language you want to read.
3. Make sure **Optical character recognition** is installed under the language's **Language options**.

The first OCR-capable language in your Windows language list is used. If that language is Japanese, Chinese or Korean, also install English: images that contain only Latin text are then read again with it, which is more accurate.

Translate Screen Region uses the Windows screen snipping overlay, so the snip replaces the clipboard content.

## Privacy

- Text is sent only to the API you configure. Images are not sent.
- The history is stored locally in Raycast and keeps the latest 100 translations. Turn off **Save History** to stop saving new ones.
