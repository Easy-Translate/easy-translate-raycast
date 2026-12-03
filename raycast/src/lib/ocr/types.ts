export interface OcrResult {
  text: string;
  /** Language tag of the OCR engine, if known. */
  language?: string;
}

export type OcrErrorCode = "no-image" | "no-engine" | "canceled" | "timeout" | "unsupported" | "failed";

export class OcrError extends Error {
  constructor(
    message: string,
    readonly code: OcrErrorCode = "failed",
  ) {
    super(message);
    this.name = "OcrError";
  }
}
