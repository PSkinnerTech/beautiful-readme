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
  projectRoot: string;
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

export async function createProject(options: BriefProjectOptions): Promise<AgentHandoffPayload> {
  const cwd = resolve(options.cwd);
  await briefProject({ cwd, designPrompt: options.designPrompt });

  return {
    nextStep: "lottie_creator_mcp",
    projectRoot: cwd,
    briefPath,
    promptPath,
    expectedExportPath: defaultSourcePath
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

  await writeFile(readme.path, `${patchedReadme}\n`);

  return {
    gifPath,
    posterPath,
    readmePath: readme.path
  };
}
