import { describe, expect, it } from "vitest";
import { routeFilePath } from "./routes";

describe("routeFilePath", () => {
  it("includes the (public) route group for public pages", () => {
    expect(routeFilePath("/")).toBe("/[locale]/(public)");
    expect(routeFilePath("/blog")).toBe("/[locale]/(public)/blog");
    expect(routeFilePath("/blog/[slug]")).toBe("/[locale]/(public)/blog/[slug]");
  });
  it("keeps dashboard routes outside any group", () => {
    expect(routeFilePath("/dashboard")).toBe("/[locale]/dashboard");
    expect(routeFilePath("/dashboard/goals")).toBe("/[locale]/dashboard/goals");
  });
  it("does not treat look-alike paths as the blog", () => {
    expect(routeFilePath("/blogger")).toBe("/[locale]/blogger");
  });
});
