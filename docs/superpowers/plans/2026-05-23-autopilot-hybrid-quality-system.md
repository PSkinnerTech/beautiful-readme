# Autopilot Hybrid Quality System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the first shippable Autopilot Hybrid slice: a deterministic recipe route that can generate README-safe assets without manual review, plus route selection, quality reports, and contact sheets.

**Architecture:** Keep the existing `brief` and `finalize` flows intact while making `create` default to an autopilot recipe route. The new flow builds a richer creative brief, selects a route, writes deterministic Lottie source from a curated recipe, renders through the existing renderer, evaluates quality gates, writes review artifacts, and patches `README.md` only after hard gates pass.

**Tech Stack:** TypeScript, Commander, Vitest, `@lottiefiles/dotlottie-web`, `@napi-rs/canvas`, `gif-encoder`, GitHub README markdown.

---

## Scope

This plan implements Phase 1 and the first part of Phase 2 from the approved design spec:

- Creative brief model.
- Route selector.
- Deterministic recipe source generation.
- Quality report generation.
- Contact sheet generation.
- Autopilot integration for `beautiful-readme create`.
- Creator route kept as an explicit MCP handoff.

This plan does not implement full browser automation for Lottie Creator MCP or provider-backed AI video generation. Those are separate route plans after this foundation lands.

## File Structure

- Modify: `src/constants.ts` - add stable paths for storyboard, quality report, contact sheet, and default quality limits.
- Modify: `src/types.ts` - add creative brief, route selection, recipe, and quality report types.
- Create: `src/creative-brief.ts` - convert README context plus design prompt into an autopilot creative brief.
- Create: `src/route-selector.ts` - resolve `auto`, `recipe`, `creator`, and `ai-video` route requests.
- Create: `src/recipe-renderer.ts` - write deterministic Lottie JSON and storyboard artifacts from curated recipes.
- Create: `src/quality-report.ts` - evaluate hard and soft quality gates and write `quality-report.json`.
- Create: `src/contact-sheet.ts` - render a review PNG from the poster image and quality report.
- Modify: `src/workflows.ts` - integrate the autopilot route into `createProject` and quality reporting into `finalizeProject`.
- Modify: `src/cli.ts` - add route/review/force options and print autopilot results.
- Modify: `README.md` - document the new default flow and route options.
- Test: `tests/creative-brief.test.ts` - creative brief behavior.
- Test: `tests/route-selector.test.ts` - route resolution behavior.
- Test: `tests/recipe-renderer.test.ts` - deterministic recipe artifacts.
- Test: `tests/quality-report.test.ts` - quality report hard gate behavior.
- Test: `tests/contact-sheet.test.ts` - contact sheet rendering.
- Modify: `tests/workflows.test.ts` - default autopilot create, explicit Creator handoff, and finalize quality report behavior.

## Task 1: Creative Brief Model

**Files:**
- Modify: `src/constants.ts`
- Modify: `src/types.ts`
- Create: `src/creative-brief.ts`
- Test: `tests/creative-brief.test.ts`

- [ ] **Step 1: Write the failing creative brief tests**

Create `tests/creative-brief.test.ts`:

```ts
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
      designPrompt: "premium AI developer tool"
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
```

- [ ] **Step 2: Run the new test to verify it fails**

Run:

```bash
npm test -- tests/creative-brief.test.ts
```

Expected: FAIL because `src/creative-brief.ts` does not exist.

- [ ] **Step 3: Add output constants**

Modify `src/constants.ts` to include these exports after the existing output path exports:

```ts
export const storyboardPath = ".github/readme/storyboard.json";
export const qualityReportPath = ".github/readme/quality-report.json";
export const contactSheetPath = ".github/readme/contact-sheet.png";
export const defaultMaxGifBytes = 8 * 1024 * 1024;
```

- [ ] **Step 4: Add the shared autopilot types**

Modify `src/types.ts` by appending these types after `MotionBrief`:

```ts
export type ProjectCategory =
  | "developer-tool"
  | "library"
  | "application"
  | "documentation"
  | "unknown";

export interface CreativeBrief {
  project: {
    title: string;
    summary: string;
    category: ProjectCategory;
    audience: string[];
    visualNouns: string[];
  };
  direction: {
    prompt: string;
    tone: string[];
    avoid: string[];
  };
  outputs: {
    width: number;
    height: number;
    durationSeconds: number;
    loop: true;
  };
}

export type RequestedGenerationRoute = "auto" | "recipe" | "creator" | "ai-video";
export type ResolvedGenerationRoute = "recipe" | "creator" | "ai-video";
export type RecipeId = "transformation" | "terminal-craft";

export interface RouteSelection {
  requestedRoute: RequestedGenerationRoute;
  resolvedRoute: ResolvedGenerationRoute;
  recipeId?: RecipeId;
  reason: string;
  requiresManualStep: boolean;
}

export interface QualityGateResult {
  id: string;
  label: string;
  status: "pass" | "fail";
  severity: "hard" | "soft";
  details: string;
}

export interface QualityReport {
  route: RouteSelection;
  summary: {
    passed: boolean;
    hardFailures: number;
    softFailures: number;
  };
  artifacts: {
    source: string;
    gif: string;
    poster: string;
    contactSheet: string;
  };
  metrics: {
    gifBytes: number;
    width: number;
    height: number;
    posterVisiblePixels: number;
    posterColoredPixels: number;
  };
  gates: QualityGateResult[];
}
```

