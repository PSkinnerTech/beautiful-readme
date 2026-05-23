import { describe, expect, it } from "vitest";
import { buildCreativeBrief } from "../src/creative-brief.js";
import type { ReadmeContext } from "../src/types.js";

const readme: ReadmeContext = {
  path: "/repo/README.md",
  title: "Beautiful README",
  summary: "Create high-quality animated hero assets for GitHub README files.",
  content: [
    "# Beautiful README",
    "",
    "A CLI for creating animated README hero assets.",
    "",
    "```bash",
    "beautiful-readme create --prompt \"premium developer tool\"",
    "```"
  ].join("\n")
};

describe("buildCreativeBrief", () => {
  it("builds an autopilot creative brief from README context and prompt", () => {
    const brief = buildCreativeBrief({
      readme,
      designPrompt: "  premium AI developer tool  "
    });

    expect(brief.project).toMatchObject({
      title: "Beautiful README",
      summary: "Create high-quality animated hero assets for GitHub README files.",
      category: "developer-tool"
    });
    expect(brief.project.audience).toContain("GitHub visitors");
    expect(brief.project.visualNouns).toEqual(
      expect.arrayContaining(["README", "CLI", "GitHub preview"])
    );
    expect(brief.direction.prompt).toBe("premium AI developer tool");
    expect(brief.direction.avoid).toEqual(
      expect.arrayContaining(["tiny text", "generic glows", "busy diagrams"])
    );
    expect(brief.outputs).toMatchObject({
      width: 1200,
      height: 630,
      durationSeconds: 5,
      loop: true
    });
  });

  it("rejects an empty design prompt", () => {
    expect(() =>
      buildCreativeBrief({
        readme,
        designPrompt: "   "
      })
    ).toThrow("The design prompt is empty");
  });
});
