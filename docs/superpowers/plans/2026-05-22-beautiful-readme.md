# Beautiful README Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the MVP CLI that reads a README, creates a Lottie Creator MCP motion brief and prompt, finalizes an exported Lottie animation into README-safe assets, and patches the README.

**Architecture:** The CLI is a small TypeScript package with deterministic modules for README reading, brief generation, MCP prompt generation, rendering, and README patching. Animation authoring stays outside the CLI in Lottie Creator MCP; `create` composes `brief` plus an agent handoff payload, while `finalize` handles local rendering and README insertion.

**Tech Stack:** Node.js 18+, TypeScript, Commander, Vitest, `@lottiefiles/dotlottie-web`, `@napi-rs/canvas`, `gif-encoder`.

---

## File Structure

- Create: `package.json` - npm scripts, dependencies, CLI bin entry.
- Create: `tsconfig.json` - TypeScript compiler settings for ESM output.
- Create: `vitest.config.ts` - Vitest test configuration.
- Create: `src/constants.ts` - stable output paths, marker strings, dimensions, duration.
- Create: `src/types.ts` - shared `MotionBrief`, command options, and result types.
- Create: `src/readme-reader.ts` - locate and read `README.md`, extract title and summary.
- Create: `src/brief-builder.ts` - turn README context and design prompt into `brief.json`.
- Create: `src/lottie-prompt-builder.ts` - turn `brief.json` into `lottie-creator-prompt.md`.
- Create: `src/readme-patcher.ts` - insert or replace the generated README hero block.
- Create: `src/renderer.ts` - render Lottie JSON or `.lottie` to GIF and poster PNG.
- Create: `src/workflows.ts` - implement `briefProject`, `finalizeProject`, and `createProject`.
- Create: `src/cli.ts` - Commander CLI command wiring.
- Create: `src/index.ts` - public exports for tests and future reuse.
- Create: `tests/fixtures/basic-readme.md` - README fixture with a title.
- Create: `tests/fixtures/no-title-readme.md` - README fixture without a title.
- Create: `tests/fixtures/sample-lottie.json` - known-good Lottie fixture.
- Create: `tests/readme-reader.test.ts` - README context extraction tests.
- Create: `tests/brief-builder.test.ts` - motion brief tests.
- Create: `tests/lottie-prompt-builder.test.ts` - MCP prompt tests.
- Create: `tests/readme-patcher.test.ts` - README marker insertion and replacement tests.
- Create: `tests/renderer.test.ts` - GIF and poster output tests.
- Create: `tests/workflows.test.ts` - command workflow tests with temp directories.
- Create: `README.md` - project README for this repository.
- Modify: `docs/superpowers/plans/2026-05-22-beautiful-readme.md` - check boxes during execution.

## Task 1: Package Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/index.ts`

- [x] **Step 1: Create package manifest**

Create `package.json` with:

```json
{
  "name": "beautiful-readme",
  "version": "0.1.0",
  "description": "Create beautiful README hero animations with Lottie Creator MCP.",
  "type": "module",
  "bin": {
    "beautiful-readme": "./dist/cli.js"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "engines": {
    "node": ">=18"
  },
  "dependencies": {
    "@lottiefiles/dotlottie-web": "^0.74.0",
    "@napi-rs/canvas": "^1.0.0",
    "commander": "^13.1.0",
    "gif-encoder": "^0.7.2"
  },
  "devDependencies": {
    "@types/node": "^22.19.19",
    "typescript": "^5.9.3",
    "vitest": "^2.1.9"
  }
}
```

- [x] **Step 2: Install dependencies**

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and npm exits with code `0`.

- [x] **Step 3: Create TypeScript config**

Create `tsconfig.json` with:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "declaration": true,
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*.ts"]
}
```

- [x] **Step 4: Create Vitest config**

Create `vitest.config.ts` with:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
    testTimeout: 30000
  }
});
```

- [x] **Step 5: Create initial public export**

Create `src/index.ts` with:

```ts
export const packageName = "beautiful-readme";
```

- [x] **Step 6: Verify build and tests**

Run:

```bash
npm run typecheck
npm test
```

Expected: TypeScript passes and Vitest reports no test files or zero failing tests.

- [x] **Step 7: Commit scaffold**

Run:

```bash
git add package.json package-lock.json tsconfig.json vitest.config.ts src/index.ts
git commit -m "chore: scaffold TypeScript CLI package"
```