- [ ] **Step 5: Implement the creative brief builder**

Create `src/creative-brief.ts`:

```ts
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
```

- [ ] **Step 6: Run the creative brief tests**

Run:

```bash
npm test -- tests/creative-brief.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit Task 1**

Run:

```bash
git add src/constants.ts src/types.ts src/creative-brief.ts tests/creative-brief.test.ts
git commit -m "feat: add autopilot creative brief model"
```

## Task 2: Route Selector

**Files:**
- Create: `src/route-selector.ts`
- Test: `tests/route-selector.test.ts`

- [ ] **Step 1: Write the failing route selector tests**

Create `tests/route-selector.test.ts`:

```ts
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

  it("rejects AI video when the provider route is not configured", () => {
    expect(() =>
      selectGenerationRoute({
        requestedRoute: "ai-video",
        creativeBrief: baseBrief
      })
    ).toThrow("The AI video route is not configured");
  });
});
```

- [ ] **Step 2: Run the route selector tests to verify they fail**

Run:

```bash
npm test -- tests/route-selector.test.ts
```

Expected: FAIL because `src/route-selector.ts` does not exist.

- [ ] **Step 3: Implement the route selector**

Create `src/route-selector.ts`:

```ts
import type {
  CreativeBrief,
  RecipeId,
  RequestedGenerationRoute,
  RouteSelection
} from "./types.js";

export interface SelectGenerationRouteOptions {
  requestedRoute?: RequestedGenerationRoute;
  creativeBrief: CreativeBrief;
  capabilities?: {
    aiVideo?: boolean;
  };
}

function chooseRecipe(brief: CreativeBrief): RecipeId {
  const nouns = brief.project.visualNouns.map((noun) => noun.toLowerCase());
  const prompt = brief.direction.prompt.toLowerCase();

  if (
    nouns.includes("cli") ||
    prompt.includes("terminal") ||
    prompt.includes("command")
  ) {
    return "terminal-craft";
  }

  return "transformation";
}

export function selectGenerationRoute(options: SelectGenerationRouteOptions): RouteSelection {
  const requestedRoute = options.requestedRoute ?? "auto";

  if (requestedRoute === "creator") {
    return {
      requestedRoute,
      resolvedRoute: "creator",
      reason: "Lottie Creator MCP was explicitly requested.",
      requiresManualStep: true
    };
  }

  if (requestedRoute === "ai-video") {
    if (options.capabilities?.aiVideo !== true) {
      throw new Error("The AI video route is not configured");
    }

    return {
      requestedRoute,
      resolvedRoute: "ai-video",
      reason: "AI video was explicitly requested and a provider route is configured.",
      requiresManualStep: false
    };
  }

  return {
    requestedRoute,
    resolvedRoute: "recipe",
    recipeId: chooseRecipe(options.creativeBrief),
    reason:
      requestedRoute === "auto"
        ? "The deterministic recipe route provides maximum autonomy and repeatability."
        : "The deterministic recipe route was explicitly requested.",
    requiresManualStep: false
  };
}
```

- [ ] **Step 4: Run the route selector tests**

Run:

```bash
npm test -- tests/route-selector.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 2**

Run:

```bash
git add src/route-selector.ts tests/route-selector.test.ts
git commit -m "feat: add autopilot route selector"
```

## Task 3: Deterministic Recipe Source Renderer

**Files:**
- Create: `src/recipe-renderer.ts`
- Test: `tests/recipe-renderer.test.ts`

- [ ] **Step 1: Write the failing recipe renderer tests**

Create `tests/recipe-renderer.test.ts`:

```ts
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderRecipeSource } from "../src/recipe-renderer.js";
import type { CreativeBrief, RouteSelection } from "../src/types.js";

const creativeBrief: CreativeBrief = {
  project: {
    title: "Beautiful README",
    summary: "Create high-quality animated hero assets for GitHub README files.",
    category: "developer-tool",
    audience: ["GitHub visitors", "project maintainers"],
    visualNouns: ["README", "CLI", "GitHub preview"]
  },
  direction: {
    prompt: "premium terminal craft",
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

const selection: RouteSelection = {
  requestedRoute: "auto",
  resolvedRoute: "recipe",
  recipeId: "terminal-craft",
  reason: "The deterministic recipe route provides maximum autonomy and repeatability.",
  requiresManualStep: false
};

describe("renderRecipeSource", () => {
  it("writes deterministic Lottie source and storyboard artifacts", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-recipe-"));
    const sourcePath = join(cwd, ".github/readme/hero.json");
    const storyboardPath = join(cwd, ".github/readme/storyboard.json");

    const result = await renderRecipeSource({
      creativeBrief,
      routeSelection: selection,
      sourcePath,
      storyboardPath
    });

    expect(result.sourcePath).toBe(sourcePath);
    expect(result.storyboardPath).toBe(storyboardPath);

    const source = JSON.parse(await readFile(sourcePath, "utf8")) as {
      w: number;
      h: number;
      op: number;
      layers: Array<{ ty: number; nm?: string }>;
    };
    expect(source.w).toBe(1200);
    expect(source.h).toBe(630);
    expect(source.op).toBe(150);
    expect(source.layers.length).toBeGreaterThan(6);
    expect(source.layers.some((layer) => layer.ty === 5)).toBe(true);

    const storyboard = JSON.parse(await readFile(storyboardPath, "utf8")) as {
      recipeId: string;
      beats: string[];
    };
    expect(storyboard.recipeId).toBe("terminal-craft");
    expect(storyboard.beats).toEqual([
      "README context enters the scene",
      "A command prompt defines the desired visual direction",
      "The recipe assembles a polished README hero",
      "The GitHub preview settles into a seamless loop"
    ]);
  });
});
```

