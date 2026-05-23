import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { QualityReport } from "./types.js";

export interface WriteContactSheetOptions {
  posterPath: string;
  contactSheetPath: string;
  report: QualityReport;
}

const sheetWidth = 1200;
const sheetHeight = 630;
const preview = {
  x: 44,
  y: 126,
  width: 720,
  height: 378
};
const gateTextMaxWidth = 312;

function statusColor(status: "pass" | "fail"): string {
  return status === "pass" ? "#73f1dd" : "#ff8a6a";
}

function fitText(
  context: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  text: string,
  maxWidth: number
): string {
  if (context.measureText(text).width <= maxWidth) {
    return text;
  }

  const ellipsis = "...";
  let start = 0;
  let end = text.length;

  while (start < end) {
    const middle = Math.ceil((start + end) / 2);
    const candidate = `${text.slice(0, middle)}${ellipsis}`;

    if (context.measureText(candidate).width <= maxWidth) {
      start = middle;
    } else {
      end = middle - 1;
    }
  }

  return `${text.slice(0, start)}${ellipsis}`;
}

function drawFittedText(
  context: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  text: string,
  x: number,
  y: number,
  maxWidth: number
): void {
  context.fillText(fitText(context, text, maxWidth), x, y);
}

export async function writeContactSheet(options: WriteContactSheetOptions): Promise<void> {
  const poster = await loadImage(await readFile(options.posterPath));
  const canvas = createCanvas(sheetWidth, sheetHeight);
  const context = canvas.getContext("2d");

  context.fillStyle = "#071115";
  context.fillRect(0, 0, sheetWidth, sheetHeight);
  context.fillStyle = "#f2fafa";
  context.font = "700 34px Arial";
  drawFittedText(context, "Beautiful README quality review", 44, 58, 720);

  context.fillStyle = "#9fb8bd";
  context.font = "20px Arial";
  drawFittedText(
    context,
    `${options.report.route.resolvedRoute} route - ${options.report.summary.passed ? "passed" : "failed"}`,
    44,
    92,
    720
  );

  const posterScale = Math.min(preview.width / poster.width, preview.height / poster.height);
  const posterWidth = poster.width * posterScale;
  const posterHeight = poster.height * posterScale;
  const posterX = preview.x + (preview.width - posterWidth) / 2;
  const posterY = preview.y + (preview.height - posterHeight) / 2;
  context.drawImage(poster, posterX, posterY, posterWidth, posterHeight);
  context.strokeStyle = "#24424a";
  context.lineWidth = 2;
  context.strokeRect(preview.x, preview.y, preview.width, preview.height);

  context.fillStyle = "#ffffff";
  context.font = "700 24px Arial";
  drawFittedText(context, "Quality gates", 820, 140, gateTextMaxWidth);

  let y = 182;
  for (const gate of options.report.gates.slice(0, 8)) {
    context.fillStyle = statusColor(gate.status);
    context.fillRect(820, y - 14, 12, 12);
    context.fillStyle = "#e8f3f4";
    context.font = "700 16px Arial";
    drawFittedText(context, gate.label, 844, y, gateTextMaxWidth);
    context.fillStyle = "#9fb8bd";
    context.font = "14px Arial";
    drawFittedText(context, `${gate.severity}: ${gate.details}`, 844, y + 22, gateTextMaxWidth);
    y += 48;
  }

  const hiddenGateCount = Math.max(0, options.report.gates.length - 8);
  if (hiddenGateCount > 0) {
    context.fillStyle = "#9fb8bd";
    context.font = "14px Arial";
    drawFittedText(context, `+${hiddenGateCount} more`, 844, y + 4, gateTextMaxWidth);
  }

  context.fillStyle = "#9fb8bd";
  context.font = "16px Arial";
  drawFittedText(context, `GIF: ${options.report.metrics.gifBytes} bytes`, 44, 552, 720);
  drawFittedText(
    context,
    `Poster pixels: ${options.report.metrics.posterColoredPixels}`,
    44,
    580,
    720
  );

  await mkdir(dirname(options.contactSheetPath), { recursive: true });
  await writeFile(options.contactSheetPath, canvas.toBuffer("image/png"));
}
