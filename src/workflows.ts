import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  briefPath,
  contactSheetPath,
  defaultDurationSeconds,
  defaultGifPath,
  defaultHeight,
  defaultMaxGifBytes,
  defaultPosterPath,
  defaultSourcePath,
  defaultWidth,
  outputDir,
  promptPath,
  qualityReportPath,
  storyboardPath
} from "./constants.js";
import { buildMotionBrief } from "./brief-builder.js";
import { buildCreativeBrief } from "./creative-brief.js";
import { buildLottieCreatorPrompt } from "./lottie-prompt-builder.js";
import { writeContactSheet } from "./contact-sheet.js";
import { patchReadmeContent } from "./readme-patcher.js";
import { evaluateQualityReport, writeQualityReport } from "./quality-report.js";
import { readReadmeContext } from "./readme-reader.js";
import { renderRecipeSource } from "./recipe-renderer.js";
import { renderReadmeAssets } from "./renderer.js";
import { selectGenerationRoute } from "./route-selector.js";
import type { RequestedGenerationRoute, RouteSelection } from "./types.js";

export interface BriefProjectOptions {
  cwd: string;
  designPrompt: string;
}

export interface CreateProjectOptions extends BriefProjectOptions {
  route?: RequestedGenerationRoute;
  maxGifBytes?: number;
  // Review artifacts are always written; this flag is reserved for CLI/API symmetry.
  review?: boolean;
  force?: boolean;
}

export interface BriefProjectResult {
  briefPath: string;
  promptPath: string;
}

export interface AgentHandoffPayload {
  mode: "handoff";
  nextStep: "lottie_creator_mcp";
  projectRoot: string;
  briefPath: string;
  promptPath: string;
  expectedExportPath: string;
  route: RouteSelection;
}

export interface FinalizeProjectOptions {
  cwd: string;
  sourcePath: string;
}

export interface FinalizeProjectResult {
  gifPath: string;
  posterPath: string;
  qualityReportPath: string;
  contactSheetPath: string;
  readmePath: string;
}

export interface AutopilotCreateResult {
  mode: "autopilot";
  route: RouteSelection;
  sourcePath: string;
  storyboardPath: string;
  gifPath: string;
  posterPath: string;
  qualityReportPath: string;
  contactSheetPath: string;
  readmePath: string;
}

export type CreateProjectResult = AgentHandoffPayload | AutopilotCreateResult;

const generationRoutes = ["auto", "recipe", "creator", "ai-video"] as const;

function assertGenerationRoute(route: unknown): asserts route is RequestedGenerationRoute {
  if (
    typeof route !== "string" ||
    !generationRoutes.includes(route as RequestedGenerationRoute)
  ) {
    throw new Error(`Unknown generation route: ${String(route)}`);
  }
}

export async function briefProject(options: BriefProjectOptions): Promise<BriefProjectResult> {
  const cwd = resolve(options.cwd);
  const readme = await readReadmeContext({ cwd });
  const brief = buildMotionBrief({ readme, designPrompt: options.designPrompt });
  const prompt = buildLottieCreatorPrompt(brief);
  const absoluteOutputDir = join(cwd, outputDir);
  const absoluteBriefPath = join(cwd, briefPath);
  const absolutePromptPath = join(cwd, promptPath);

  await mkdir(absoluteOutputDir, { recursive: true });
  await writeFile(absoluteBriefPath, `${JSON.stringify(brief, null, 2)}\n`);
  await writeFile(absolutePromptPath, `${prompt}\n`);

  return {
    briefPath: absoluteBriefPath,
    promptPath: absolutePromptPath
  };
}

