import { readmeEndMarker, readmeStartMarker } from "./constants.js";

export function buildReadmeHeroBlock(gifPath: string): string {
  return [
    readmeStartMarker,
    '<p align="center">',
    `  <img src="${gifPath}" alt="Animated project overview" width="100%" />`,
    "</p>",
    readmeEndMarker
  ].join("\n");
}

export function patchReadmeContent(content: string, gifPath: string): string {
  const block = buildReadmeHeroBlock(gifPath);
  const starts = [...content.matchAll(new RegExp(escapeRegExp(readmeStartMarker), "g"))].map(
    (match) => match.index
  );
  const ends = [...content.matchAll(new RegExp(escapeRegExp(readmeEndMarker), "g"))].map(
    (match) => match.index
  );
  const start = starts[0] ?? -1;
  const end = ends[0] ?? -1;

  if (starts.length !== ends.length || starts.length > 1 || ends.length > 1 || (start !== -1 && end < start)) {
    throw new Error("Existing README markers are malformed");
  }

  if (start !== -1 && end !== -1) {
    const before = content.slice(0, start).replace(/\s+$/, "");
    const after = content.slice(end + readmeEndMarker.length).replace(/^\s+/, "");
    return `${before}\n\n${block}\n\n${after}`.trimEnd();
  }

  const lines = content.split(/\r?\n/);
  const titleIndex = lines.findIndex((line) => /^#\s+/.test(line.trim()));

  if (titleIndex === -1) {
    return `${block}\n\n${content}`.trimEnd();
  }

  const before = lines.slice(0, titleIndex + 1).join("\n");
  const after = lines.slice(titleIndex + 1).join("\n").trimStart();
  return `${before}\n\n${block}\n\n${after}`.trimEnd();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
