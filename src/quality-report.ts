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

interface ArtifactProbe {
  exists: boolean;
  bytes: number;
  buffer?: Buffer;
  error?: string;
}

interface GifProbe {
  valid: boolean;
  width: number;
  height: number;
  error?: string;
}

interface PosterStats {
  visiblePixels: number;
  coloredPixels: number;
  error?: string;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function probeArtifact(path: string, includeBuffer = false): Promise<ArtifactProbe> {
  try {
    if (includeBuffer) {
      const buffer = await readFile(path);
      return {
        exists: true,
        bytes: buffer.length,
        buffer
      };
    }

    return {
      exists: true,
      bytes: (await stat(path)).size
    };
  } catch (error) {
    return {
      exists: false,
      bytes: 0,
      error: errorMessage(error)
    };
  }
}

function readGifDimensions(buffer: Buffer | undefined): GifProbe {
  if (!buffer) {
    return {
      valid: false,
      width: 0,
      height: 0,
      error: "GIF artifact is missing"
    };
  }

  if (buffer.length < 10) {
    return {
      valid: false,
      width: 0,
      height: 0,
      error: `GIF header is too short: ${buffer.length} bytes`
    };
  }

  const signature = buffer.subarray(0, 6).toString("ascii");

  if (signature !== "GIF87a" && signature !== "GIF89a") {
    return {
      valid: false,
      width: 0,
      height: 0,
      error: `Invalid GIF signature: ${signature}`
    };
  }

  return {
    valid: true,
    width: buffer.readUInt16LE(6),
    height: buffer.readUInt16LE(8)
  };
}

async function readPosterStats(posterPath: string): Promise<PosterStats> {
  let image;

  try {
    image = await loadImage(await readFile(posterPath));
  } catch (error) {
    return {
      visiblePixels: 0,
      coloredPixels: 0,
      error: errorMessage(error)
    };
  }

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
  const source = await probeArtifact(options.sourcePath);
  const gif = await probeArtifact(options.gifPath, true);
  const dimensions = readGifDimensions(gif.buffer);
  const posterStats = await readPosterStats(options.posterPath);

  const gates = [
    gate(
      "source",
      "Source artifact exists",
      "hard",
      source.exists && source.bytes > 0,
      source.exists ? `${source.bytes} bytes` : `missing: ${source.error ?? "unknown error"}`
    ),
    gate(
      "gif",
      "GIF artifact exists",
      "hard",
      gif.exists && gif.bytes > 0 && dimensions.valid,
      gif.exists
        ? dimensions.valid
          ? `${gif.bytes} bytes`
          : `${gif.bytes} bytes; ${dimensions.error ?? "invalid GIF"}`
        : `missing: ${gif.error ?? "unknown error"}`
    ),
    gate(
      "dimensions",
      "GIF dimensions match README contract",
      "hard",
      dimensions.valid &&
        dimensions.width === options.expectedWidth &&
        dimensions.height === options.expectedHeight,
      dimensions.valid ? `${dimensions.width}x${dimensions.height}` : dimensions.error ?? "invalid GIF"
    ),
    gate(
      "file-size",
      "GIF file size is within hard limit",
      "hard",
      gif.bytes <= options.maxGifBytes,
      `${gif.bytes} of ${options.maxGifBytes} bytes`
    ),
    gate(
      "poster-visible",
      "Poster frame is nonblank",
      "hard",
      posterStats.visiblePixels > 0 && posterStats.coloredPixels > 0,
      posterStats.error
        ? `invalid poster: ${posterStats.error}`
        : `${posterStats.coloredPixels} colored pixels`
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
      gifBytes: gif.bytes,
      width: dimensions.width,
      height: dimensions.height,
      posterVisiblePixels: posterStats.visiblePixels,
      posterColoredPixels: posterStats.coloredPixels
    },
    gates
  };
}

export async function writeQualityReport(
  path: string,
  report: QualityReport
): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
}
