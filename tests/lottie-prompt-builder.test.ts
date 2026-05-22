import { describe, expect, it } from "vitest";
import { buildMotionBrief } from "../src/brief-builder.js";
import { buildLottieCreatorPrompt } from "../src/lottie-prompt-builder.js";

describe("buildLottieCreatorPrompt", () => {
  it("creates an explicit MCP prompt with constraints and expected output path", () => {
    const brief = buildMotionBrief({
      readme: {
        path: "/repo/README.md",
        title: "Beautiful README",
        summary: "Create animated hero assets for GitHub README files.",
        content: "# Beautiful README"
      },
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    const prompt = buildLottieCreatorPrompt(brief);

    expect(prompt).toContain("Create a 1200x630 seamless looping Lottie animation");
    expect(prompt).toContain("Duration: 5 seconds");
    expect(prompt).toContain("Avoid tiny text");
    expect(prompt).toContain("Avoid flashing");
    expect(prompt).toContain(".github/readme/hero.json");
    expect(prompt).toContain("sleek dark-mode animation with terminal energy");
  });
});
