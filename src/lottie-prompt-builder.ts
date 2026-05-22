import type { MotionBrief } from "./types.js";

export function buildLottieCreatorPrompt(brief: MotionBrief): string {
  const beats = brief.animation.beats.map((beat, index) => `${index + 1}. ${beat}`).join("\n");

  return [
    `Create a ${brief.animation.width}x${brief.animation.height} seamless looping Lottie animation for a GitHub README hero.`,
    "",
    `Project title: ${brief.readme.title}`,
    `Project summary: ${brief.readme.summary}`,
    `Audience: ${brief.readme.audience}`,
    `Design prompt: ${brief.designPrompt}`,
    "",
    `Duration: ${brief.animation.durationSeconds} seconds`,
    `Style: ${brief.animation.style}`,
    "Loop: seamless",
    "",
    "Motion beats:",
    beats,
    "",
    "Constraints:",
    "- Keep the animation readable at GitHub README size.",
    "- Avoid tiny text.",
    "- Avoid flashing.",
    "- Use simple vector forms, polished easing, and a professional developer-tool aesthetic.",
    "- Export Lottie JSON.",
    "",
    `Expected export path: ${brief.outputs.source}`
  ].join("\n");
}