## Task 2: README Reader

**Files:**
- Create: `src/readme-reader.ts`
- Create: `src/types.ts`
- Create: `tests/fixtures/basic-readme.md`
- Create: `tests/fixtures/no-title-readme.md`
- Create: `tests/readme-reader.test.ts`
- Modify: `src/index.ts`

- [x] **Step 1: Add README fixtures**

Create `tests/fixtures/basic-readme.md` with:

```md
# Beautiful README

Create animated hero assets for GitHub README files using Lottie Creator MCP.

## Install

Use the CLI from a local repository.
```

Create `tests/fixtures/no-title-readme.md` with:

```md
Create animated hero assets without a markdown title.

This fixture exercises the fallback title path.
```

- [x] **Step 2: Write failing README reader tests**

Create `tests/readme-reader.test.ts` with:

```ts
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { readReadmeContext } from "../src/readme-reader.js";

const fixturesDir = new URL("./fixtures/", import.meta.url);

describe("readReadmeContext", () => {
  let cwd: string;

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-"));
  });

  it("extracts title and summary from README.md", async () => {
    const source = await readFile(new URL("basic-readme.md", fixturesDir), "utf8");
    await import("node:fs/promises").then(({ writeFile }) =>
      writeFile(join(cwd, "README.md"), source)
    );

    const context = await readReadmeContext({ cwd });

    expect(context.path).toBe(join(cwd, "README.md"));
    expect(context.title).toBe("Beautiful README");
    expect(context.summary).toBe(
      "Create animated hero assets for GitHub README files using Lottie Creator MCP."
    );
  });

  it("uses the directory name when README has no heading", async () => {
    const source = await readFile(new URL("no-title-readme.md", fixturesDir), "utf8");
    await import("node:fs/promises").then(({ writeFile }) =>
      writeFile(join(cwd, "README.md"), source)
    );

    const context = await readReadmeContext({ cwd });

    expect(context.title).toMatch(/^beautiful-readme-/);
    expect(context.summary).toBe("Create animated hero assets without a markdown title.");
  });

  it("throws a clear error when README.md is missing", async () => {
    await expect(readReadmeContext({ cwd })).rejects.toThrow("README.md was not found");
  });
});
```

- [x] **Step 3: Run tests to verify failure**

Run:

```bash
npm test -- tests/readme-reader.test.ts
```

Expected: FAIL because `src/readme-reader.ts` does not exist.

- [x] **Step 4: Define shared types**

Create `src/types.ts` with:

```ts
export interface ReadmeContext {
  path: string;
  title: string;
  summary: string;
  content: string;
}

export interface ReadmeReaderOptions {
  cwd: string;
  readmePath?: string;
}

export interface MotionBrief {
  readme: {
    title: string;
    summary: string;
    audience: string;
  };
  designPrompt: string;
  animation: {
    width: number;
    height: number;
    durationSeconds: number;
    loop: "seamless";
    style: string;
    beats: string[];
  };
  constraints: {
    readableAtSmallSize: boolean;
    avoidTinyText: boolean;
    avoidFlashing: boolean;
    githubReadmeSafe: boolean;
  };
  outputs: {
    source: string;
    gif: string;
    poster: string;
  };
}
```

- [x] **Step 5: Implement README reader**

Create `src/readme-reader.ts` with:

```ts
import { access, readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import type { ReadmeContext, ReadmeReaderOptions } from "./types.js";

function firstMarkdownHeading(content: string): string | undefined {
  const line = content.split(/\r?\n/).find((value) => /^#\s+/.test(value.trim()));
  return line?.replace(/^#\s+/, "").trim();
}

function firstParagraph(content: string): string {
  const blocks = content
    .replace(/^#\s+.+$/m, "")
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .filter((block) => !block.startsWith("#"))
    .filter((block) => !block.startsWith("```"));

  return blocks[0] ?? "A GitHub project with a README.";
}

