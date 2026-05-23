import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { briefProject, createProject, finalizeProject } from "../src/workflows.js";

const fixturesDir = new URL("./fixtures/", import.meta.url);

async function makeProject(): Promise<string> {
  const cwd = await mkdtemp(join(tmpdir(), "beautiful-readme-workflow-"));
  await writeFile(
    join(cwd, "README.md"),
    "# Beautiful README\n\nCreate animated hero assets for GitHub README files."
  );
  return cwd;
}

describe("briefProject", () => {
  it("writes brief and Lottie Creator prompt", async () => {
    const cwd = await makeProject();

    const result = await briefProject({
      cwd,
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    expect(result.briefPath).toBe(join(cwd, ".github/readme/brief.json"));
    expect(result.promptPath).toBe(join(cwd, ".github/readme/lottie-creator-prompt.md"));
    expect(await readFile(result.briefPath, "utf8")).toContain("Beautiful README");
    expect(await readFile(result.promptPath, "utf8")).toContain("Expected export path");
  });

  it("returns absolute paths when cwd is relative", async () => {
    const absoluteCwd = await makeProject();
    const relativeCwd = relative(process.cwd(), absoluteCwd);

    const result = await briefProject({
      cwd: relativeCwd,
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    expect(isAbsolute(result.briefPath)).toBe(true);
    expect(isAbsolute(result.promptPath)).toBe(true);
    expect(result.briefPath).toBe(join(absoluteCwd, ".github/readme/brief.json"));
    expect(result.promptPath).toBe(join(absoluteCwd, ".github/readme/lottie-creator-prompt.md"));

    await rm(absoluteCwd, { recursive: true, force: true });
  });
});

describe("createProject", () => {
  it("returns an agent handoff payload", async () => {
    const cwd = await makeProject();

    const result = await createProject({
      cwd,
      designPrompt: "sleek dark-mode animation with terminal energy"
    });

    expect(result.nextStep).toBe("lottie_creator_mcp");
    expect(isAbsolute(result.projectRoot)).toBe(true);
    expect(result.projectRoot).toBe(cwd);
    expect(result.briefPath).toBe(".github/readme/brief.json");
    expect(result.promptPath).toBe(".github/readme/lottie-creator-prompt.md");
    expect(result.expectedExportPath).toBe(".github/readme/hero.json");
  });
});

describe("finalizeProject", () => {
  it("does not patch README when rendering fails", async () => {
    const cwd = await makeProject();
    const before = await readFile(join(cwd, "README.md"), "utf8");

    await expect(
      finalizeProject({
        cwd,
        sourcePath: join(cwd, ".github/readme/missing.json")
      })
    ).rejects.toThrow("The Lottie export is missing");

    expect(await readFile(join(cwd, "README.md"), "utf8")).toBe(before);
  });

  it("does not render assets when README markers are malformed", async () => {
    const cwd = await makeProject();
    const source = join(cwd, ".github/readme/hero.json");
    await import("node:fs/promises").then(({ mkdir }) =>
      mkdir(join(cwd, ".github/readme"), { recursive: true })
    );
    await copyFile(new URL("sample-lottie.json", fixturesDir), source);
    await writeFile(
      join(cwd, "README.md"),
      "# Beautiful README\n\n<!-- beautiful-readme:start -->\nBody"
    );

    await expect(finalizeProject({ cwd, sourcePath: source })).rejects.toThrow(
      "Existing README markers are malformed"
    );

    await expect(readFile(join(cwd, ".github/readme/hero.gif"))).rejects.toThrow();
    await expect(readFile(join(cwd, ".github/readme/poster.png"))).rejects.toThrow();
  });

  it("renders assets and patches README after successful render", async () => {
    const cwd = await makeProject();
    const source = join(cwd, ".github/readme/hero.json");
    await import("node:fs/promises").then(({ mkdir }) =>
      mkdir(join(cwd, ".github/readme"), { recursive: true })
    );
    await copyFile(new URL("sample-lottie.json", fixturesDir), source);

    const result = await finalizeProject({ cwd, sourcePath: source });
    const readme = await readFile(join(cwd, "README.md"), "utf8");

    expect(result.gifPath).toBe(join(cwd, ".github/readme/hero.gif"));
    expect(result.posterPath).toBe(join(cwd, ".github/readme/poster.png"));
    expect(readme).toContain("<!-- beautiful-readme:start -->");
    expect(readme).toContain('<img src=".github/readme/hero.gif"');
  });
});
