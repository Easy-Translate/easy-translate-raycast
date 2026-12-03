export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ApiSettings {
  /** e.g. `https://api.openai.com/v1` */
  baseUrl: string;
  /** May be empty for servers that do not require a key. */
  apiKey?: string;
  model: string;
}

export interface StreamOptions extends ApiSettings {
  messages: ChatMessage[];
  signal?: AbortSignal;
  /** Called with each new piece of text as it arrives. */
  onDelta: (delta: string) => void;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Builds the Chat Completions URL from the API Base URL. A bare origin such as
 * `https://api.anthropic.com` gets `/v1`, which every common OpenAI-compatible
 * server (OpenAI, Anthropic, llama-server, Ollama) uses.
 */
export function chatCompletionsUrl(baseUrl: string): string {
  let trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) {
    return trimmed;
  }
  try {
    if (new URL(trimmed).pathname.replace(/\/+$/, "") === "") {
      trimmed = `${trimmed}/v1`;
    }
  } catch {
    // Not a valid URL; let fetch report it.
  }
  return `${trimmed}/chat/completions`;
}

interface ChunkChoice {
  delta?: { content?: string | null };
  message?: { content?: string | null };
}

interface ChunkBody {
  choices?: ChunkChoice[];
  error?: { message?: string } | string;
}

function errorMessageFrom(body: unknown): string | undefined {
  if (!body || typeof body !== "object") {
    return undefined;
  }
  const record = body as { error?: unknown; message?: unknown; detail?: unknown };
  if (typeof record.error === "string") {
    return record.error;
  }
  if (record.error && typeof record.error === "object") {
    const message = (record.error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }
  if (typeof record.message === "string") {
    return record.message;
  }
  if (typeof record.detail === "string") {
    return record.detail;
  }
  return undefined;
}

async function readErrorResponse(response: Response, url: string): Promise<ApiError> {
  const text = await response.text().catch(() => "");
  let message: string | undefined;
  try {
    message = errorMessageFrom(JSON.parse(text));
  } catch {
    message = text.trim().slice(0, 500) || undefined;
  }
  message ??= `Request failed with status ${response.status}`;
  if (response.status === 404) {
    message += ` — requested ${url}. Check that the API Base URL includes the version path (e.g. /v1) and that the model name is correct.`;
  }
  return new ApiError(message, response.status);
}

function handleChunk(body: ChunkBody, onDelta: (delta: string) => void) {
  const error = errorMessageFrom(body);
  if (body.error && error) {
    throw new ApiError(error);
  }
  const choice = body.choices?.[0];
  const content = choice?.delta?.content ?? choice?.message?.content;
  if (content) {
    onDelta(content);
  }
}

/**
 * Calls an OpenAI-compatible Chat Completions API with `stream: true` and
 * reports the generated text through `onDelta`.
 *
 * `temperature` and `top_p` are intentionally not sent: some compatible
 * endpoints (e.g. Anthropic's) reject values other than their defaults.
 */
export async function streamChatCompletion(options: StreamOptions): Promise<void> {
  const { baseUrl, apiKey, model, messages, signal, onDelta } = options;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const url = chatCompletionsUrl(baseUrl);
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ model, messages, stream: true }),
    signal,
  });

  if (!response.ok) {
    throw await readErrorResponse(response, url);
  }

  // Some servers ignore `stream: true` and answer with a single JSON body.
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    handleChunk((await response.json()) as ChunkBody, onDelta);
    return;
  }

  if (!response.body) {
    throw new ApiError("The API returned an empty response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processLine = (rawLine: string): boolean => {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) {
      return false;
    }
    const data = line.slice(5).trim();
    if (data === "[DONE]") {
      return true;
    }
    if (!data) {
      return false;
    }
    let parsed: ChunkBody;
    try {
      parsed = JSON.parse(data) as ChunkBody;
    } catch {
      return false;
    }
    handleChunk(parsed, onDelta);
    return false;
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (processLine(line)) {
        await reader.cancel().catch(() => undefined);
        return;
      }
    }
  }
  buffer += decoder.decode();
  if (buffer) {
    processLine(buffer);
  }
}
