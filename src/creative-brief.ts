import {
  defaultDurationSeconds,
  defaultHeight,
  defaultWidth
} from "./constants.js";
import type { CreativeBrief, ProjectCategory, ReadmeContext } from "./types.js";

export interface BuildCreativeBriefOptions {
  readme: ReadmeContext;
  designPrompt: string;
}

function inferCategory(content: string): ProjectCategory {
  const normalized = content.toLowerCase();

  if (
    normalized.includes("cli") ||
    normalized.includes("command line") ||
    normalized.includes("developer") ||
    normalized.includes("api") ||
    normalized.includes("sdk")
  ) {
    return "developer-tool";
  }

  if (normalized.includes("library") || normalized.includes("package")) {
    return "library";
  }

  if (normalized.includes("docs") || normalized.includes("documentation")) {
    return "documentation";
  }

  if (normalized.includes("app") || normalized.includes("dashboard")) {
    return "application";
  }

  return "unknown";
}

function inferVisualNouns(readme: ReadmeContext): string[] {
  const normalized = readme.content.toLowerCase();
  const nouns = new Set<string>(["README", "GitHub preview"]);

  if (normalized.includes("cli") || normalized.includes("command")) {
    nouns.add("CLI");
  }

  if (normalized.includes("animation") || normalized.includes("motion")) {
    nouns.add("motion");
  }

  if (normalized.includes("lottie")) {
    nouns.add("Lottie");
  }

  if (normalized.includes("prompt")) {
    nouns.add("prompt");
  }

  return Array.from(nouns);
}

export function buildCreativeBrief(options: BuildCreativeBriefOptions): CreativeBrief {
  const designPrompt = options.designPrompt.trim();

  if (!designPrompt) {
    throw new Error("The design prompt is empty");
  }

  return {
    project: {
      title: options.readme.title,
      summary: options.readme.summary,
      category: inferCategory(options.readme.content),
      audience: ["GitHub visitors", "project maintainers"],
      visualNouns: inferVisualNouns(options.readme)
    },
    direction: {
      prompt: designPrompt,
      tone: ["clear", "polished", "confident"],
      avoid: ["tiny text", "generic glows", "busy diagrams"]
    },
    outputs: {
      width: defaultWidth,
      height: defaultHeight,
      durationSeconds: defaultDurationSeconds,
      loop: true
    }
  };
}
