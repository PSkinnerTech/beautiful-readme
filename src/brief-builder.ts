import {
  defaultDurationSeconds,
  defaultGifPath,
  defaultHeight,
  defaultPosterPath,
  defaultSourcePath,
  defaultWidth
} from "./constants.js";
import type { MotionBrief, ReadmeContext } from "./types.js";

export interface BuildMotionBriefOptions {
  readme: ReadmeContext;
  designPrompt: string;
}

export function buildMotionBrief(options: BuildMotionBriefOptions): MotionBrief {
  const designPrompt = options.designPrompt.trim();

  if (!designPrompt) {
    throw new Error("The design prompt is empty");
  }

  return {
    readme: {
      title: options.readme.title,
      summary: options.readme.summary,
      audience: "GitHub visitors and project maintainers"
    },
    designPrompt,
    animation: {
      width: defaultWidth,
      height: defaultHeight,
      durationSeconds: defaultDurationSeconds,
      loop: "seamless",
      style: "polished developer-tool hero",
      beats: [
        "README context is scanned",
        "design prompt becomes a motion plan",
        "animated hero asset is generated",
        "README preview resolves"
      ]
    },
    constraints: {
      readableAtSmallSize: true,
      avoidTinyText: true,
      avoidFlashing: true,
      githubReadmeSafe: true
    },
    outputs: {
      source: defaultSourcePath,
      gif: defaultGifPath,
      poster: defaultPosterPath
    }
  };
}
