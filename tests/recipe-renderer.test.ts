import { DotLottie } from "@lottiefiles/dotlottie-web";
import { Canvas, createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderRecipeSource } from "../src/recipe-renderer.js";
import { renderReadmeAssets } from "../src/renderer.js";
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

interface RenderedFrame {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function installNodeCanvasShim(): void {
  if (!("HTMLCanvasElement" in globalThis)) {
    Reflect.set(globalThis, "HTMLCanvasElement", Canvas);
  }
}

async function countPixelsDifferentFromFirstOpaquePixel(path: string): Promise<number> {
  const image = await loadImage(path);
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);

  const pixels = context.getImageData(0, 0, image.width, image.height).data;
  let firstPixelIndex = 0;

  while (firstPixelIndex < pixels.length && (pixels[firstPixelIndex + 3] ?? 0) !== 255) {
    firstPixelIndex += 4;
  }

  const firstRed = pixels[firstPixelIndex] ?? 0;
  const firstGreen = pixels[firstPixelIndex + 1] ?? 0;
  const firstBlue = pixels[firstPixelIndex + 2] ?? 0;
  const firstAlpha = pixels[firstPixelIndex + 3] ?? 0;
  let differentPixels = 0;

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index] ?? 0;
    const green = pixels[index + 1] ?? 0;
    const blue = pixels[index + 2] ?? 0;
    const alpha = pixels[index + 3] ?? 0;

    if (
      red !== firstRed ||
      green !== firstGreen ||
      blue !== firstBlue ||
      alpha !== firstAlpha
    ) {
      differentPixels += 1;
    }
  }

  return differentPixels;
}

function waitForLoad(dotLottie: DotLottie): Promise<void> {
  if (dotLottie.isLoaded) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("The Lottie source is invalid"));
    }, 5000);

    const onLoad = (): void => {
      cleanup();
      resolve();
    };
    const onLoadError = (): void => {
      cleanup();
      reject(new Error("The Lottie source is invalid"));
    };
    const cleanup = (): void => {
      clearTimeout(timeout);
      dotLottie.removeEventListener("load", onLoad);
      dotLottie.removeEventListener("loadError", onLoadError);
    };

    dotLottie.addEventListener("load", onLoad);
    dotLottie.addEventListener("loadError", onLoadError);
  });
}

function waitForRender(dotLottie: DotLottie): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("The Lottie source is invalid"));
    }, 5000);

    const onRender = (): void => {
      cleanup();
      resolve();
    };
    const onRenderError = (): void => {
      cleanup();
      reject(new Error("The Lottie source is invalid"));
    };
    const cleanup = (): void => {
      clearTimeout(timeout);
      dotLottie.removeEventListener("render", onRender);
      dotLottie.removeEventListener("renderError", onRenderError);
    };

    dotLottie.addEventListener("render", onRender);
    dotLottie.addEventListener("renderError", onRenderError);
  });
}

async function renderLottieFramePixels(
  sourcePath: string,
  frame: number,
  width: number,
  height: number
): Promise<RenderedFrame> {
  installNodeCanvasShim();

  const source = JSON.parse(await readFile(sourcePath, "utf8")) as Record<string, unknown>;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  const dotLottie = new DotLottie({
    autoplay: false,
    canvas: canvas as unknown as HTMLCanvasElement,
    data: source,
    layout: { fit: "fill" },
    loop: false,
    renderConfig: {
      autoResize: false,
      devicePixelRatio: 1
    }
  });

  try {
    await waitForLoad(dotLottie);

    if (Math.round(dotLottie.currentFrame) === frame) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    } else {
      const rendered = waitForRender(dotLottie);
      dotLottie.setFrame(frame);
      await rendered;
    }

    const image = context.getImageData(0, 0, width, height);
    return {
      data: image.data,
      width,
      height
    };
  } finally {
    dotLottie.destroy();
  }
}

function countDifferentPixels(first: RenderedFrame, second: RenderedFrame): number {
  expect(first.width).toBe(second.width);
  expect(first.height).toBe(second.height);

  let differentPixels = 0;

  for (let index = 0; index < first.data.length; index += 4) {
    if (
      first.data[index] !== second.data[index] ||
      first.data[index + 1] !== second.data[index + 1] ||
      first.data[index + 2] !== second.data[index + 2] ||
      first.data[index + 3] !== second.data[index + 3]
    ) {
      differentPixels += 1;
    }
  }

  return differentPixels;
}