export async function readReadmeContext(options: ReadmeReaderOptions): Promise<ReadmeContext> {
  const readmePath = resolve(options.cwd, options.readmePath ?? "README.md");

  try {
    await access(readmePath);
  } catch {
    throw new Error(`README.md was not found at ${readmePath}`);
  }

  const content = await readFile(readmePath, "utf8");
  const title = firstMarkdownHeading(content) ?? basename(options.cwd);

  return {
    path: readmePath,
    title,
    summary: firstParagraph(content),
    content
  };
}
```

- [x] **Step 6: Export README reader**

Replace `src/index.ts` with:

```ts
export * from "./types.js";
export * from "./readme-reader.js";
```

- [x] **Step 7: Run README reader tests**

Run:

```bash
npm test -- tests/readme-reader.test.ts
```

Expected: PASS.

- [x] **Step 8: Commit README reader**

Run:

```bash
git add src/index.ts src/types.ts src/readme-reader.ts tests/fixtures/basic-readme.md tests/fixtures/no-title-readme.md tests/readme-reader.test.ts
git commit -m "feat: read README context"
```

## Task 3: Brief and Lottie Prompt Generation

**Files:**
- Create: `src/constants.ts`
- Create: `src/brief-builder.ts`
- Create: `src/lottie-prompt-builder.ts`
- Create: `tests/brief-builder.test.ts`
- Create: `tests/lottie-prompt-builder.test.ts`
- Modify: `src/index.ts`

- [x] **Step 1: Write failing brief tests**

Create `tests/brief-builder.test.ts` with:

```ts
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
```

- [x] **Step 2: Write failing prompt tests**

Create `tests/lottie-prompt-builder.test.ts` with:

```ts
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
```

- [x] **Step 3: Run tests to verify failure**

Run:

```bash
npm test -- tests/brief-builder.test.ts tests/lottie-prompt-builder.test.ts
```

Expected: FAIL because `brief-builder.ts` and `lottie-prompt-builder.ts` do not exist.

- [x] **Step 4: Add constants**

Create `src/constants.ts` with:

```ts
export const outputDir = ".github/readme";
export const briefPath = ".github/readme/brief.json";
export const promptPath = ".github/readme/lottie-creator-prompt.md";
export const defaultSourcePath = ".github/readme/hero.json";
export const defaultGifPath = ".github/readme/hero.gif";
export const defaultPosterPath = ".github/readme/poster.png";
export const readmeStartMarker = "<!-- beautiful-readme:start -->";
export const readmeEndMarker = "<!-- beautiful-readme:end -->";
export const defaultWidth = 1200;
export const defaultHeight = 630;
export const defaultDurationSeconds = 5;
```

- [x] **Step 5: Implement brief builder**

Create `src/brief-builder.ts` with:

```ts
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
```

- [x] **Step 6: Implement Lottie prompt builder**

Create `src/lottie-prompt-builder.ts` with:

```ts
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
```

- [x] **Step 7: Export builders**

Replace `src/index.ts` with:

```ts
export * from "./types.js";
export * from "./constants.js";
export * from "./readme-reader.js";
export * from "./brief-builder.js";
export * from "./lottie-prompt-builder.js";
```

- [x] **Step 8: Run generation tests**

Run:

```bash
npm test -- tests/brief-builder.test.ts tests/lottie-prompt-builder.test.ts
npm run typecheck
```

Expected: PASS.

- [x] **Step 9: Commit brief and prompt generation**

Run:

```bash
git add src/constants.ts src/brief-builder.ts src/lottie-prompt-builder.ts src/index.ts tests/brief-builder.test.ts tests/lottie-prompt-builder.test.ts
git commit -m "feat: generate motion brief and MCP prompt"
```

## Task 4: README Patcher

**Files:**
- Create: `src/readme-patcher.ts`
- Create: `tests/readme-patcher.test.ts`
- Modify: `src/index.ts`

- [x] **Step 1: Write failing README patcher tests**

Create `tests/readme-patcher.test.ts` with:

```ts
import { describe, expect, it } from "vitest";
import { buildReadmeHeroBlock, patchReadmeContent } from "../src/readme-patcher.js";

describe("buildReadmeHeroBlock", () => {
  it("builds the stable README hero block", () => {
    expect(buildReadmeHeroBlock(".github/readme/hero.gif")).toBe(
      [
        "<!-- beautiful-readme:start -->",
        '<p align="center">',
        '  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />',
        "</p>",
        "<!-- beautiful-readme:end -->"
      ].join("\n")
    );
  });
});

