import { describe, expect, it } from "vitest";
import { selectGenerationRoute } from "../src/route-selector.js";
import type { CreativeBrief } from "../src/types.js";

const baseBrief: CreativeBrief = {
  project: {
    title: "Beautiful README",
    summary: "Create animated README hero assets.",
    category: "developer-tool",
    audience: ["GitHub visitors", "project maintainers"],
    visualNouns: ["README", "CLI", "GitHub preview"]
  },
  direction: {
    prompt: "premium developer tool",
    tone: ["clear", "polished", "confident"],
    avoid: ["tiny text", "generic glows", "busy diagrams"]
  },
  outputs: {
    width: 1200,
    height: 630,
    durationSeconds: 5,
    loop: true
  }
};

describe("selectGenerationRoute", () => {
  it("selects the deterministic recipe route for auto by default", () => {
    const selection = selectGenerationRoute({
      requestedRoute: "auto",
      creativeBrief: baseBrief
    });

    expect(selection).toMatchObject({
      requestedRoute: "auto",
      resolvedRoute: "recipe",
      recipeId: "terminal-craft",
      requiresManualStep: false
    });
    expect(selection.reason).toContain("maximum autonomy");
  });

  it("defaults omitted requested routes to auto", () => {
    const selection = selectGenerationRoute({
      creativeBrief: baseBrief
    });

    expect(selection).toMatchObject({
      requestedRoute: "auto",
      resolvedRoute: "recipe",
      recipeId: "terminal-craft",
      requiresManualStep: false
    });
  });

  it("selects the transformation recipe for non-CLI projects", () => {
    const selection = selectGenerationRoute({
      requestedRoute: "recipe",
      creativeBrief: {
        ...baseBrief,
        project: {
          ...baseBrief.project,
          visualNouns: ["README", "GitHub preview"]
        }
      }
    });

    expect(selection.recipeId).toBe("transformation");
  });

  it("keeps Creator as an explicit manual route", () => {
    const selection = selectGenerationRoute({
      requestedRoute: "creator",
      creativeBrief: baseBrief
    });

    expect(selection).toMatchObject({
      requestedRoute: "creator",
      resolvedRoute: "creator",
      requiresManualStep: true
    });
  });

  it("selects AI video when the provider route is configured", () => {
    const selection = selectGenerationRoute({
      requestedRoute: "ai-video",
      creativeBrief: baseBrief,
      capabilities: { aiVideo: true }
    });

    expect(selection).toMatchObject({
      resolvedRoute: "ai-video",
      requiresManualStep: false
    });
  });

  it("rejects AI video when the provider route is not configured", () => {
    expect(() =>
      selectGenerationRoute({
        requestedRoute: "ai-video",
        creativeBrief: baseBrief
      })
    ).toThrow("The AI video route is not configured");
  });
});
