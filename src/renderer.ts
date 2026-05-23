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

const FPS = 30;
const LOAD_TIMEOUT_MS = 5000;
const RENDER_TIMEOUT_MS = 5000;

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

    encoder.on("data", (chunk: Buffer) => {
      gifChunks.push(Buffer.from(chunk));
    });
    encoder.setRepeat(0);
    encoder.setDelay(1000 / FPS);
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
        await writeFile(options.posterPath, canvas.toBuffer("image/png"));
      }

      const image = context.getImageData(0, 0, options.width, options.height);
      encoder.addFrame(image.data);
    }

    encoder.finish();
    await writeFile(options.gifPath, Buffer.concat(gifChunks));
  } finally {
    dotLottie.destroy();
  }

  return {
    gifPath: options.gifPath,
    posterPath: options.posterPath
  };
}
