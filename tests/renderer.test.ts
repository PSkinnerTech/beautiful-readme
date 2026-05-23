import { createCanvas, loadImage } from "@napi-rs/canvas";
import { copyFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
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

async function readPngPixelStats(
  buffer: Buffer
): Promise<{ coloredPixels: number; visiblePixels: number }> {
  const image = await loadImage(buffer);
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

  return { coloredPixels, visiblePixels };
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

function blankLottie(): Record<string, unknown> {
  return {
    v: "5.7.4",
    fr: 30,
    ip: 0,
    op: 60,
    w: 1200,
    h: 630,
    nm: "Blank Fixture",
    ddd: 0,
    assets: [],
    layers: []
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

    const posterStats = await readPngPixelStats(posterBuffer);
    expect(posterStats.visiblePixels).toBeGreaterThan(0);
    expect(posterStats.coloredPixels).toBeGreaterThan(0);

    const frames = readGifFrameMetadata(gifBuffer);
    expect(frames).toHaveLength(50);
    expect(frames.every((frame) => frame.delayCentiseconds === 4)).toBe(true);
    expect(
      frames.some((frame) => !frame.imageData.equals(frames[0]?.imageData ?? Buffer.alloc(0)))
    ).toBe(true);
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

  it("rejects blank Lottie output", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-render-"));
    const source = join(cwd, "blank.json");
    await writeFile(source, JSON.stringify(blankLottie()), "utf8");

    await expect(
      renderReadmeAssets({
        sourcePath: source,
        gifPath: join(cwd, "hero.gif"),
        posterPath: join(cwd, "poster.png"),
        width: 1200,
        height: 630,
        durationSeconds: 2
      })
    ).rejects.toThrow("The Lottie render produced blank output");
  });

  it("throws a clear error when JSON source is invalid", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-render-"));
    const source = join(cwd, "invalid.json");
    await writeFile(source, "{not-json", "utf8");

    await expect(
      renderReadmeAssets({
        sourcePath: source,
        gifPath: join(cwd, "hero.gif"),
        posterPath: join(cwd, "poster.png"),
        width: 1200,
        height: 630,
        durationSeconds: 2
      })
    ).rejects.toThrow("The Lottie source is invalid");
  });

  it("throws a clear error when dotLottie bytes are invalid", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-render-"));
    const source = join(cwd, "invalid.lottie");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await writeFile(source, Buffer.from("not-a-dotlottie"));

    try {
      await expect(
        renderReadmeAssets({
          sourcePath: source,
          gifPath: join(cwd, "hero.gif"),
          posterPath: join(cwd, "poster.png"),
          width: 1200,
          height: 630,
          durationSeconds: 2
        })
      ).rejects.toThrow("The Lottie source is invalid");
    } finally {
      consoleError.mockRestore();
    }
  });
});
