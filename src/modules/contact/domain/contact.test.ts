import { describe, expect, it } from "vitest";
import { contactMessageInputSchema, isLikelySpam } from "./contact";

const valid = { name: "Ana", email: "ana@example.com", subject: "", message: "Hello, I would like to connect.", website: "", renderedAt: 0 };

describe("contact", () => {
  it("validates input", () => {
    expect(contactMessageInputSchema.safeParse(valid).success).toBe(true);
    expect(contactMessageInputSchema.safeParse({ ...valid, email: "nope" }).success).toBe(false);
  });
  it("detects honeypot, speed and link spam", () => {
    const parsed = contactMessageInputSchema.parse(valid);
    expect(isLikelySpam(parsed, 10_000)).toBe(false);
    expect(isLikelySpam({ ...parsed, renderedAt: 9_000 }, 10_000)).toBe(true);
    expect(isLikelySpam({ ...parsed, website: "x" } as typeof parsed, 10_000)).toBe(true);
    expect(isLikelySpam({ ...parsed, message: "http:// http:// http:// http://" }, 10_000)).toBe(true);
  });
});