describe("patchReadmeContent", () => {
  it("inserts the block after the first title", () => {
    const result = patchReadmeContent("# Title\n\nBody", ".github/readme/hero.gif");

    expect(result).toBe(
      [
        "# Title",
        "",
        "<!-- beautiful-readme:start -->",
        '<p align="center">',
        '  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />',
        "</p>",
        "<!-- beautiful-readme:end -->",
        "",
        "Body"
      ].join("\n")
    );
  });

  it("inserts the block at the start when no title exists", () => {
    const result = patchReadmeContent("Body only", ".github/readme/hero.gif");

    expect(result.startsWith("<!-- beautiful-readme:start -->")).toBe(true);
    expect(result.endsWith("Body only")).toBe(true);
  });

  it("replaces an existing generated block only", () => {
    const original = [
      "# Title",
      "",
      "<!-- beautiful-readme:start -->",
      "old",
      "<!-- beautiful-readme:end -->",
      "",
      "Body"
    ].join("\n");

    const result = patchReadmeContent(original, ".github/readme/hero.gif");

    expect(result).not.toContain("old");
    expect(result).toContain("Body");
    expect(result.match(/beautiful-readme:start/g)).toHaveLength(1);
  });

  it("throws when markers are malformed", () => {
    expect(() =>
      patchReadmeContent("# Title\n\n<!-- beautiful-readme:start -->\nBody", ".github/readme/hero.gif")
    ).toThrow("Existing README markers are malformed");
  });
});
```

- [x] **Step 2: Run tests to verify failure**

Run:

```bash
npm test -- tests/readme-patcher.test.ts
```

Expected: FAIL because `readme-patcher.ts` does not exist.

- [x] **Step 3: Implement README patcher**

Create `src/readme-patcher.ts` with:

```ts
import { readmeEndMarker, readmeStartMarker } from "./constants.js";

export function buildReadmeHeroBlock(gifPath: string): string {
  return [
    readmeStartMarker,
    '<p align="center">',
    `  <img src="${gifPath}" alt="Animated project overview" width="100%" />`,
    "</p>",
    readmeEndMarker
  ].join("\n");
}

