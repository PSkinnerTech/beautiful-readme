#!/usr/bin/env node
import { Command } from "commander";
import { briefProject, createProject, finalizeProject } from "./workflows.js";

const program = new Command();

program
  .name("beautiful-readme")
  .description("Create beautiful README hero animations with Lottie Creator MCP.")
  .version("0.1.0");

program
  .command("brief")
  .description("Read README.md and create a Lottie Creator MCP motion brief.")
  .requiredOption("--prompt <prompt>", "design prompt for the README animation")
  .action(async (options: { prompt: string }) => {
    const result = await briefProject({ cwd: process.cwd(), designPrompt: options.prompt });
    console.log(`Wrote ${result.briefPath}`);
    console.log(`Wrote ${result.promptPath}`);
    console.log("");
    console.log("Open Lottie Creator with MCP enabled.");
    console.log("Ask your MCP-capable assistant to run the saved prompt.");
    console.log("After export, run:");
    console.log("beautiful-readme finalize .github/readme/hero.json");
  });

program
  .command("create")
  .description("Create a brief and emit the Codex agent handoff payload.")
  .requiredOption("--prompt <prompt>", "design prompt for the README animation")
  .action(async (options: { prompt: string }) => {
    const result = await createProject({ cwd: process.cwd(), designPrompt: options.prompt });
    console.log(JSON.stringify(result, null, 2));
  });

program
  .command("finalize")
  .description("Render README-safe assets from an exported Lottie source and patch README.md.")
  .argument("<source>", "exported Lottie JSON or .lottie source")
  .action(async (source: string) => {
    const result = await finalizeProject({ cwd: process.cwd(), sourcePath: source });
    console.log(`Wrote ${result.gifPath}`);
    console.log(`Wrote ${result.posterPath}`);
    console.log(`Updated ${result.readmePath}`);
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
