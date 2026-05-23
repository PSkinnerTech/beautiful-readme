import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  briefPath,
  defaultDurationSeconds,
  defaultGifPath,
  defaultHeight,
  defaultPosterPath,
  defaultSourcePath,
  defaultWidth,
  outputDir,
  promptPath
} from "./constants.js";
import { buildMotionBrief } from "./brief-builder.js";
import { buildLottieCreatorPrompt } from "./lottie-prompt-builder.js";
import { patchReadmeContent } from "./readme-patcher.js";
import { readReadmeContext } from "./readme-reader.js";
import { renderReadmeAssets } from "./renderer.js";

export interface BriefProjectOptions {
  cwd: string;
  designPrompt: string;
}

export interface BriefProjectResult {
  briefPath: string;
  promptPath: string;
}

export interface AgentHandoffPayload {
  nextStep: "lottie_creator_mcp";
  briefPath: string;
  promptPath: string;
  expectedExportPath: string;
}

export interface FinalizeProjectOptions {
  cwd: string;
  sourcePath: string;
}

export interface FinalizeProjectResult {
  gifPath: string;
  posterPath: string;
  readmePath: string;
}

export async function briefProject(options: BriefProjectOptions): Promise<BriefProjectResult> {
  const readme = await readReadmeContext({ cwd: options.cwd });
  const brief = buildMotionBrief({ readme, designPrompt: options.designPrompt });
  const prompt = buildLottieCreatorPrompt(brief);
  const absoluteOutputDir = join(options.cwd, outputDir);
  const absoluteBriefPath = join(options.cwd, briefPath);
  const absolutePromptPath = join(options.cwd, promptPath);

  await mkdir(absoluteOutputDir, { recursive: true });
  await writeFile(absoluteBriefPath, `${JSON.stringify(brief, null, 2)}\n`);
  await writeFile(absolutePromptPath, `${prompt}\n`);

  return {
    briefPath: absoluteBriefPath,
    promptPath: absolutePromptPath
  };
}

export async function createProject(options: BriefProjectOptions): Promise<AgentHandoffPayload> {
  await briefProject(options);

  return {
    nextStep: "lottie_creator_mcp",
    briefPath,
    promptPath,
    expectedExportPath: defaultSourcePath
  };
}

export async function finalizeProject(
  options: FinalizeProjectOptions
): Promise<FinalizeProjectResult> {
  const sourcePath = resolve(options.cwd, options.sourcePath);
  const gifPath = join(options.cwd, defaultGifPath);
  const posterPath = join(options.cwd, defaultPosterPath);
  const readme = await readReadmeContext({ cwd: options.cwd });

  await renderReadmeAssets({
    sourcePath,
    gifPath,
    posterPath,
    width: defaultWidth,
    height: defaultHeight,
    durationSeconds: defaultDurationSeconds
  });

  const currentReadme = await readFile(readme.path, "utf8");
  const patchedReadme = patchReadmeContent(currentReadme, defaultGifPath);
  await writeFile(readme.path, `${patchedReadme}\n`);

  return {
    gifPath,
    posterPath,
    readmePath: readme.path
  };
}
