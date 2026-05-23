import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { CreativeBrief, RecipeId, RouteSelection } from "./types.js";

const baseWidth = 1200;
const baseHeight = 630;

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

interface LayerMotion {
  position?: {
    dx: number;
    dy: number;
  };
  opacityPulse?: {
    low: number;
    high: number;
  };
}

function color(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16) / 255,
    Number.parseInt(value.slice(2, 4), 16) / 255,
    Number.parseInt(value.slice(4, 6), 16) / 255
  ];
}

function keyframe(
  time: number,
  start: number[],
  end: number[]
): Record<string, unknown> {
  return {
    i: { x: 0.4, y: 1 },
    o: { x: 0.6, y: 0 },
    t: time,
    s: start,
    e: end
  };
}

function transform(
  x: number,
  y: number,
  opacity = 100,
  totalFrames?: number,
  motion?: LayerMotion
): Record<string, unknown> {
  const lastFrame = totalFrames ?? 150;
  const midpoint = Math.round(lastFrame / 2);
  const position =
    motion?.position === undefined || totalFrames === undefined
      ? { a: 0, k: [x, y, 0], ix: 2 }
      : {
          a: 1,
          k: [
            keyframe(0, [x, y, 0], [x + motion.position.dx, y + motion.position.dy, 0]),
            keyframe(
              midpoint,
              [x + motion.position.dx, y + motion.position.dy, 0],
              [x, y, 0]
            ),
            { t: lastFrame, s: [x, y, 0] }
          ],
          ix: 2
        };
  const layerOpacity =
    motion?.opacityPulse === undefined || totalFrames === undefined
      ? { a: 0, k: opacity, ix: 11 }
      : {
          a: 1,
          k: [
            keyframe(0, [motion.opacityPulse.low], [motion.opacityPulse.high]),
            keyframe(midpoint, [motion.opacityPulse.high], [motion.opacityPulse.low]),
            { t: lastFrame, s: [motion.opacityPulse.low] }
          ],
          ix: 11
        };

  return {
    o: layerOpacity,
    r: { a: 0, k: 0, ix: 10 },
    p: position,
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
  totalFrames: number,
  opacity = 100,
  radius = 16,
  motion?: LayerMotion
): LottieLayer {
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: name,
    sr: 1,
    ks: transform(x, y, opacity, totalFrames, motion),
    ao: 0,
    shapes: [
      {
        ty: "gr",
        it: [
          {
            ty: "rc",
            d: 1,
            s: { a: 0, k: [width, height], ix: 2 },
            p: { a: 0, k: [0, 0], ix: 3 },
            r: { a: 0, k: radius, ix: 4 },
            nm: `${name} Rect`
          },
          {
            ty: "fl",
            c: { a: 0, k: [...color(fill), 1], ix: 4 },
            o: { a: 0, k: 100, ix: 5 },
            r: 1,
            bm: 0,
            nm: `${name} Fill`
          },
          {
            ty: "tr",
            p: { a: 0, k: [0, 0], ix: 2 },
            a: { a: 0, k: [0, 0], ix: 1 },
            s: { a: 0, k: [100, 100], ix: 3 },
            r: { a: 0, k: 0, ix: 6 },
            o: { a: 0, k: 100, ix: 7 },
            sk: { a: 0, k: 0, ix: 4 },
            sa: { a: 0, k: 0, ix: 5 },
            nm: "Transform"
          }
        ],
        nm: name,
        bm: 0
      }
    ],
    ip: 0,
    op: totalFrames,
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
  totalFrames: number,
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
    op: totalFrames,
    st: 0,
    bm: 0
  };
}

function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  if (maxLength <= 3) {
    return ".".repeat(maxLength);
  }

  return `${value.slice(0, maxLength - 3)}...`;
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

