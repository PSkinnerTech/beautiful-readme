import { DotLottie } from "@lottiefiles/dotlottie-web";
import { Canvas, createCanvas } from "@napi-rs/canvas";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname } from "node:path";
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

type LottieData = string | ArrayBuffer | Record<string, unknown>;

const FPS = 25;
const FRAME_DELAY_MS = 40;
const LOAD_TIMEOUT_MS = 5000;
const RENDER_TIMEOUT_MS = 5000;

interface RenderContentStats {
  foregroundPixels: number;
  visiblePixels: number;
}

function installNodeCanvasShim(): void {
  if (!("HTMLCanvasElement" in globalThis)) {
    Reflect.set(globalThis, "HTMLCanvasElement", Canvas);
  }
}

async function ensureSourceExists(path: string): Promise<void> {
  try {
    await access(path);
  } catch {
    throw new Error(`The Lottie export is missing at ${path}`);
  }
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer;
}

async function readLottieData(sourcePath: string): Promise<LottieData> {
  const source = await readFile(sourcePath);

  if (extname(sourcePath).toLowerCase() === ".json") {
    try {
      return JSON.parse(source.toString("utf8")) as Record<string, unknown>;
    } catch {
      throw new Error("The Lottie source is invalid");
    }
  }

  return toArrayBuffer(source);
}

function waitForLoad(dotLottie: DotLottie): Promise<void> {
  if (dotLottie.isLoaded) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("The Lottie source is invalid"));
    }, LOAD_TIMEOUT_MS);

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
    }, RENDER_TIMEOUT_MS);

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

async function seekFrame(dotLottie: DotLottie, frame: number): Promise<void> {
  if (Math.round(dotLottie.currentFrame) === frame) {
    await new Promise<void>((resolve) => setImmediate(resolve));
    return;
  }

  const rendered = waitForRender(dotLottie);
  dotLottie.setFrame(frame);
  await rendered;
}

function getRenderContentStats(imageData: Uint8ClampedArray): RenderContentStats {
  const backgroundRed = imageData[0] ?? 0;
  const backgroundGreen = imageData[1] ?? 0;
  const backgroundBlue = imageData[2] ?? 0;
  const backgroundAlpha = imageData[3] ?? 0;
  let foregroundPixels = 0;
  let visiblePixels = 0;

  for (let index = 0; index < imageData.length; index += 4) {
    const red = imageData[index] ?? 0;
    const green = imageData[index + 1] ?? 0;
    const blue = imageData[index + 2] ?? 0;
    const alpha = imageData[index + 3] ?? 0;

    if (alpha > 0) {
      visiblePixels += 1;
    }

    if (
      alpha > 0 &&
      (red !== backgroundRed ||
        green !== backgroundGreen ||
        blue !== backgroundBlue ||
        alpha !== backgroundAlpha)
    ) {
      foregroundPixels += 1;
    }
  }

  return { foregroundPixels, visiblePixels };
}

export async function renderReadmeAssets(
  options: RenderReadmeAssetsOptions
): Promise<RenderReadmeAssetsResult> {
  await ensureSourceExists(options.sourcePath);
  await mkdir(dirname(options.gifPath), { recursive: true });
  await mkdir(dirname(options.posterPath), { recursive: true });

  const sourceData = await readLottieData(options.sourcePath);
  installNodeCanvasShim();

  const canvas = createCanvas(options.width, options.height);
  const context = canvas.getContext("2d");
  const dotLottie = new DotLottie({
    autoplay: false,
    canvas: canvas as unknown as HTMLCanvasElement,
    data: sourceData,
    layout: { fit: "fill" },
    loop: false,
    renderConfig: {
      autoResize: false,
      devicePixelRatio: 1
    }
  });

  try {
    await waitForLoad(dotLottie);

    const animationFrames = Math.max(1, Math.floor(dotLottie.totalFrames));
    const gifFrames = Math.max(1, Math.round(options.durationSeconds * FPS));
    const encoder = new GIFEncoder(options.width, options.height, {
      highWaterMark: options.width * options.height * 8
    });
    const gifChunks: Buffer[] = [];
    let posterBuffer: Buffer | undefined;
    let foregroundPixels = 0;
    let visiblePixels = 0;

    encoder.on("data", (chunk: Buffer) => {
      gifChunks.push(Buffer.from(chunk));
    });
    encoder.setRepeat(0);
    encoder.setDelay(FRAME_DELAY_MS);
    encoder.setDispose(2);
    encoder.setQuality(12);
    encoder.writeHeader();

    for (let index = 0; index < gifFrames; index += 1) {
      const frame = Math.min(
        animationFrames - 1,
        Math.round((index / gifFrames) * animationFrames)
      );

      await seekFrame(dotLottie, frame);

      if (index === 0) {
        posterBuffer = canvas.toBuffer("image/png");
      }

      const image = context.getImageData(0, 0, options.width, options.height);
      const stats = getRenderContentStats(image.data);
      foregroundPixels += stats.foregroundPixels;
      visiblePixels += stats.visiblePixels;
      encoder.addFrame(image.data);
    }

    if (visiblePixels === 0 || foregroundPixels === 0 || !posterBuffer) {
      throw new Error("The Lottie render produced blank output");
    }

    encoder.finish();
    await writeFile(options.posterPath, posterBuffer);
    await writeFile(options.gifPath, Buffer.concat(gifChunks));
  } finally {
    dotLottie.destroy();
  }

  return {
    gifPath: options.gifPath,
    posterPath: options.posterPath
  };
}