- [ ] **Step 2: Run the recipe renderer tests to verify they fail**

Run:

```bash
npm test -- tests/recipe-renderer.test.ts
```

Expected: FAIL because `src/recipe-renderer.ts` does not exist.

- [ ] **Step 3: Implement deterministic Lottie source generation**

Create `src/recipe-renderer.ts` with these exports and helpers:

```ts
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { CreativeBrief, RecipeId, RouteSelection } from "./types.js";

export interface RenderRecipeSourceOptions {
  creativeBrief: CreativeBrief;
  routeSelection: RouteSelection;
  sourcePath: string;
  storyboardPath: string;
}

export interface RenderRecipeSourceResult {
  sourcePath: string;
  storyboardPath: string;
}

interface LottieLayer {
  ddd: 0;
  ind: number;
  ty: 4 | 5;
  nm: string;
  sr: 1;
  ks: Record<string, unknown>;
  ao: 0;
  shapes?: unknown[];
  t?: Record<string, unknown>;
  ip: number;
  op: number;
  st: number;
  bm: 0;
}

function color(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16) / 255,
    Number.parseInt(value.slice(2, 4), 16) / 255,
    Number.parseInt(value.slice(4, 6), 16) / 255
  ];
}

function transform(x: number, y: number, opacity = 100): Record<string, unknown> {
  return {
    o: { a: 0, k: opacity, ix: 11 },
    r: { a: 0, k: 0, ix: 10 },
    p: { a: 0, k: [x, y, 0], ix: 2 },
    a: { a: 0, k: [0, 0, 0], ix: 1 },
    s: { a: 0, k: [100, 100, 100], ix: 6 }
  };
}

function rectLayer(
  ind: number,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  opacity = 100,
  radius = 16
): LottieLayer {
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: name,
    sr: 1,
    ks: transform(x, y, opacity),
    ao: 0,
    shapes: [
      {
        ty: "gr",
        it: [
          { ty: "rc", d: 1, s: { a: 0, k: [width, height], ix: 2 }, p: { a: 0, k: [0, 0], ix: 3 }, r: { a: 0, k: radius, ix: 4 }, nm: `${name} Rect` },
          { ty: "fl", c: { a: 0, k: [...color(fill), 1], ix: 4 }, o: { a: 0, k: 100, ix: 5 }, r: 1, bm: 0, nm: `${name} Fill` },
          { ty: "tr", p: { a: 0, k: [0, 0], ix: 2 }, a: { a: 0, k: [0, 0], ix: 1 }, s: { a: 0, k: [100, 100], ix: 3 }, r: { a: 0, k: 0, ix: 6 }, o: { a: 0, k: 100, ix: 7 }, sk: { a: 0, k: 0, ix: 4 }, sa: { a: 0, k: 0, ix: 5 }, nm: "Transform" }
        ],
        nm: name,
        bm: 0
      }
    ],
    ip: 0,
    op: 150,
    st: 0,
    bm: 0
  };
}

function textLayer(
  ind: number,
  name: string,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  width = 720
): LottieLayer {
  return {
    ddd: 0,
    ind,
    ty: 5,
    nm: name,
    sr: 1,
    ks: transform(x, y),
    ao: 0,
    t: {
      d: {
        k: [
          {
            s: {
              sz: [width, size * 1.5],
              ps: [0, 0],
              s: size,
              f: "Arial",
              t: text,
              j: 0,
              tr: 0,
              lh: size * 1.2,
              ls: 0,
              fc: color(fill)
            },
            t: 0
          }
        ]
      },
      p: {},
      m: { g: 1, a: { a: 0, k: [0, 0], ix: 2 } },
      a: []
    },
    ip: 0,
    op: 150,
    st: 0,
    bm: 0
  };
}

function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1)}...`;
}

function storyboardBeats(recipeId: RecipeId): string[] {
  if (recipeId === "terminal-craft") {
    return [
      "README context enters the scene",
      "A command prompt defines the desired visual direction",
      "The recipe assembles a polished README hero",
      "The GitHub preview settles into a seamless loop"
    ];
  }

  return [
    "Project context is gathered",
    "A visual direction is selected",
    "The README hero is composed",
    "The final asset resolves into GitHub preview"
  ];
}