function readGifFrameMetadata(
  buffer: Buffer
): { delayCentiseconds: number; imageData: Buffer }[] {
  const frames: { delayCentiseconds: number; imageData: Buffer }[] = [];
  let index = 13;
  const packed = buffer[10] ?? 0;

  if ((packed & 0x80) !== 0) {
    index += 3 * 2 ** ((packed & 0x07) + 1);
  }

  let delayCentiseconds = 0;

  while (index < buffer.length) {
    const byte = buffer[index];

    if (byte === 0x21 && buffer[index + 1] === 0xf9) {
      delayCentiseconds = buffer.readUInt16LE(index + 4);
      index += 8;
      continue;
    }

    if (byte === 0x21) {
      index += 2;
      while ((buffer[index] ?? 0) > 0) {
        index += (buffer[index] ?? 0) + 1;
      }
      index += 1;
      continue;
    }

    if (byte === 0x2c) {
      const imageStart = index;
      const imagePacked = buffer[index + 9] ?? 0;
      index += 10;

      if ((imagePacked & 0x80) !== 0) {
        index += 3 * 2 ** ((imagePacked & 0x07) + 1);
      }

      index += 1;
      while ((buffer[index] ?? 0) > 0) {
        index += (buffer[index] ?? 0) + 1;
      }
      index += 1;

      frames.push({
        delayCentiseconds,
        imageData: buffer.subarray(imageStart, index)
      });
      continue;
    }

    if (byte === 0x3b) {
      break;
    }

    index += 1;
  }

  return frames;
}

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
      layers: Array<{ ty: number; nm?: string; op: number }>;
    };
    expect(source.w).toBe(1200);
    expect(source.h).toBe(630);
    expect(source.op).toBe(150);
    expect(source.layers.length).toBeGreaterThan(6);
    expect(source.layers.some((layer) => layer.ty === 5)).toBe(true);
    expect(source.layers.every((layer) => layer.op === source.op)).toBe(true);
    expect(
      source.layers.filter((layer) => {
        const position = layer.ks["p"] as { a?: number } | undefined;
        const opacity = layer.ks["o"] as { a?: number } | undefined;

        return position?.a === 1 || opacity?.a === 1;
      })
    ).toHaveLength(3);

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

  it("renders generated recipe source with visible composed content", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-recipe-render-"));
    const sourcePath = join(cwd, ".github/readme/hero.json");
    const storyboardPath = join(cwd, ".github/readme/storyboard.json");
    const gifPath = join(cwd, ".github/readme/hero.gif");
    const posterPath = join(cwd, ".github/readme/poster.png");

    await renderRecipeSource({
      creativeBrief,
      routeSelection: selection,
      sourcePath,
      storyboardPath
    });

    await renderReadmeAssets({
      sourcePath,
      gifPath,
      posterPath,
      width: creativeBrief.outputs.width,
      height: creativeBrief.outputs.height,
      durationSeconds: creativeBrief.outputs.durationSeconds
    });

    await expect(
      countPixelsDifferentFromFirstOpaquePixel(posterPath)
    ).resolves.toBeGreaterThan(50000);

    const frames = readGifFrameMetadata(await readFile(gifPath));
    expect(frames.length).toBeGreaterThan(1);
    expect(
      frames.some((frame) => !frame.imageData.equals(frames[0]?.imageData ?? Buffer.alloc(0)))
    ).toBe(true);

    const firstFrame = await renderLottieFramePixels(
      sourcePath,
      0,
      creativeBrief.outputs.width,
      creativeBrief.outputs.height
    );
    const middleFrame = await renderLottieFramePixels(
      sourcePath,
      75,
      creativeBrief.outputs.width,
      creativeBrief.outputs.height
    );
    expect(countDifferentPixels(firstFrame, middleFrame)).toBeGreaterThan(1000);
  });

  it("scales recipe geometry to non-default creative brief dimensions", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-recipe-scale-"));
    const sourcePath = join(cwd, ".github/readme/hero.json");
    const storyboardPath = join(cwd, ".github/readme/storyboard.json");
    const smallBrief: CreativeBrief = {
      ...creativeBrief,
      outputs: {
        ...creativeBrief.outputs,
        width: 600,
        height: 315
      }
    };

    await renderRecipeSource({
      creativeBrief: smallBrief,
      routeSelection: selection,
      sourcePath,
      storyboardPath
    });

    const source = JSON.parse(await readFile(sourcePath, "utf8")) as {
      w: number;
      h: number;
      layers: Array<{
        nm?: string;
        ks: { p?: { k?: number[] } };
        shapes?: Array<{ it?: Array<{ ty?: string; s?: { k?: number[] } }> }>;
        t?: { d?: { k?: Array<{ s?: { s?: number; sz?: number[] } }> } };
      }>;
    };
    const byName = new Map(source.layers.map((layer) => [layer.nm, layer]));
    const previewSurface = byName.get("Preview Surface");
    const previewRect = previewSurface?.shapes?.[0]?.it?.find((item) => item.ty === "rc");
    const title = byName.get("Title");
    const titleText = title?.t?.d?.k?.[0]?.s;

    expect(source.w).toBe(600);
    expect(source.h).toBe(315);
    expect(previewSurface?.ks.p?.k).toEqual([300, 186, 0]);
    expect(previewRect?.s?.k).toEqual([515, 195]);
    expect(title?.ks.p?.k).toEqual([75, 41, 0]);
    expect(titleText?.s).toBe(21);
    expect(titleText?.sz).toEqual([280, 31.5]);
  });

  it("keeps generated text short and in separated layout regions", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-recipe-layout-"));
    const sourcePath = join(cwd, ".github/readme/hero.json");
    const storyboardPath = join(cwd, ".github/readme/storyboard.json");
    const longBrief: CreativeBrief = {
      ...creativeBrief,
      project: {
        ...creativeBrief.project,
        title: "Beautiful README creates animated repository previews with polished terminal craft",
        summary:
          "Create high-quality animated hero assets for GitHub README files with deterministic Lottie recipes and review-safe visual output."
      },
      direction: {
        ...creativeBrief.direction,
        prompt: "premium terminal craft with readable labels and generous spacing"
      }
    };

    await renderRecipeSource({
      creativeBrief: longBrief,
      routeSelection: selection,
      sourcePath,
      storyboardPath
    });

    const source = JSON.parse(await readFile(sourcePath, "utf8")) as {
      layers: Array<{
        nm?: string;
        ks: { p?: { k?: number[] } };
        t?: { d?: { k?: Array<{ s?: { t?: string; sz?: number[] } }> } };
      }>;
    };
    const byName = new Map(source.layers.map((layer) => [layer.nm, layer]));
    const title = byName.get("Title");
    const summary = byName.get("Summary");
    const prompt = byName.get("Prompt");
    const readmeLabel = byName.get("README Label");
    const heroLabel = byName.get("Hero Label");
    const coreLabel = byName.get("Core Label");

    expect(title?.ks.p?.k?.[1]).toBeLessThan(125);
    expect(summary?.ks.p?.k?.[1]).toBeLessThan(170);
    expect(readmeLabel?.ks.p?.k?.[1]).toBeGreaterThan(220);
    expect(heroLabel?.ks.p?.k?.[1]).toBeGreaterThan(220);
    expect(coreLabel?.ks.p?.k?.[0]).toBeGreaterThan(540);
    expect(coreLabel?.ks.p?.k?.[0]).toBeLessThan(660);

    expect(title?.t?.d?.k?.[0]?.s?.t?.length).toBeLessThanOrEqual(30);
    expect(summary?.t?.d?.k?.[0]?.s?.t?.length).toBeLessThanOrEqual(62);
    expect(prompt?.t?.d?.k?.[0]?.s?.t?.length).toBeLessThanOrEqual(34);
    expect(prompt?.t?.d?.k?.[0]?.s?.sz?.[0]).toBeLessThanOrEqual(320);
    expect(prompt?.ks.p?.k?.[0]).toBeGreaterThan(470);
    expect(prompt?.ks.p?.k?.[1]).toBeGreaterThan(494);
    expect(prompt?.ks.p?.k?.[1]).toBeLessThan(545);
  });

  it("uses the brief duration for every layer out point", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-recipe-duration-"));
    const sourcePath = join(cwd, ".github/readme/hero.json");
    const storyboardPath = join(cwd, ".github/readme/storyboard.json");
    const shortBrief: CreativeBrief = {
      ...creativeBrief,
      outputs: {
        ...creativeBrief.outputs,
        durationSeconds: 3
      }
    };

    await renderRecipeSource({
      creativeBrief: shortBrief,
      routeSelection: selection,
      sourcePath,
      storyboardPath
    });

    const source = JSON.parse(await readFile(sourcePath, "utf8")) as {
      op: number;
      layers: Array<{ op: number }>;
    };

    expect(source.op).toBe(90);
    expect(source.layers.every((layer) => layer.op === 90)).toBe(true);
  });

  it("rejects non-recipe route selections", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-recipe-route-"));
    const creatorSelection: RouteSelection = {
      requestedRoute: "creator",
      resolvedRoute: "creator",
      reason: "Lottie Creator MCP was explicitly requested.",
      requiresManualStep: true
    };

    await expect(
      renderRecipeSource({
        creativeBrief,
        routeSelection: creatorSelection,
        sourcePath: join(cwd, ".github/readme/hero.json"),
        storyboardPath: join(cwd, ".github/readme/storyboard.json")
      })
    ).rejects.toThrow("Recipe source rendering requires a recipe route selection");
  });
});
