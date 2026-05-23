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