function buildLayers(brief: CreativeBrief, recipeId: RecipeId): LottieLayer[] {
  const title = truncateText(brief.project.title, 32);
  const summary = truncateText(brief.project.summary, 86);
  const prompt = truncateText(brief.direction.prompt, 48);

  return [
    rectLayer(1, "Ink Background", 600, 315, 1200, 630, "#071115"),
    rectLayer(2, "Preview Surface", 600, 326, 1030, 480, "#101A1F", 96, 24),
    rectLayer(3, "Accent Ribbon", 600, 160, 840, 18, "#73F1DD", 88, 9),
    rectLayer(4, "README Card", 350, 336, 360, 300, "#15242A", 95, 22),
    rectLayer(5, "Hero Card", 810, 336, 420, 300, "#17232D", 95, 22),
    rectLayer(6, "Motion Core", 600, 336, 160, 160, "#1F4250", 82, 80),
    rectLayer(7, "Prompt Pill", 600, 470, 360, 58, recipeId === "terminal-craft" ? "#F7CF6A" : "#73F1DD", 95, 29),
    textLayer(8, "Title", title, 230, 205, 44, "#F2FAFA", 760),
    textLayer(9, "Summary", summary, 230, 270, 25, "#A9C5CA", 760),
    textLayer(10, "Prompt", prompt, 440, 482, 24, "#071115", 380),
    textLayer(11, "README Label", "README.md", 215, 245, 24, "#73F1DD", 280),
    textLayer(12, "Hero Label", "Generated hero.gif", 680, 245, 26, "#F2FAFA", 340),
    textLayer(13, "Core Label", "motion brief", 530, 346, 21, "#DDF8F4", 180)
  ];
}

export async function renderRecipeSource(
  options: RenderRecipeSourceOptions
): Promise<RenderRecipeSourceResult> {
  if (options.routeSelection.resolvedRoute !== "recipe" || !options.routeSelection.recipeId) {
    throw new Error("Recipe source rendering requires a recipe route selection");
  }

  const recipeId = options.routeSelection.recipeId;
  const lottie = {
    v: "5.7.4",
    fr: 30,
    ip: 0,
    op: options.creativeBrief.outputs.durationSeconds * 30,
    w: options.creativeBrief.outputs.width,
    h: options.creativeBrief.outputs.height,
    nm: `${options.creativeBrief.project.title} README Hero`,
    ddd: 0,
    assets: [],
    layers: buildLayers(options.creativeBrief, recipeId)
  };
  const storyboard = {
    recipeId,
    route: options.routeSelection,
    beats: storyboardBeats(recipeId)
  };

  await mkdir(dirname(options.sourcePath), { recursive: true });
  await mkdir(dirname(options.storyboardPath), { recursive: true });
  await writeFile(options.sourcePath, `${JSON.stringify(lottie, null, 2)}\n`);
  await writeFile(options.storyboardPath, `${JSON.stringify(storyboard, null, 2)}\n`);

  return {
    sourcePath: options.sourcePath,
    storyboardPath: options.storyboardPath
  };
}
```

- [ ] **Step 4: Run the recipe renderer tests**

Run:

```bash
npm test -- tests/recipe-renderer.test.ts
```

Expected: PASS.

- [ ] **Step 5: Verify the generated source renders with the existing renderer test fixture path**

Run:

```bash
npm test -- tests/renderer.test.ts
```

Expected: PASS. This does not yet render recipe output, but it confirms the Lottie renderer behavior remains stable before integration.

- [ ] **Step 6: Commit Task 3**

Run:

```bash
git add src/recipe-renderer.ts tests/recipe-renderer.test.ts
git commit -m "feat: add deterministic README hero recipes"
```

## Task 4: Quality Report

**Files:**
- Create: `src/quality-report.ts`
- Test: `tests/quality-report.test.ts`

- [ ] **Step 1: Write the failing quality report tests**

Create `tests/quality-report.test.ts`:

```ts
import { createCanvas } from "@napi-rs/canvas";
import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateQualityReport, writeQualityReport } from "../src/quality-report.js";
import type { RouteSelection } from "../src/types.js";

const route: RouteSelection = {
  requestedRoute: "auto",
  resolvedRoute: "recipe",
  recipeId: "terminal-craft",
  reason: "The deterministic recipe route provides maximum autonomy and repeatability.",
  requiresManualStep: false
};

function gifHeader(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(32);
  buffer.write("GIF89a", 0, "ascii");
  buffer.writeUInt16LE(width, 6);
  buffer.writeUInt16LE(height, 8);
  buffer[10] = 0;
  buffer[11] = 0;
  buffer[12] = 0;
  buffer[13] = 0x3b;
  return buffer;
}

function poster(width: number, height: number): Buffer {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#071115";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#73f1dd";
  context.fillRect(20, 20, 140, 80);
  return canvas.toBuffer("image/png");
}