export function patchReadmeContent(content: string, gifPath: string): string {
  const block = buildReadmeHeroBlock(gifPath);
  const start = content.indexOf(readmeStartMarker);
  const end = content.indexOf(readmeEndMarker);

  if ((start === -1) !== (end === -1) || (start !== -1 && end < start)) {
    throw new Error("Existing README markers are malformed");
  }

  if (start !== -1 && end !== -1) {
    const before = content.slice(0, start).replace(/\s+$/, "");
    const after = content.slice(end + readmeEndMarker.length).replace(/^\s+/, "");
    return `${before}\n\n${block}\n\n${after}`.trimEnd();
  }

  const lines = content.split(/\r?\n/);
  const titleIndex = lines.findIndex((line) => /^#\s+/.test(line.trim()));

  if (titleIndex === -1) {
    return `${block}\n\n${content}`.trimEnd();
  }

  const before = lines.slice(0, titleIndex + 1).join("\n");
  const after = lines.slice(titleIndex + 1).join("\n").trimStart();
  return `${before}\n\n${block}\n\n${after}`.trimEnd();
}
```

- [x] **Step 4: Export README patcher**

Replace `src/index.ts` with:

```ts
export * from "./types.js";
export * from "./constants.js";
export * from "./readme-reader.js";
export * from "./brief-builder.js";
export * from "./lottie-prompt-builder.js";
export * from "./readme-patcher.js";
```

- [x] **Step 5: Run patcher tests**

Run:

```bash
npm test -- tests/readme-patcher.test.ts
npm run typecheck
```

Expected: PASS.

- [x] **Step 6: Commit README patcher**

Run:

```bash
git add src/readme-patcher.ts src/index.ts tests/readme-patcher.test.ts
git commit -m "feat: patch README hero block"
```

## Task 5: Renderer

**Files:**
- Create: `src/renderer.ts`
- Create: `tests/fixtures/sample-lottie.json`
- Create: `tests/renderer.test.ts`
- Modify: `src/index.ts`

- [x] **Step 1: Add known-good Lottie fixture**

Create `tests/fixtures/sample-lottie.json` with:

```json
{
  "v": "5.7.4",
  "fr": 30,
  "ip": 0,
  "op": 60,
  "w": 1200,
  "h": 630,
  "nm": "Beautiful README Fixture",
  "ddd": 0,
  "assets": [],
  "layers": [
    {
      "ddd": 0,
      "ind": 1,
      "ty": 4,
      "nm": "Moving Circle",
      "sr": 1,
      "ks": {
        "o": { "a": 0, "k": 100 },
        "r": { "a": 0, "k": 0 },
        "p": {
          "a": 1,
          "k": [
            { "t": 0, "s": [260, 315, 0], "e": [940, 315, 0], "i": { "x": [0.667], "y": [1] }, "o": { "x": [0.333], "y": [0] } },
            { "t": 60, "s": [940, 315, 0] }
          ]
        },
        "a": { "a": 0, "k": [0, 0, 0] },
        "s": { "a": 0, "k": [100, 100, 100] }
      },
      "shapes": [
        {
          "ty": "el",
          "p": { "a": 0, "k": [0, 0] },
          "s": { "a": 0, "k": [180, 180] },
          "nm": "Ellipse Path"
        },
        {
          "ty": "fl",
          "c": { "a": 0, "k": [0.08, 0.9, 0.58, 1] },
          "o": { "a": 0, "k": 100 },
          "nm": "Fill"
        }
      ],
      "ip": 0,
      "op": 60,
      "st": 0,
      "bm": 0
    }
  ]
}
```

- [x] **Step 2: Write failing renderer tests**

Create `tests/renderer.test.ts` with:

```ts
import { copyFile, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderReadmeAssets } from "../src/renderer.js";

const fixturesDir = new URL("./fixtures/", import.meta.url);

function readGifDimensions(buffer: Buffer): { width: number; height: number } {
  return {
    width: buffer.readUInt16LE(6),
    height: buffer.readUInt16LE(8)
  };
}

function readPngDimensions(buffer: Buffer): { width: number; height: number } {
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

describe("renderReadmeAssets", () => {
  it("renders GIF and poster PNG from Lottie JSON", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-render-"));
    const source = join(cwd, "hero.json");
    const gif = join(cwd, "hero.gif");
    const poster = join(cwd, "poster.png");
    await copyFile(new URL("sample-lottie.json", fixturesDir), source);

    const result = await renderReadmeAssets({
      sourcePath: source,
      gifPath: gif,
      posterPath: poster,
      width: 1200,
      height: 630,
      durationSeconds: 2
    });

    const gifBuffer = await readFile(result.gifPath);
    const posterBuffer = await readFile(result.posterPath);
    expect(gifBuffer.length).toBeGreaterThan(100);
    expect(posterBuffer.length).toBeGreaterThan(100);
    expect(readGifDimensions(gifBuffer)).toEqual({ width: 1200, height: 630 });
    expect(readPngDimensions(posterBuffer)).toEqual({ width: 1200, height: 630 });
  });

  it("throws a clear error when the source file is missing", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-render-"));

    await expect(
      renderReadmeAssets({
        sourcePath: join(cwd, "missing.json"),
        gifPath: join(cwd, "hero.gif"),
        posterPath: join(cwd, "poster.png"),
        width: 1200,
        height: 630,
        durationSeconds: 2
      })
    ).rejects.toThrow("The Lottie export is missing");
  });
});
```

- [x] **Step 3: Run tests to verify failure**

Run:

```bash
npm test -- tests/renderer.test.ts
```

Expected: FAIL because `renderer.ts` does not exist.

- [x] **Step 4: Implement renderer**

Create `src/renderer.ts` with:

```ts
import { DotLottie } from "@lottiefiles/dotlottie-web";
import { createCanvas } from "@napi-rs/canvas";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import GIFEncoder from "gif-encoder";

export interface RenderReadmeAssetsOptions {
  sourcePath: string;
  gifPath: string;
  posterPath: string;
  width: number;
  height: number;
  durationSeconds: number;
}

export interface RenderReadmeAssetsResult {
  gifPath: string;
  posterPath: string;
}

async function ensureSourceExists(path: string): Promise<void> {
  try {
    await access(path);
  } catch {
    throw new Error(`The Lottie export is missing at ${path}`);
  }
}

