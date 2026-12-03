import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { access, unlink } from "node:fs/promises";
import { OcrError, OcrResult } from "./types";

// Uses Windows PowerShell 5.1 and the built-in Windows.Media.Ocr API.
// The approach follows the Windows support of the ScreenOCR extension
// (https://github.com/raycast/extensions/pull/30884, MIT); the scripts below
// are written from scratch.

const POWERSHELL = join(
  process.env.SystemRoot ?? "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
);

/** Shared helpers: UTF-8 output, JSON result, WinRT await, image saving and OCR. */
const COMMON = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Write-Result($obj) { [Console]::Out.Write(($obj | ConvertTo-Json -Compress)) }
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

function Save-ClipboardImage([string]$path) {
  if ([System.Windows.Forms.Clipboard]::ContainsImage()) {
    $img = [System.Windows.Forms.Clipboard]::GetImage()
    if ($img -ne $null) {
      $img.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
      $img.Dispose()
      return $path
    }
  }
  if ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) {
    foreach ($file in [System.Windows.Forms.Clipboard]::GetFileDropList()) {
      if ($file -match '\.(png|jpe?g|bmp|gif|tiff?)$') { return $file }
    }
  }
  return $null
}

function Invoke-Ocr([string]$path) {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation${"`"}1'
  } | Select-Object -First 1
  function Await($op, [Type]$type) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
    $task.Wait(-1) | Out-Null
    $task.Result
  }
  [void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  [void][Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
  [void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
  [void][Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]
  [void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  [void][Windows.Media.Ocr.OcrResult, Windows.Foundation, ContentType = WindowsRuntime]

  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  if ($engine -eq $null) { Write-Result @{ status = 'no-engine' }; return }

  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
  $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  try {
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $max = [Windows.Media.Ocr.OcrEngine]::MaxImageDimension
    if ($decoder.PixelWidth -gt $max -or $decoder.PixelHeight -gt $max) {
      Write-Result @{ status = 'too-large'; max = $max }; return
    }
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $lines = @($result.Lines | ForEach-Object { $_.Text })
    $text = $lines -join "${"`"}n"
    # A CJK engine misreads Latin text. If the text is mostly Latin and an OCR
    # language for Latin script is installed (English first), read it again.
    # A few CJK letters (under 10%) are usually misread icons. Kana letters
    # only: the engine also outputs ・ and ー for Latin punctuation.
    $cjk = '[ぁ-ゖァ-ヺ一-鿿가-힯]'
    $letters = [regex]::Matches($text, '\p{L}').Count
    $cjkShare = if ($letters -gt 0) { [regex]::Matches($text, $cjk).Count / $letters } else { 1 }
    if ($engine.RecognizerLanguage.LanguageTag -match '^(ja|zh|ko)' -and $cjkShare -lt 0.1) {
      $latin = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Where-Object { $_.LanguageTag -notmatch '^(ja|zh|ko)' })
      $preferred = @($latin | Where-Object { $_.LanguageTag -like 'en*' }) + $latin | Select-Object -First 1
      if ($preferred -ne $null) {
        $latinEngine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($preferred)
        if ($latinEngine -ne $null) {
          $engine = $latinEngine
          $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
          $text = @($result.Lines | ForEach-Object { $_.Text }) -join "${"`"}n"
        }
      }
    }
    Write-Result @{ status = 'ok'; text = $text; language = $engine.RecognizerLanguage.LanguageTag }
  } finally {
    $stream.Dispose()
  }
}
`;

const CLIPBOARD_SCRIPT = String.raw`
${COMMON}
try {
  $path = Save-ClipboardImage $env:EASY_TRANSLATE_LLM_IMAGE
  if ($path -eq $null) { Write-Result @{ status = 'no-image' } } else { Invoke-Ocr $path }
} catch {
  Write-Result @{ status = 'error'; message = $_.Exception.GetBaseException().Message }
}
`;

const FILE_SCRIPT = String.raw`
${COMMON}
try {
  Invoke-Ocr $env:EASY_TRANSLATE_LLM_IMAGE
} catch {
  Write-Result @{ status = 'error'; message = $_.Exception.GetBaseException().Message }
}
`;

/**
 * Opens the Windows screen clipping overlay (same as Win+Shift+S) and waits for
 * the snip to land on the clipboard.
 */
const SCREEN_REGION_SCRIPT = String.raw`
${COMMON}
try {
  Add-Type -Namespace EasyTranslateLlm -Name Native -MemberDefinition '[DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();'
  $timeout = [int]$env:EASY_TRANSLATE_LLM_TIMEOUT
  $toolNames = @('ScreenClippingHost', 'SnippingTool')
  $before = [EasyTranslateLlm.Native]::GetClipboardSequenceNumber()
  $toolsBefore = @(Get-Process -Name $toolNames -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
  Start-Process 'ms-screenclip:'
  $started = Get-Date
  $sawTool = $false
  $done = $false
  while (-not $done) {
    Start-Sleep -Milliseconds 150
    if ([EasyTranslateLlm.Native]::GetClipboardSequenceNumber() -ne $before) {
      $path = $null
      for ($i = 0; $i -lt 20 -and $path -eq $null; $i++) {
        $path = Save-ClipboardImage $env:EASY_TRANSLATE_LLM_IMAGE
        if ($path -eq $null) { Start-Sleep -Milliseconds 100 }
      }
      if ($path -eq $null) { Write-Result @{ status = 'no-image' } } else { Invoke-Ocr $path }
      $done = $true
      continue
    }
    $tools = @(Get-Process -Name $toolNames -ErrorAction SilentlyContinue)
    if ($tools.Count -gt 0) { $sawTool = $true }
    $elapsed = ((Get-Date) - $started).TotalSeconds
    # The overlay process went away without changing the clipboard: canceled.
    # (Only when the process was not already running before we started.)
    if ($sawTool -and $tools.Count -eq 0 -and $toolsBefore.Count -eq 0) {
      Write-Result @{ status = 'canceled' }; $done = $true; continue
    }
    if ($elapsed -gt $timeout) { Write-Result @{ status = 'timeout' }; $done = $true }
  }
} catch {
  Write-Result @{ status = 'error'; message = $_.Exception.GetBaseException().Message }
}
`;

interface ScriptResult {
  status: "ok" | "no-image" | "no-engine" | "too-large" | "canceled" | "timeout" | "error";
  text?: string;
  language?: string;
  message?: string;
  max?: number;
}

function runPowerShell(script: string, env: Record<string, string>, timeoutMs: number): Promise<ScriptResult> {
  return new Promise((resolve, reject) => {
    const encoded = Buffer.from(script, "utf16le").toString("base64");
    const child = spawn(POWERSHELL, ["-NoProfile", "-NonInteractive", "-STA", "-EncodedCommand", encoded], {
      env: { ...process.env, ...env },
      windowsHide: true,
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    const timer = setTimeout(() => {
      child.kill();
      reject(new OcrError("Text recognition timed out."));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new OcrError(`Could not start PowerShell: ${error.message}`));
    });
    child.on("close", () => {
      clearTimeout(timer);
      const output = Buffer.concat(stdout).toString("utf8");
      const start = output.indexOf("{");
      const end = output.lastIndexOf("}");
      if (start === -1 || end < start) {
        const detail = Buffer.concat(stderr).toString("utf8").trim();
        reject(new OcrError(detail ? `PowerShell failed: ${detail.slice(0, 300)}` : "PowerShell returned no result."));
        return;
      }
      try {
        resolve(JSON.parse(output.slice(start, end + 1)) as ScriptResult);
      } catch {
        reject(new OcrError("Could not read the result of text recognition."));
      }
    });
  });
}

function toOcrResult(result: ScriptResult): OcrResult {
  switch (result.status) {
    case "ok":
      return { text: result.text ?? "", language: result.language };
    case "no-image":
      throw new OcrError("The clipboard does not contain an image.", "no-image");
    case "no-engine":
      throw new OcrError(
        "No Windows OCR language is installed. Add a language with OCR support in Settings → Time & language → Language & region.",
        "no-engine",
      );
    case "too-large":
      throw new OcrError(`The image is too large for Windows OCR (max ${result.max ?? "?"} px).`);
    case "canceled":
      throw new OcrError("Screen capture was canceled.", "canceled");
    case "timeout":
      throw new OcrError("Screen capture timed out.", "timeout");
    default:
      throw new OcrError(result.message ? `Text recognition failed: ${result.message}` : "Text recognition failed.");
  }
}

function tempImagePath(): string {
  return join(tmpdir(), `easy-translate-llm-${randomUUID()}.png`);
}

async function withTempImage<T>(fn: (path: string) => Promise<T>): Promise<T> {
  const path = tempImagePath();
  try {
    return await fn(path);
  } finally {
    await unlink(path).catch(() => undefined);
  }
}

export function recognizeClipboardImage(): Promise<OcrResult> {
  return withTempImage(async (path) =>
    toOcrResult(await runPowerShell(CLIPBOARD_SCRIPT, { EASY_TRANSLATE_LLM_IMAGE: path }, 60_000)),
  );
}

export async function recognizeImageFile(path: string): Promise<OcrResult> {
  try {
    await access(path);
  } catch {
    throw new OcrError(`The image file was not found: ${path}`);
  }
  return toOcrResult(await runPowerShell(FILE_SCRIPT, { EASY_TRANSLATE_LLM_IMAGE: path }, 60_000));
}

export function recognizeScreenRegion(timeoutSeconds = 60): Promise<OcrResult> {
  return withTempImage(async (path) =>
    toOcrResult(
      await runPowerShell(
        SCREEN_REGION_SCRIPT,
        { EASY_TRANSLATE_LLM_IMAGE: path, EASY_TRANSLATE_LLM_TIMEOUT: String(timeoutSeconds) },
        (timeoutSeconds + 30) * 1000,
      ),
    ),
  );
}
