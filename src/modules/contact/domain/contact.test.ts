import { describe, expect, it } from "vitest";
import { contactMessageInputSchema, isLikelySpam } from "./contact";

const valid = { subject: "Collaboration", message: "Hello, I would like to connect.", website: "", renderedAt: 0 };

describe("contact", () => {
  it("validates input", () => {
    expect(contactMessageInputSchema.safeParse(valid).success).toBe(true);
    expect(contactMessageInputSchema.safeParse({ ...valid, subject: "  " }).success).toBe(false);
    expect(contactMessageInputSchema.safeParse({ ...valid, message: "short" }).success).toBe(false);
  });
  it("is anonymous: name and email are not collected", () => {
    const parsed = contactMessageInputSchema.parse({ ...valid, name: "Ana", email: "ana@example.com" });
    expect(parsed).not.toHaveProperty("name");
    expect(parsed).not.toHaveProperty("email");
  });
  it("detects honeypot, speed and link spam", () => {
    const parsed = contactMessageInputSchema.parse(valid);
    expect(isLikelySpam(parsed, 10_000)).toBe(false);
    expect(isLikelySpam({ ...parsed, renderedAt: 9_000 }, 10_000)).toBe(true);
    expect(isLikelySpam({ ...parsed, website: "x" } as typeof parsed, 10_000)).toBe(true);
    expect(isLikelySpam({ ...parsed, message: "http:// http:// http:// http://" }, 10_000)).toBe(true);
  });
});
