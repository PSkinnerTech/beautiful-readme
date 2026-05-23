import { createCanvas } from "@napi-rs/canvas";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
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

function transparentPoster(width: number, height: number): Buffer {
  const canvas = createCanvas(width, height);
  return canvas.toBuffer("image/png");
}

async function createValidArtifacts(): Promise<{
  root: string;
  sourcePath: string;
  gifPath: string;
  posterPath: string;
}> {
  const root = await mkdtemp(join(tmpdir(), "beautiful-readme-quality-"));
  const sourcePath = join(root, "hero.json");
  const gifPath = join(root, "hero.gif");
  const posterPath = join(root, "poster.png");

  await writeFile(sourcePath, JSON.stringify({ v: "5.7.4", layers: [] }));
  await writeFile(gifPath, gifHeader(1200, 630));
  await writeFile(posterPath, poster(1200, 630));

  return { root, sourcePath, gifPath, posterPath };
}

function gateStatus(
  report: Awaited<ReturnType<typeof evaluateQualityReport>>,
  id: string
): { status: "pass" | "fail"; severity: "hard" | "soft" } {
  const result = report.gates.find((gate) => gate.id === id);
  expect(result).toBeDefined();
  return {
    status: result?.status ?? "fail",
    severity: result?.severity ?? "hard"
  };
}

describe("quality reports", () => {
  it("passes hard gates for valid README artifacts", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();
    const reportPath = join(root, "quality-report.json");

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
    expect(report.gates.map((gate) => gate.id)).toEqual([
      "source",
      "gif",
      "dimensions",
      "file-size",
      "poster-visible",
      "manual-step"
    ]);

    await writeQualityReport(reportPath, report);
    const json = await readFile(reportPath, "utf8");
    expect(json).toContain('  "summary": {');
    expect(json).toContain('    "passed": true');
    expect(json.endsWith("\n")).toBe(true);
  });

  it("fails hard gates when the GIF dimensions are wrong", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();
    await writeFile(gifPath, gifHeader(640, 360));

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

  it("fails the source gate for a missing source while still returning a report", async () => {
    const { root, gifPath, posterPath } = await createValidArtifacts();

    const report = await evaluateQualityReport({
      route,
      sourcePath: join(root, "missing.json"),
      gifPath,
      posterPath,
      contactSheetPath: join(root, "contact-sheet.png"),
      expectedWidth: 1200,
      expectedHeight: 630,
      maxGifBytes: 8 * 1024 * 1024
    });

    expect(report.summary.passed).toBe(false);
    expect(report.summary.hardFailures).toBe(1);
    expect(gateStatus(report, "source")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics).toMatchObject({
      gifBytes: 32,
      width: 1200,
      height: 630
    });
  });

  it("fails GIF and dimensions gates for an invalid GIF header while still returning a report", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();
    await writeFile(gifPath, Buffer.from("not-a-gif-but-long-enough"));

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
    expect(gateStatus(report, "gif")).toEqual({ status: "fail", severity: "hard" });
    expect(gateStatus(report, "dimensions")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics).toMatchObject({
      gifBytes: 25,
      width: 0,
      height: 0
    });
  });

  it("fails GIF and dimensions gates for a too-short GIF while still returning a report", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();
    await writeFile(gifPath, Buffer.from("GIF89a"));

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
    expect(gateStatus(report, "gif")).toEqual({ status: "fail", severity: "hard" });
    expect(gateStatus(report, "dimensions")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics).toMatchObject({
      gifBytes: 6,
      width: 0,
      height: 0
    });
  });

  it("fails GIF and dimensions gates for a missing GIF while still returning a report", async () => {
    const { root, sourcePath, posterPath } = await createValidArtifacts();

    const report = await evaluateQualityReport({
      route,
      sourcePath,
      gifPath: join(root, "missing.gif"),
      posterPath,
      contactSheetPath: join(root, "contact-sheet.png"),
      expectedWidth: 1200,
      expectedHeight: 630,
      maxGifBytes: 8 * 1024 * 1024
    });

    expect(report.summary.passed).toBe(false);
    expect(gateStatus(report, "gif")).toEqual({ status: "fail", severity: "hard" });
    expect(gateStatus(report, "dimensions")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics).toMatchObject({
      gifBytes: 0,
      width: 0,
      height: 0
    });
  });

  it("fails the file-size gate when the GIF exceeds the byte limit", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();

    const report = await evaluateQualityReport({
      route,
      sourcePath,
      gifPath,
      posterPath,
      contactSheetPath: join(root, "contact-sheet.png"),
      expectedWidth: 1200,
      expectedHeight: 630,
      maxGifBytes: 31
    });

    expect(report.summary.passed).toBe(false);
    expect(gateStatus(report, "file-size")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics.gifBytes).toBe(32);
  });

  it("fails poster-visible for a transparent poster while still returning a report", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();
    await writeFile(posterPath, transparentPoster(1200, 630));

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
    expect(gateStatus(report, "poster-visible")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics.posterVisiblePixels).toBe(0);
    expect(report.metrics.posterColoredPixels).toBe(0);
  });

  it("fails poster-visible for an invalid poster while still returning a report", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();
    await writeFile(posterPath, Buffer.from("not-a-png"));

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
    expect(gateStatus(report, "poster-visible")).toEqual({ status: "fail", severity: "hard" });
    expect(report.metrics.posterVisiblePixels).toBe(0);
    expect(report.metrics.posterColoredPixels).toBe(0);
  });

  it("counts manual routes as soft failures without failing the summary", async () => {
    const { root, sourcePath, gifPath, posterPath } = await createValidArtifacts();

    const report = await evaluateQualityReport({
      route: {
        ...route,
        resolvedRoute: "creator",
        requiresManualStep: true
      },
      sourcePath,
      gifPath,
      posterPath,
      contactSheetPath: join(root, "contact-sheet.png"),
      expectedWidth: 1200,
      expectedHeight: 630,
      maxGifBytes: 8 * 1024 * 1024
    });

    expect(report.summary).toMatchObject({
      passed: true,
      hardFailures: 0,
      softFailures: 1
    });
    expect(gateStatus(report, "manual-step")).toEqual({ status: "fail", severity: "soft" });
  });
});