export async function renderReadmeAssets(
  options: RenderReadmeAssetsOptions
): Promise<RenderReadmeAssetsResult> {
  await ensureSourceExists(options.sourcePath);
  await mkdir(dirname(options.gifPath), { recursive: true });
  await mkdir(dirname(options.posterPath), { recursive: true });

  const sourceBuffer = await readFile(options.sourcePath);
  const sourceData = options.sourcePath.endsWith(".json")
    ? sourceBuffer.toString("utf8")
    : sourceBuffer.buffer.slice(
        sourceBuffer.byteOffset,
        sourceBuffer.byteOffset + sourceBuffer.byteLength
      );
  const canvas = createCanvas(options.width, options.height);
  const encoder = new GIFEncoder(options.width, options.height);
  const chunks: Buffer[] = [];
  const totalFrames = Math.max(1, Math.round(options.durationSeconds * 30));

  encoder.setRepeat(0);
  encoder.setDelay(1000 / 30);
  encoder.setQuality(12);
  encoder.writeHeader();
  encoder.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));

  await new Promise<void>((resolve, reject) => {
    let frames = 0;
    let posterWritten = false;

    const dotLottie = new DotLottie({
      canvas: canvas as unknown as HTMLCanvasElement,
      autoplay: true,
      loop: true,
      data: sourceData
    });

    dotLottie.addEventListener("frame", async () => {
      try {
        if (!posterWritten) {
          posterWritten = true;
          await writeFile(options.posterPath, canvas.toBuffer("image/png"));
        }

        const image = canvas.getContext("2d").getImageData(0, 0, options.width, options.height);
        encoder.addFrame(image.data);
        frames += 1;

        if (frames >= totalFrames) {
          dotLottie.destroy();
          encoder.finish();
          resolve();
        }
      } catch (error) {
        reject(error);
      }
    });

    dotLottie.addEventListener("loadError", () => {
      reject(new Error("The Lottie source is invalid"));
    });
  });

  const flush = encoder as unknown as { _read(size: number): void };
  flush._read(1);
  await writeFile(options.gifPath, Buffer.concat(chunks));

  return {
    gifPath: options.gifPath,
    posterPath: options.posterPath
  };
}
```

- [x] **Step 5: Export renderer**

Replace `src/index.ts` with:

```ts
export * from "./types.js";
export * from "./constants.js";
export * from "./readme-reader.js";
export * from "./brief-builder.js";
export * from "./lottie-prompt-builder.js";
export * from "./readme-patcher.js";
export * from "./renderer.js";
```

- [x] **Step 6: Run renderer tests**

Run:

```bash
npm test -- tests/renderer.test.ts
npm run typecheck
```

Expected: PASS. If TypeScript reports missing declarations for `gif-encoder`, create `src/gif-encoder.d.ts` with `declare module "gif-encoder";`, rerun the same command, and include that file in the commit.

- [x] **Step 7: Commit renderer**

Run:

```bash
git add src/renderer.ts src/index.ts src/gif-encoder.d.ts tests/fixtures/sample-lottie.json tests/renderer.test.ts
git commit -m "feat: render README animation assets"
```

If `src/gif-encoder.d.ts` was not needed, run:

```bash
git add src/renderer.ts src/index.ts tests/fixtures/sample-lottie.json tests/renderer.test.ts
git commit -m "feat: render README animation assets"
```

## Task 6: Workflows and CLI Commands

**Files:**
- Create: `src/workflows.ts`
- Create: `src/cli.ts`
- Create: `tests/workflows.test.ts`
- Modify: `src/index.ts`
- Modify: `package.json`

- [x] **Step 1: Write failing workflow tests**

Create `tests/workflows.test.ts` with:

```ts
import { copyFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { briefProject, createProject, finalizeProject } from "../src/workflows.js";

const fixturesDir = new URL("./fixtures/", import.meta.url);

async function makeProject(): Promise<string> {
  const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-workflow-"));
  await writeFile(
    join(cwd, "README.md"),
    "# Beautiful README\n\nCreate animated hero assets for GitHub README files."
  );
  return cwd;
}

describe("briefProject", () => {
  it("writes brief and Lottie Creator prompt", async () => {
    const cwd = await makeProject();

    const result = await briefProject({
      cwd,
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    expect(result.briefPath).toBe(join(cwd, ".github/readme/brief.json"));
    expect(result.promptPath).toBe(join(cwd, ".github/readme/lottie-creator-prompt.md"));
    expect(await readFile(result.briefPath, "utf8")).toContain("Beautiful README");
    expect(await readFile(result.promptPath, "utf8")).toContain("Expected export path");
  });
});

describe("createProject", () => {
  it("returns an agent handoff payload", async () => {
    const cwd = await makeProject();

    const result = await createProject({
      cwd,
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    expect(result.nextStep).toBe("lottie_creator_mcp");
    expect(result.expectedExportPath).toBe(".github/readme/hero.json");
  });
});

describe("finalizeProject", () => {
  it("does not patch README when rendering fails", async () => {
    const cwd = await makeProject();
    const before = await readFile(join(cwd, "README.md"), "utf8");

    await expect(
      finalizeProject({
        cwd,
        sourcePath: join(cwd, ".github/readme/missing.json")
      })
    ).rejects.toThrow("The Lottie export is missing");

    expect(await readFile(join(cwd, "README.md"), "utf8")).toBe(before);
  });

  it("renders assets and patches README after successful render", async () => {
    const cwd = await makeProject();
    const source = join(cwd, ".github/readme/hero.json");
    await import("node:fs/promises").then(({ mkdir }) =>
      mkdir(join(cwd, ".github/readme"), { recursive: true })
    );
    await copyFile(new URL("sample-lottie.json", fixturesDir), source);

    const result = await finalizeProject({ cwd, sourcePath: source });
    const readme = await readFile(join(cwd, "README.md"), "utf8");

    expect(result.gifPath).toBe(join(cwd, ".github/readme/hero.gif"));
    expect(result.posterPath).toBe(join(cwd, ".github/readme/poster.png"));
    expect(readme).toContain("<!-- beautiful-readme:start -->");
    expect(readme).toContain('<img src=".github/readme/hero.gif"');
  });
});
```

- [x] **Step 2: Run tests to verify failure**

Run:

```bash
npm test -- tests/workflows.test.ts
```

Expected: FAIL because `workflows.ts` does not exist.

- [x] **Step 3: Implement workflows**

Create `src/workflows.ts` with:

```ts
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
```

- [x] **Step 4: Implement CLI command wiring**

Create `src/cli.ts` with:

```ts
#!/usr/bin/env node
import { Command } from "commander";
import { briefProject, createProject, finalizeProject } from "./workflows.js";

const program = new Command();

program
  .name("beautiful-readme")
  .description("Create beautiful README hero animations with Lottie Creator MCP.")
  .version("0.1.0");

program
  .command("brief")
  .description("Read README.md and create a Lottie Creator MCP motion brief.")
  .requiredOption("--prompt <prompt>", "design prompt for the README animation")
  .action(async (options: { prompt: string }) => {
    const result = await briefProject({ cwd: process.cwd(), designPrompt: options.prompt });
    console.log(`Wrote ${result.briefPath}`);
    console.log(`Wrote ${result.promptPath}`);
    console.log("");
    console.log("Open Lottie Creator with MCP enabled.");
    console.log("Ask your MCP-capable assistant to run the saved prompt.");
    console.log("After export, run:");
    console.log("beautiful-readme finalize .github/readme/hero.json");
  });

program
  .command("create")
  .description("Create a brief and emit the Codex agent handoff payload.")
  .requiredOption("--prompt <prompt>", "design prompt for the README animation")
  .action(async (options: { prompt: string }) => {
    const result = await createProject({ cwd: process.cwd(), designPrompt: options.prompt });
    console.log(JSON.stringify(result, null, 2));
  });

program
  .command("finalize")
  .description("Render README-safe assets from an exported Lottie source and patch README.md.")
  .argument("<source>", "exported Lottie JSON or .lottie source")
  .action(async (source: string) => {
    const result = await finalizeProject({ cwd: process.cwd(), sourcePath: source });
    console.log(`Wrote ${result.gifPath}`);
    console.log(`Wrote ${result.posterPath}`);
    console.log(`Updated ${result.readmePath}`);
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
```

- [x] **Step 5: Export workflows**

Replace `src/index.ts` with:

```ts
export * from "./types.js";
export * from "./constants.js";
export * from "./readme-reader.js";
export * from "./brief-builder.js";
export * from "./lottie-prompt-builder.js";
export * from "./readme-patcher.js";
export * from "./renderer.js";
export * from "./workflows.js";
```

- [x] **Step 6: Add package files entry**

Modify `package.json` to include:

```json
"files": [
  "dist",
  "README.md"
]
```

Place it after `"bin"` and before `"scripts"`.

- [x] **Step 7: Run workflow tests**

Run:

```bash
npm test -- tests/workflows.test.ts
npm run typecheck
npm run build
```

Expected: PASS and `dist/cli.js` is produced.

- [x] **Step 8: Commit workflows and CLI**

Run:

```bash
git add package.json src/workflows.ts src/cli.ts src/index.ts tests/workflows.test.ts
git commit -m "feat: add CLI workflows"
```

## Task 7: Project README and Manual Verification

**Files:**
- Create: `README.md`

- [x] **Step 1: Create repository README**

Create `README.md` with:

````md
# Beautiful README

Create high-quality animated hero assets for GitHub README files with a simple CLI and Lottie Creator MCP.

## Usage

Generate a motion brief and Lottie Creator MCP prompt:

```bash
beautiful-readme brief --prompt "sleek dark-mode animation with terminal energy"
```

After exporting the animation from Lottie Creator MCP, finalize the README asset:

```bash
beautiful-readme finalize .github/readme/hero.json
```

Codex-friendly flow:

```bash
beautiful-readme create --prompt "sleek dark-mode animation with terminal energy"
```

## Output

The CLI writes generated README assets under `.github/readme/`:

```text
.github/readme/
  brief.json
  lottie-creator-prompt.md
  hero.json
  hero.gif
  poster.png
```
````

- [x] **Step 2: Build the CLI**

Run:

```bash
npm run build
```

Expected: PASS and `dist/cli.js` exists.

- [x] **Step 3: Run CLI brief command**

Run:

```bash
node dist/cli.js brief --prompt "sleek dark-mode animation with terminal energy"
```

Expected output includes:

```text
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/brief.json
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/lottie-creator-prompt.md
beautiful-readme finalize .github/readme/hero.json
```

- [x] **Step 4: Run CLI create command**

Run:

```bash
node dist/cli.js create --prompt "sleek dark-mode animation with terminal energy"
```

Expected output includes:

```json
{
  "nextStep": "lottie_creator_mcp",
  "projectRoot": "/Users/SuperBuilder/Downloads/Beautiful-README",
  "briefPath": ".github/readme/brief.json",
  "promptPath": ".github/readme/lottie-creator-prompt.md",
  "expectedExportPath": ".github/readme/hero.json"
}
```

- [x] **Step 5: Verify finalize manually using fixture**

Run:

```bash
cp tests/fixtures/sample-lottie.json .github/readme/hero.json
node dist/cli.js finalize .github/readme/hero.json
```

Expected output includes:

```text
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/hero.gif
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/poster.png
Updated /Users/SuperBuilder/Downloads/Beautiful-README/README.md
```

Expected files exist:

```text
.github/readme/brief.json
.github/readme/lottie-creator-prompt.md
.github/readme/hero.json
.github/readme/hero.gif
.github/readme/poster.png
```

- [x] **Step 6: Run full verification**

Run:

```bash
npm test
npm run typecheck
npm run build
```

Expected: PASS.

- [x] **Step 7: Commit README and generated demo assets**

Commit the generated `.github/readme/hero.gif`, `.github/readme/poster.png`, `.github/readme/hero.json`, `.github/readme/brief.json`, and `.github/readme/lottie-creator-prompt.md` as this repository's own demo:

```bash
git add README.md .github/readme docs/superpowers/plans/2026-05-22-beautiful-readme.md
git commit -m "docs: document Beautiful README CLI"
```

## Task 8: Final Quality Gate

**Files:**
- Modify: `docs/superpowers/plans/2026-05-22-beautiful-readme.md`

- [x] **Step 1: Verify git state**

Run:

```bash
git status --short
```

Expected: no uncommitted source, test, or documentation changes except checked boxes in this plan file.

- [x] **Step 2: Run final commands**

Run:

```bash
npm test
npm run typecheck
npm run build
```

Expected: all commands pass.

- [x] **Step 3: Inspect CLI help**

Run:

```bash
node dist/cli.js --help
node dist/cli.js brief --help
node dist/cli.js create --help
node dist/cli.js finalize --help
```

Expected: each command prints help and exits successfully.

- [x] **Step 4: Commit completed plan checklist**

Run:

```bash
git add docs/superpowers/plans/2026-05-22-beautiful-readme.md
git commit -m "docs: track implementation plan completion"
```
