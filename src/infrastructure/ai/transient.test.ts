import { describe, expect, it } from "vitest";
import { isModelUnavailableError, isTransientGeminiError } from "./transient";

describe("isTransientGeminiError", () => {
  it("retries overload, rate limits and server errors", () => {
    expect(isTransientGeminiError({ status: 503 })).toBe(true);
    expect(isTransientGeminiError({ status: 429 })).toBe(true);
    expect(isTransientGeminiError(new Error('{"error":{"code":503,"message":"high demand","status":"UNAVAILABLE"}}'))).toBe(true);
    expect(isTransientGeminiError(new Error("RESOURCE_EXHAUSTED: quota"))).toBe(true);
  });
  it("does not retry permanent errors", () => {
    expect(isTransientGeminiError({ status: 404 })).toBe(false);
    expect(isTransientGeminiError({ status: 400 })).toBe(false);
    expect(isTransientGeminiError(new Error('{"error":{"code":404,"message":"model no longer available"}}'))).toBe(false);
    expect(isTransientGeminiError(null)).toBe(false);
  });
});

describe("isModelUnavailableError", () => {
  it("detects retired or unknown models", () => {
    expect(isModelUnavailableError({ status: 404 })).toBe(true);
    expect(isModelUnavailableError(new Error('{"error":{"code":404,"message":"models/gemini-2.5-flash is no longer available to new users","status":"NOT_FOUND"}}'))).toBe(true);
  });
  it("ignores other errors", () => {
    expect(isModelUnavailableError({ status: 503 })).toBe(false);
    expect(isModelUnavailableError(new Error("invalid argument"))).toBe(false);
  });
});
