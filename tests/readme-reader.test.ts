import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { readReadmeContext } from "../src/readme-reader.js";

const fixturesDir = new URL("./fixtures/", import.meta.url);

describe("readReadmeContext", () => {
  let cwd: string;

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-"));
  });

  it("extracts title and summary from README.md", async () => {
    const source = await readFile(new URL("basic-readme.md", fixturesDir), "utf8");
    await writeFile(join(cwd, "README.md"), source);

    const context = await readReadmeContext({ cwd });

    expect(context.path).toBe(join(cwd, "README.md"));
    expect(context.title).toBe("Beautiful README");
    expect(context.summary).toBe(
      "Create animated hero assets for GitHub README files using Lottie Creator MCP."
    );
  });

  it("uses the directory name when README has no heading", async () => {
    const source = await readFile(new URL("no-title-readme.md", fixturesDir), "utf8");
    await writeFile(join(cwd, "README.md"), source);

    const context = await readReadmeContext({ cwd });

    expect(context.title).toMatch(/^beautiful-readme-/);
    expect(context.summary).toBe("Create animated hero assets without a markdown title.");
  });

  it("throws a clear error when README.md is missing", async () => {
    await expect(readReadmeContext({ cwd })).rejects.toThrow("README.md was not found");
  });

  it("ignores an existing generated hero block when extracting the summary", async () => {
    await writeFile(
      join(cwd, "README.md"),
      [
        "# Beautiful README",
        "",
        "<!-- beautiful-readme:start -->",
        '<p align="center">',
        '  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />',
        "</p>",
        "<!-- beautiful-readme:end -->",
        "",
        "Create high-quality animated hero assets for GitHub README files."
      ].join("\n")
    );

    const context = await readReadmeContext({ cwd });

    expect(context.summary).toBe(
      "Create high-quality animated hero assets for GitHub README files."
    );
  });
});