export async function createProject(options: CreateProjectOptions): Promise<CreateProjectResult> {
  const cwd = resolve(options.cwd);
  const requestedRoute = options.route ?? "auto";
  assertGenerationRoute(requestedRoute);

  await briefProject({ cwd, designPrompt: options.designPrompt });

  const readme = await readReadmeContext({ cwd });
  const creativeBrief = buildCreativeBrief({
    readme,
    designPrompt: options.designPrompt
  });
  const route = selectGenerationRoute({
    requestedRoute,
    creativeBrief,
    capabilities: requestedRoute === "ai-video" ? { aiVideo: true } : undefined
  });

  if (route.resolvedRoute === "creator") {
    return {
      mode: "handoff",
      nextStep: "lottie_creator_mcp",
      projectRoot: cwd,
      briefPath,
      promptPath,
      expectedExportPath: defaultSourcePath,
      route
    };
  }

  if (route.resolvedRoute === "ai-video") {
    throw new Error("The AI video route is not implemented yet");
  }

  const absoluteSourcePath = join(cwd, defaultSourcePath);
  const absoluteStoryboardPath = join(cwd, storyboardPath);
  const absoluteGifPath = join(cwd, defaultGifPath);
  const absolutePosterPath = join(cwd, defaultPosterPath);
  const absoluteQualityReportPath = join(cwd, qualityReportPath);
  const absoluteContactSheetPath = join(cwd, contactSheetPath);

  await renderRecipeSource({
    creativeBrief,
    routeSelection: route,
    sourcePath: absoluteSourcePath,
    storyboardPath: absoluteStoryboardPath
  });

  await renderReadmeAssets({
    sourcePath: absoluteSourcePath,
    gifPath: absoluteGifPath,
    posterPath: absolutePosterPath,
    width: defaultWidth,
    height: defaultHeight,
    durationSeconds: defaultDurationSeconds
  });

  const report = await evaluateQualityReport({
    route,
    sourcePath: absoluteSourcePath,
    gifPath: absoluteGifPath,
    posterPath: absolutePosterPath,
    contactSheetPath: absoluteContactSheetPath,
    expectedWidth: defaultWidth,
    expectedHeight: defaultHeight,
    maxGifBytes: options.maxGifBytes ?? defaultMaxGifBytes
  });
  await writeQualityReport(absoluteQualityReportPath, report);
  await writeContactSheet({
    posterPath: absolutePosterPath,
    contactSheetPath: absoluteContactSheetPath,
    report
  });

  if (!report.summary.passed && options.force !== true) {
    throw new Error("The generated README animation failed hard quality gates");
  }

  const currentReadme = await readFile(readme.path, "utf8");
  const patchedReadme = patchReadmeContent(currentReadme, defaultGifPath);
  await writeFile(readme.path, `${patchedReadme}\n`);

  return {
    mode: "autopilot",
    route,
    sourcePath: absoluteSourcePath,
    storyboardPath: absoluteStoryboardPath,
    gifPath: absoluteGifPath,
    posterPath: absolutePosterPath,
    qualityReportPath: absoluteQualityReportPath,
    contactSheetPath: absoluteContactSheetPath,
    readmePath: readme.path
  };
}

export async function finalizeProject(
  options: FinalizeProjectOptions
): Promise<FinalizeProjectResult> {
  const cwd = resolve(options.cwd);
  const sourcePath = resolve(cwd, options.sourcePath);
  const gifPath = join(cwd, defaultGifPath);
  const posterPath = join(cwd, defaultPosterPath);
  const readme = await readReadmeContext({ cwd });
  const currentReadme = await readFile(readme.path, "utf8");
  const patchedReadme = patchReadmeContent(currentReadme, defaultGifPath);

  await renderReadmeAssets({
    sourcePath,
    gifPath,
    posterPath,
    width: defaultWidth,
    height: defaultHeight,
    durationSeconds: defaultDurationSeconds
  });

  const route: RouteSelection = {
    requestedRoute: "creator",
    resolvedRoute: "creator",
    reason: "Finalized from an externally authored Lottie source.",
    requiresManualStep: true
  };
  const absoluteQualityReportPath = join(cwd, qualityReportPath);
  const absoluteContactSheetPath = join(cwd, contactSheetPath);
  const report = await evaluateQualityReport({
    route,
    sourcePath,
    gifPath,
    posterPath,
    contactSheetPath: absoluteContactSheetPath,
    expectedWidth: defaultWidth,
    expectedHeight: defaultHeight,
    maxGifBytes: defaultMaxGifBytes
  });
  await writeQualityReport(absoluteQualityReportPath, report);
  await writeContactSheet({
    posterPath,
    contactSheetPath: absoluteContactSheetPath,
    report
  });

  if (!report.summary.passed) {
    throw new Error("The finalized README animation failed hard quality gates");
  }

  await writeFile(readme.path, `${patchedReadme}\n`);

  return {
    gifPath,
    posterPath,
    qualityReportPath: absoluteQualityReportPath,
    contactSheetPath: absoluteContactSheetPath,
    readmePath: readme.path
  };
}