describe("quality reports", () => {
  it("passes hard gates for valid README artifacts", async () => {
    const root = await import("node:fs/promises").then(({ mkdtemp }) =>
      mkdtemp(join(tmpdir(), "beautiful-readme-quality-"))
    );
    const sourcePath = join(root, "hero.json");
    const gifPath = join(root, "hero.gif");
    const posterPath = join(root, "poster.png");
    const reportPath = join(root, "quality-report.json");

    await writeFile(sourcePath, JSON.stringify({ v: "5.7.4", layers: [] }));
    await writeFile(gifPath, gifHeader(1200, 630));
    await writeFile(posterPath, poster(1200, 630));

    const report = await evaluateQualityReport({
      route,
      sourcePath,
      gifPath,
      posterPath,
      contactSheetPath: join(root, "contact-sheet.png"),
      expectedWidth: 1200,
      expectedHeight: 630,
      maxGifBytes: 8 * 1024 * 1024
    });

    expect(report.summary.passed).toBe(true);
    expect(report.summary.hardFailures).toBe(0);
    expect(report.metrics).toMatchObject({
      width: 1200,
      height: 630
    });
    expect(report.metrics.posterColoredPixels).toBeGreaterThan(0);

    await writeQualityReport(reportPath, report);
    expect(await readFile(reportPath, "utf8")).toContain("\"passed\": true");
  });

  it("fails hard gates when the GIF dimensions are wrong", async () => {
    const root = await import("node:fs/promises").then(({ mkdtemp }) =>
      mkdtemp(join(tmpdir(), "beautiful-readme-quality-"))
    );
    const sourcePath = join(root, "hero.json");
    const gifPath = join(root, "hero.gif");
    const posterPath = join(root, "poster.png");

    await writeFile(sourcePath, JSON.stringify({ v: "5.7.4", layers: [] }));
    await writeFile(gifPath, gifHeader(640, 360));
    await writeFile(posterPath, poster(1200, 630));

    const report = await evaluateQualityReport({
      route,
      sourcePath,
      gifPath,
      posterPath,
      contactSheetPath: join(root, "contact-sheet.png"),
      expectedWidth: 1200,
      expectedHeight: 630,
      maxGifBytes: 8 * 1024 * 1024
    });

    expect(report.summary.passed).toBe(false);
    expect(report.gates).toContainEqual(
      expect.objectContaining({
        id: "dimensions",
        status: "fail",
        severity: "hard"
      })
    );
  });
});
```

- [ ] **Step 2: Run the quality report tests to verify they fail**

Run:

```bash
npm test -- tests/quality-report.test.ts
```

Expected: FAIL because `src/quality-report.ts` does not exist.

- [ ] **Step 3: Implement quality report evaluation and writing**

Create `src/quality-report.ts`:

```ts
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { QualityGateResult, QualityReport, RouteSelection } from "./types.js";

export interface EvaluateQualityReportOptions {
  route: RouteSelection;
  sourcePath: string;
  gifPath: string;
  posterPath: string;
  contactSheetPath: string;
  expectedWidth: number;
  expectedHeight: number;
  maxGifBytes: number;
}

function readGifDimensions(buffer: Buffer): { width: number; height: number } {
  return {
    width: buffer.readUInt16LE(6),
    height: buffer.readUInt16LE(8)
  };
}

async function readPosterStats(
  posterPath: string
): Promise<{ visiblePixels: number; coloredPixels: number }> {
  const image = await loadImage(await readFile(posterPath));
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, image.width, image.height).data;
  let visiblePixels = 0;
  let coloredPixels = 0;

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index] ?? 0;
    const green = pixels[index + 1] ?? 0;
    const blue = pixels[index + 2] ?? 0;
    const alpha = pixels[index + 3] ?? 0;

    if (alpha > 0) {
      visiblePixels += 1;
    }

    if (alpha > 0 && (red > 0 || green > 0 || blue > 0)) {
      coloredPixels += 1;
    }
  }

  return { visiblePixels, coloredPixels };
}

function gate(
  id: string,
  label: string,
  severity: "hard" | "soft",
  passed: boolean,
  details: string
): QualityGateResult {
  return {
    id,
    label,
    severity,
    status: passed ? "pass" : "fail",
    details
  };
}

export async function evaluateQualityReport(
  options: EvaluateQualityReportOptions
): Promise<QualityReport> {
  const gifBuffer = await readFile(options.gifPath);
  const gifBytes = (await stat(options.gifPath)).size;
  const sourceBytes = (await stat(options.sourcePath)).size;
  const dimensions = readGifDimensions(gifBuffer);
  const posterStats = await readPosterStats(options.posterPath);

  const gates = [
    gate("source", "Source artifact exists", "hard", sourceBytes > 0, `${sourceBytes} bytes`),
    gate("gif", "GIF artifact exists", "hard", gifBytes > 0, `${gifBytes} bytes`),
    gate(
      "dimensions",
      "GIF dimensions match README contract",
      "hard",
      dimensions.width === options.expectedWidth && dimensions.height === options.expectedHeight,
      `${dimensions.width}x${dimensions.height}`
    ),
    gate(
      "file-size",
      "GIF file size is within hard limit",
      "hard",
      gifBytes <= options.maxGifBytes,
      `${gifBytes} of ${options.maxGifBytes} bytes`
    ),
    gate(
      "poster-visible",
      "Poster frame is nonblank",
      "hard",
      posterStats.visiblePixels > 0 && posterStats.coloredPixels > 0,
      `${posterStats.coloredPixels} colored pixels`
    ),
    gate(
      "manual-step",
      "Route can complete without manual intervention",
      "soft",
      !options.route.requiresManualStep,
      options.route.requiresManualStep ? "manual route selected" : "autopilot route selected"
    )
  ];

  const hardFailures = gates.filter(
    (result) => result.severity === "hard" && result.status === "fail"
  ).length;
  const softFailures = gates.filter(
    (result) => result.severity === "soft" && result.status === "fail"
  ).length;

  return {
    route: options.route,
    summary: {
      passed: hardFailures === 0,
      hardFailures,
      softFailures
    },
    artifacts: {
      source: options.sourcePath,
      gif: options.gifPath,
      poster: options.posterPath,
      contactSheet: options.contactSheetPath
    },
    metrics: {
      gifBytes,
      width: dimensions.width,
      height: dimensions.height,
      posterVisiblePixels: posterStats.visiblePixels,
      posterColoredPixels: posterStats.coloredPixels
    },
    gates
  };
}

