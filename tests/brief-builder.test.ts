import { describe, expect, it } from "vitest";
import { buildMotionBrief } from "../src/brief-builder.js";

const readme = {
  path: "/repo/README.md",
  title: "Beautiful README",
  summary: "Create animated hero assets for GitHub README files using Lottie Creator MCP.",
  content: "# Beautiful README\n\nCreate animated hero assets."
};

describe("buildMotionBrief", () => {
  it("builds the MVP motion brief from README context and design prompt", () => {
    const brief = buildMotionBrief({
      readme,
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    expect(brief.readme.title).toBe("Beautiful README");
    expect(brief.readme.summary).toContain("animated hero assets");
    expect(brief.designPrompt).toBe("sleek dark-mode animation with terminal energy");
    expect(brief.animation).toMatchObject({
      width: 1200,
      height: 630,
      durationSeconds: 5,
      loop: "seamless",
      style: "polished developer-tool hero"
    });
    expect(brief.animation.beats).toHaveLength(4);
    expect(brief.outputs.source).toBe(".github/readme/hero.json");
  });

  it("rejects an empty design prompt", () => {
    expect(() => buildMotionBrief({ readme, designPrompt: "   " })).toThrow(
      "The design prompt is empty"
    );
  });
});
