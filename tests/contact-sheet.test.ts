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

function reportWithGates(gates: QualityReport["gates"]): QualityReport {
  return {
    ...report,
    gates
  };
}

async function renderedPixels(buffer: Buffer): Promise<{
  width: number;
  height: number;
  pixelAt: (x: number, y: number) => [number, number, number, number];
}> {
  const image = await loadImage(buffer);
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);

  return {
    width: image.width,
    height: image.height,
    pixelAt: (x: number, y: number) => {
      const data = context.getImageData(x, y, 1, 1).data;
      return [data[0], data[1], data[2], data[3]];
    }
  };
}

function expectRgbNear(
  actual: [number, number, number, number],
  expected: [number, number, number],
  tolerance = 2
): void {
  expect(Math.abs(actual[0] - expected[0])).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual[1] - expected[1])).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual[2] - expected[2])).toBeLessThanOrEqual(tolerance);
  expect(actual[3]).toBe(255);
}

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
    const image = await renderedPixels(buffer);
    expect(image.width).toBe(1200);
    expect(image.height).toBe(630);
    expect(buffer.length).toBeGreaterThan(1000);
    expectRgbNear(image.pixelAt(200, 250), [0x73, 0xf1, 0xdd]);
    expectRgbNear(image.pixelAt(826, 174), [0x73, 0xf1, 0xdd]);
    expectRgbNear(image.pixelAt(44, 126), [0x24, 0x42, 0x4a]);
    expectRgbNear(image.pixelAt(30, 126), [0x07, 0x11, 0x15]);
  });

  it("renders fail gate color and succeeds with long gate copy", async () => {
    const root = await mkdtemp(join(tmpdir(), "beautiful-readme-contact-"));
    const posterPath = join(root, "poster.png");
    const contactSheetPath = join(root, "nested", "contact-sheet.png");
    await writeFile(posterPath, poster());

    await writeContactSheet({
      posterPath,
      contactSheetPath,
      report: reportWithGates([
        {
          id: "dimensions",
          label: "GIF dimensions match README contract",
          status: "pass",
          severity: "hard",
          details: "1200x630"
        },
        {
          id: "poster-visible",
          label:
            "This intentionally long gate label should be fitted before it reaches the edge of the contact sheet",
          status: "fail",
          severity: "hard",
          details:
            "This intentionally long detail string should also be fitted deterministically without overflowing the review panel."
        },
        ...Array.from({ length: 8 }, (_, index) => ({
          id: `soft-${index}`,
          label: `Additional soft gate ${index}`,
          status: "pass" as const,
          severity: "soft" as const,
          details: "Extra gate used to exercise the hidden gate count marker."
        }))
      ])
    });

    const buffer = await readFile(contactSheetPath);
    const image = await renderedPixels(buffer);
    expect(image.width).toBe(1200);
    expect(image.height).toBe(630);
    expect(buffer.length).toBeGreaterThan(1000);
    expectRgbNear(image.pixelAt(826, 222), [0xff, 0x8a, 0x6a]);
  });
});
