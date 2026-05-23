import { describe, expect, it } from "vitest";
import { buildReadmeHeroBlock, patchReadmeContent } from "../src/readme-patcher.js";

describe("buildReadmeHeroBlock", () => {
  it("builds the stable README hero block", () => {
    expect(buildReadmeHeroBlock(".github/readme/hero.gif")).toBe(
      [
        "<!-- beautiful-readme:start -->",
        '<p align="center">',
        '  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />',
        "</p>",
        "<!-- beautiful-readme:end -->"
      ].join("\n")
    );
  });
});

describe("patchReadmeContent", () => {
  it("inserts the block after the first title", () => {
    const result = patchReadmeContent("# Title\n\nBody", ".github/readme/hero.gif");

    expect(result).toBe(
      [
        "# Title",
        "",
        "<!-- beautiful-readme:start -->",
        '<p align="center">',
        '  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />',
        "</p>",
        "<!-- beautiful-readme:end -->",
        "",
        "Body"
      ].join("\n")
    );
  });

  it("inserts the block at the start when no title exists", () => {
    const result = patchReadmeContent("Body only", ".github/readme/hero.gif");

    expect(result.startsWith("<!-- beautiful-readme:start -->")).toBe(true);
    expect(result.endsWith("Body only")).toBe(true);
  });

  it("replaces an existing generated block only", () => {
    const original = [
      "# Title",
      "",
      "<!-- beautiful-readme:start -->",
      "old",
      "<!-- beautiful-readme:end -->",
      "",
      "Body"
    ].join("\n");

    const result = patchReadmeContent(original, ".github/readme/hero.gif");

    expect(result).not.toContain("old");
    expect(result).toContain("Body");
    expect(result.match(/beautiful-readme:start/g)).toHaveLength(1);
  });

  it("throws when markers are malformed", () => {
    expect(() =>
      patchReadmeContent("# Title\n\n<!-- beautiful-readme:start -->\nBody", ".github/readme/hero.gif")
    ).toThrow("Existing README markers are malformed");
  });

  it("throws when duplicate start markers exist", () => {
    const original = [
      "# Title",
      "",
      "<!-- beautiful-readme:start -->",
      "old",
      "<!-- beautiful-readme:start -->",
      "older",
      "<!-- beautiful-readme:end -->",
      "",
      "Body"
    ].join("\n");

    expect(() => patchReadmeContent(original, ".github/readme/hero.gif")).toThrow(
      "Existing README markers are malformed"
    );
  });

  it("throws when duplicate end markers exist", () => {
    const original = [
      "# Title",
      "",
      "<!-- beautiful-readme:start -->",
      "old",
      "<!-- beautiful-readme:end -->",
      "older",
      "<!-- beautiful-readme:end -->",
      "",
      "Body"
    ].join("\n");

    expect(() => patchReadmeContent(original, ".github/readme/hero.gif")).toThrow(
      "Existing README markers are malformed"
    );
  });

  it("throws when the end marker appears before the start marker", () => {
    const original = [
      "# Title",
      "",
      "<!-- beautiful-readme:end -->",
      "old",
      "<!-- beautiful-readme:start -->",
      "",
      "Body"
    ].join("\n");

    expect(() => patchReadmeContent(original, ".github/readme/hero.gif")).toThrow(
      "Existing README markers are malformed"
    );
  });
});