export async function writeQualityReport(path: string, report: QualityReport): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
}
```

- [ ] **Step 4: Run typecheck after adding the quality report module**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Run quality report tests**

Run:

```bash
npm test -- tests/quality-report.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit Task 4**

Run:

```bash
git add src/quality-report.ts tests/quality-report.test.ts
git commit -m "feat: add README asset quality reports"
```

## Task 5: Contact Sheet

**Files:**
- Create: `src/contact-sheet.ts`
- Test: `tests/contact-sheet.test.ts`

- [ ] **Step 1: Write the failing contact sheet tests**

Create `tests/contact-sheet.test.ts`:

```ts
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { writeContactSheet } from "../src/contact-sheet.js";
import type { QualityReport } from "../src/types.js";

function poster(): Buffer {
  const canvas = createCanvas(1200, 630);
  const context = canvas.getContext("2d");
  context.fillStyle = "#071115";
  context.fillRect(0, 0, 1200, 630);
  context.fillStyle = "#73f1dd";
  context.fillRect(180, 160, 420, 260);
  return canvas.toBuffer("image/png");
}

const report: QualityReport = {
  route: {
    requestedRoute: "auto",
    resolvedRoute: "recipe",
    recipeId: "terminal-craft",
    reason: "The deterministic recipe route provides maximum autonomy and repeatability.",
    requiresManualStep: false
  },
  summary: {
    passed: true,
    hardFailures: 0,
    softFailures: 0
  },
  artifacts: {
    source: "hero.json",
    gif: "hero.gif",
    poster: "poster.png",
    contactSheet: "contact-sheet.png"
  },
  metrics: {
    gifBytes: 1234,
    width: 1200,
    height: 630,
    posterVisiblePixels: 756000,
    posterColoredPixels: 109200
  },
  gates: [
    {
      id: "dimensions",
      label: "GIF dimensions match README contract",
      status: "pass",
      severity: "hard",
      details: "1200x630"
    }
  ]
};

describe("writeContactSheet", () => {
  it("writes a 1200x630 review PNG", async () => {
    const root = await mkdtemp(join(tmpdir(), "beautiful-readme-contact-"));
    const posterPath = join(root, "poster.png");
    const contactSheetPath = join(root, "contact-sheet.png");
    await writeFile(posterPath, poster());

    await writeContactSheet({
      posterPath,
      contactSheetPath,
      report
    });

    const buffer = await readFile(contactSheetPath);
    const image = await loadImage(buffer);
    expect(image.width).toBe(1200);
    expect(image.height).toBe(630);
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
```

- [ ] **Step 2: Run the contact sheet tests to verify they fail**

Run:

```bash
npm test -- tests/contact-sheet.test.ts
```

Expected: FAIL because `src/contact-sheet.ts` does not exist.

- [ ] **Step 3: Implement contact sheet rendering**

Create `src/contact-sheet.ts`:

```ts
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { QualityReport } from "./types.js";

export interface WriteContactSheetOptions {
  posterPath: string;
  contactSheetPath: string;
  report: QualityReport;
}

function statusColor(status: "pass" | "fail"): string {
  return status === "pass" ? "#73f1dd" : "#ff8a6a";
}

export async function writeContactSheet(options: WriteContactSheetOptions): Promise<void> {
  const poster = await loadImage(await readFile(options.posterPath));
  const canvas = createCanvas(1200, 630);
  const context = canvas.getContext("2d");

  context.fillStyle = "#071115";
  context.fillRect(0, 0, 1200, 630);
  context.fillStyle = "#f2fafa";
  context.font = "700 34px Arial";
  context.fillText("Beautiful README quality review", 44, 58);

  context.fillStyle = "#9fb8bd";
  context.font = "20px Arial";
  context.fillText(
    `${options.report.route.resolvedRoute} route - ${options.report.summary.passed ? "passed" : "failed"}`,
    44,
    92
  );

  context.drawImage(poster, 44, 126, 720, 378);
  context.strokeStyle = "#24424a";
  context.lineWidth = 2;
  context.strokeRect(44, 126, 720, 378);

  context.fillStyle = "#ffffff";
  context.font = "700 24px Arial";
  context.fillText("Quality gates", 820, 140);

  let y = 182;
  for (const gate of options.report.gates.slice(0, 8)) {
    context.fillStyle = statusColor(gate.status);
    context.fillRect(820, y - 14, 12, 12);
    context.fillStyle = "#e8f3f4";
    context.font = "700 16px Arial";
    context.fillText(gate.label, 844, y);
    context.fillStyle = "#9fb8bd";
    context.font = "14px Arial";
    context.fillText(`${gate.severity}: ${gate.details}`, 844, y + 22);
    y += 56;
  }

  context.fillStyle = "#9fb8bd";
  context.font = "16px Arial";
  context.fillText(`GIF: ${options.report.metrics.gifBytes} bytes`, 44, 552);
  context.fillText(
    `Poster pixels: ${options.report.metrics.posterColoredPixels}`,
    44,
    580
  );

  await mkdir(dirname(options.contactSheetPath), { recursive: true });
  await writeFile(options.contactSheetPath, canvas.toBuffer("image/png"));
}
```