function buildLayers(
  brief: CreativeBrief,
  recipeId: RecipeId,
  totalFrames: number
): LottieLayer[] {
  const scaleX = brief.outputs.width / baseWidth;
  const scaleY = brief.outputs.height / baseHeight;
  const scaleUniform = Math.min(scaleX, scaleY);
  const x = (value: number): number => value * scaleX;
  const y = (value: number): number => value * scaleY;
  const size = (value: number): number => value * scaleUniform;
  const radius = (value: number): number => value * scaleUniform;
  const title = truncateText(brief.project.title, 30);
  const summary = truncateText(brief.project.summary, 54);
  const prompt = truncateText(brief.direction.prompt, 34);

  const backgroundToForeground = [
    rectLayer(1, "Ink Background", x(600), y(315), x(1200), y(630), "#071115", totalFrames),
    rectLayer(
      2,
      "Preview Surface",
      x(600),
      y(372),
      x(1030),
      y(390),
      "#101A1F",
      totalFrames,
      96,
      radius(24)
    ),
    rectLayer(
      3,
      "Accent Ribbon",
      x(600),
      y(176),
      x(740),
      y(16),
      "#73F1DD",
      totalFrames,
      88,
      radius(8),
      { opacityPulse: { low: 72, high: 96 } }
    ),
    rectLayer(
      4,
      "README Card",
      x(350),
      y(386),
      x(330),
      y(230),
      "#15242A",
      totalFrames,
      95,
      radius(20)
    ),
    rectLayer(
      5,
      "Hero Card",
      x(850),
      y(386),
      x(330),
      y(230),
      "#17232D",
      totalFrames,
      95,
      radius(20)
    ),
    rectLayer(
      6,
      "Motion Core",
      x(600),
      y(386),
      x(146),
      y(146),
      "#1F4250",
      totalFrames,
      82,
      radius(73),
      { position: { dx: x(0), dy: y(-10) } }
    ),
    rectLayer(
      7,
      "Prompt Pill",
      x(600),
      y(545),
      x(360),
      y(58),
      recipeId === "terminal-craft" ? "#F7CF6A" : "#73F1DD",
      totalFrames,
      95,
      radius(29),
      { position: { dx: x(12), dy: y(0) } }
    ),
    textLayer(8, "Title", title, x(150), y(82), size(42), "#F2FAFA", totalFrames, x(560)),
    textLayer(9, "Summary", summary, x(150), y(136), size(22), "#A9C5CA", totalFrames, x(850)),
    textLayer(10, "Prompt", prompt, x(505), y(529), size(20), "#071115", totalFrames, x(310)),
    textLayer(
      11,
      "README Label",
      "README.md",
      x(230),
      y(300),
      size(23),
      "#73F1DD",
      totalFrames,
      x(250)
    ),
    textLayer(
      12,
      "Hero Label",
      "Generated hero.gif",
      x(740),
      y(300),
      size(23),
      "#F2FAFA",
      totalFrames,
      x(270)
    ),
    textLayer(13, "Core Label", "motion", x(562), y(395), size(20), "#DDF8F4", totalFrames, x(120))
  ];

  return backgroundToForeground.reverse();
}

export async function renderRecipeSource(
  options: RenderRecipeSourceOptions
): Promise<RenderRecipeSourceResult> {
  if (options.routeSelection.resolvedRoute !== "recipe" || !options.routeSelection.recipeId) {
    throw new Error("Recipe source rendering requires a recipe route selection");
  }

  const recipeId = options.routeSelection.recipeId;
  const totalFrames = options.creativeBrief.outputs.durationSeconds * 30;
  const lottie = {
    v: "5.7.4",
    fr: 30,
    ip: 0,
    op: totalFrames,
    w: options.creativeBrief.outputs.width,
    h: options.creativeBrief.outputs.height,
    nm: `${options.creativeBrief.project.title} README Hero`,
    ddd: 0,
    assets: [],
    layers: buildLayers(options.creativeBrief, recipeId, totalFrames)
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
