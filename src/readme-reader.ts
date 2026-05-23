import { access, readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { readmeEndMarker, readmeStartMarker } from "./constants.js";
import type { ReadmeContext, ReadmeReaderOptions } from "./types.js";

function firstMarkdownHeading(content: string): string | undefined {
  const line = content.split(/\r?\n/).find((value) => /^#\s+/.test(value.trim()));
  return line?.trim().replace(/^#\s+/, "").trim();
}

function firstParagraph(content: string): string {
  let inCodeFence = false;
  let inGeneratedBlock = false;
  const paragraphs: string[] = [];
  let current: string[] = [];

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (trimmed === readmeStartMarker) {
      inGeneratedBlock = true;
      current = [];
      continue;
    }

    if (trimmed === readmeEndMarker) {
      inGeneratedBlock = false;
      continue;
    }

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      current = [];
      continue;
    }

    if (inCodeFence || inGeneratedBlock || trimmed.startsWith("#")) {
      continue;
    }

    if (!trimmed) {
      if (current.length > 0) {
        paragraphs.push(current.join(" ").replace(/\s+/g, " ").trim());
        current = [];
      }
      continue;
    }

    current.push(trimmed);
  }

  if (current.length > 0) {
    paragraphs.push(current.join(" ").replace(/\s+/g, " ").trim());
  }

  return paragraphs.find(Boolean) ?? "A GitHub project with a README.";
}

export async function readReadmeContext(options: ReadmeReaderOptions): Promise<ReadmeContext> {
  const readmePath = resolve(options.cwd, options.readmePath ?? "README.md");

  try {
    await access(readmePath);
  } catch {
    throw new Error(`README.md was not found at ${readmePath}`);
  }

  const content = await readFile(readmePath, "utf8");

  return {
    path: readmePath,
    title: firstMarkdownHeading(content) ?? basename(options.cwd),
    summary: firstParagraph(content),
    content
  };
}