- [ ] **Step 4: Run contact sheet tests**

Run:

```bash
npm test -- tests/contact-sheet.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 5**

Run:

```bash
git add src/contact-sheet.ts tests/contact-sheet.test.ts
git commit -m "feat: add README animation contact sheets"
```

## Task 6: Autopilot Workflow Integration

**Files:**
- Modify: `src/workflows.ts`
- Modify: `src/cli.ts`
- Modify: `tests/workflows.test.ts`

- [ ] **Step 1: Update workflow tests for default autopilot create**

Modify the `createProject` test block in `tests/workflows.test.ts` so it contains these two tests:

```ts
describe("createProject", () => {
  it("runs the default autopilot recipe route and patches README", async () => {
    const cwd = await makeProject();

    const result = await createProject({
      cwd,
      designPrompt: "premium terminal craft"
    });

    expect(result.mode).toBe("autopilot");

    if (result.mode !== "autopilot") {
      throw new Error("Expected autopilot result");
    }

    expect(result.route.resolvedRoute).toBe("recipe");
    expect(result.gifPath).toBe(join(cwd, ".github/readme/hero.gif"));
    expect(result.posterPath).toBe(join(cwd, ".github/readme/poster.png"));
    expect(result.qualityReportPath).toBe(join(cwd, ".github/readme/quality-report.json"));
    expect(result.contactSheetPath).toBe(join(cwd, ".github/readme/contact-sheet.png"));

    const readme = await readFile(join(cwd, "README.md"), "utf8");
    expect(readme).toContain("<!-- beautiful-readme:start -->");
    expect(readme).toContain('<img src=".github/readme/hero.gif"');

    const report = JSON.parse(
      await readFile(join(cwd, ".github/readme/quality-report.json"), "utf8")
    ) as { summary: { passed: boolean } };
    expect(report.summary.passed).toBe(true);
  });

  it("returns an agent handoff payload for the explicit Creator route", async () => {
    const cwd = await makeProject();

    const result = await createProject({
      cwd,
      designPrompt: "sleek dark-mode animation with terminal energy",
      route: "creator"
    });

    expect(result.mode).toBe("handoff");

    if (result.mode !== "handoff") {
      throw new Error("Expected handoff result");
    }

    expect(result.nextStep).toBe("lottie_creator_mcp");
    expect(isAbsolute(result.projectRoot)).toBe(true);
    expect(result.projectRoot).toBe(cwd);
    expect(result.briefPath).toBe(".github/readme/brief.json");
    expect(result.promptPath).toBe(".github/readme/lottie-creator-prompt.md");
    expect(result.expectedExportPath).toBe(".github/readme/hero.json");
  });
});
```

- [ ] **Step 2: Run workflow tests to verify they fail**

Run:

```bash
npm test -- tests/workflows.test.ts
```

Expected: FAIL because `createProject` does not accept `route` and does not return `mode`.

- [ ] **Step 3: Update workflow option/result types and imports**

Modify the imports and interfaces at the top of `src/workflows.ts`:

```ts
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
```

Replace `BriefProjectOptions`, `AgentHandoffPayload`, and related result interfaces with:

```ts
export interface BriefProjectOptions {
  cwd: string;
  designPrompt: string;
}

export interface CreateProjectOptions extends BriefProjectOptions {
  route?: RequestedGenerationRoute;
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
```

- [ ] **Step 4: Replace `createProject` with route-aware behavior**

Replace the current `createProject` function in `src/workflows.ts` with:

```ts
export async function createProject(options: CreateProjectOptions): Promise<CreateProjectResult> {
  const cwd = resolve(options.cwd);
  await briefProject({ cwd, designPrompt: options.designPrompt });

  const readme = await readReadmeContext({ cwd });
  const creativeBrief = buildCreativeBrief({
    readme,
    designPrompt: options.designPrompt
  });
  const route = selectGenerationRoute({
    requestedRoute: options.route ?? "auto",
    creativeBrief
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
    maxGifBytes: defaultMaxGifBytes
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
```

- [ ] **Step 5: Add quality report and contact sheet output to `finalizeProject`**

In `finalizeProject`, after `await renderReadmeAssets(...)` and before `await writeFile(readme.path, ...)`, add:

```ts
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
```

Keep the existing README patch write after this block.

- [ ] **Step 6: Update CLI options and output**

Modify the `create` command in `src/cli.ts`:

```ts
program
  .command("create")
  .description("Create README-safe animation assets with the autopilot route.")
  .requiredOption("--prompt <prompt>", "design prompt for the README animation")
  .option("--route <route>", "generation route: auto, recipe, creator, or ai-video", "auto")
  .option("--review", "write review artifacts without changing the route behavior")
  .option("--force", "patch README even when soft quality gates fail")
  .action(
    async (options: {
      prompt: string;
      route: "auto" | "recipe" | "creator" | "ai-video";
      review?: boolean;
      force?: boolean;
    }) => {
      const result = await createProject({
        cwd: process.cwd(),
        designPrompt: options.prompt,
        route: options.route,
        review: options.review,
        force: options.force
      });

      if (result.mode === "handoff") {
        console.log(JSON.stringify(result, null, 2));
        return;
      }

      console.log(`Route: ${result.route.resolvedRoute}`);
      console.log(`Wrote ${result.sourcePath}`);
      console.log(`Wrote ${result.gifPath}`);
      console.log(`Wrote ${result.posterPath}`);
      console.log(`Wrote ${result.qualityReportPath}`);
      console.log(`Wrote ${result.contactSheetPath}`);
      console.log(`Updated ${result.readmePath}`);
    }
  );
```

- [ ] **Step 7: Run workflow tests**

Run:

```bash
npm test -- tests/workflows.test.ts
```

Expected: PASS.

- [ ] **Step 8: Run CLI typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 9: Commit Task 6**

Run:

```bash
git add src/workflows.ts src/cli.ts tests/workflows.test.ts
git commit -m "feat: integrate autopilot README generation"
```

## Task 7: Documentation and Final Verification

**Files:**
- Modify: `README.md`
- Modify: `docs/superpowers/plans/2026-05-23-autopilot-hybrid-quality-system.md`

- [x] **Step 1: Update README command examples**

In `README.md`, update the command section so the main command is:

```bash
beautiful-readme create --prompt "premium developer-tool hero with terminal craft"
```

Add these route examples near the existing CLI flow:

```bash
beautiful-readme create --route auto --prompt "premium developer-tool hero"
beautiful-readme create --route recipe --prompt "polished CLI-to-README transformation"
beautiful-readme create --route creator --prompt "bespoke vector animation with Lottie Creator MCP"
```

Add one short paragraph:

```md
`create` defaults to the deterministic recipe route, writes `.github/readme/quality-report.json` and `.github/readme/contact-sheet.png`, and patches `README.md` only after hard quality gates pass. Use `--route creator` when you want a browser-based Lottie Creator MCP handoff instead of the autopilot renderer.
```

- [x] **Step 2: Run all tests**

Run:

```bash
npm test
```

Result: PASS, 11 test files and 57 tests.

- [x] **Step 3: Run typecheck**

Run:

```bash
npm run typecheck
```

Result: PASS.

- [x] **Step 4: Run build**

Run:

```bash
npm run build
```

Result: PASS.

- [x] **Step 5: Run package dry run**

Run:

```bash
npm pack --dry-run
```

Result: PASS. The package dry run listed `dist`, `README.md`, `.github/readme/brief.json`, `.github/readme/hero.gif`, `.github/readme/hero.json`, `.github/readme/lottie-creator-prompt.md`, and `.github/readme/poster.png`.

- [x] **Step 6: Smoke-test the autopilot CLI in a temporary project**

Run:

```bash
tmpdir="$(mktemp -d)"
printf '# Smoke Project\n\nA CLI that turns README files into animated hero assets.\n' > "$tmpdir/README.md"
(cd "$tmpdir" && node /Users/SuperBuilder/Downloads/Beautiful-README/dist/cli.js create --prompt "premium terminal craft" --route recipe)
```

Expected output contains:

```text
Route: recipe
Wrote
Updated
```

Then run:

```bash
test -s "$tmpdir/.github/readme/hero.gif"
test -s "$tmpdir/.github/readme/poster.png"
test -s "$tmpdir/.github/readme/quality-report.json"
test -s "$tmpdir/.github/readme/contact-sheet.png"
rg "beautiful-readme:start" "$tmpdir/README.md"
```

Expected: all commands exit 0.

Result: PASS. The smoke test printed `Route: recipe`, wrote `hero.json`, `hero.gif`, `poster.png`, `quality-report.json`, and `contact-sheet.png`, updated the temporary `README.md`, and `rg "beautiful-readme:start"` found the generated README block.

Additional creator-route smoke:

```bash
node /Users/SuperBuilder/Downloads/Beautiful-README/dist/cli.js create --prompt "bespoke vector animation" --route creator
```

Result: PASS. The output JSON included `"mode": "handoff"` and `"nextStep": "lottie_creator_mcp"`.

- [x] **Step 7: Commit Task 7**

Run:

```bash
git add README.md docs/superpowers/plans/2026-05-23-autopilot-hybrid-quality-system.md
git commit -m "docs: document autopilot README generation"
```

## Final Review Checklist

- [x] `git status --short` shows only intentional changes before each commit.
- [x] `npm test` passes.
- [x] `npm run typecheck` passes.
- [x] `npm run build` passes.
- [x] `npm pack --dry-run` passes.
- [x] The smoke-test README contains the generated hero block.
- [x] `.github/readme/quality-report.json` is written for autopilot create.
- [x] `.github/readme/contact-sheet.png` is written for autopilot create.
- [x] `beautiful-readme create --route creator --prompt "..."` still returns an MCP handoff payload.
- [x] No untracked `.superpowers/` files are added to commits.
