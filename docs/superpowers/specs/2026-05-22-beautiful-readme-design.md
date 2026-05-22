# Beautiful README Design

Date: 2026-05-22
Status: Approved for implementation planning

## Purpose

Beautiful README is a local CLI that creates high-quality animated hero assets for GitHub `README.md` files. The tool reads the existing README for project context, combines it with a user-provided design prompt, delegates animation authoring to Lottie Creator MCP, renders README-safe media, and inserts the result back into the README.

The first version optimizes for a simple, reliable flow:

1. Read `README.md`.
2. Generate a structured motion brief.
3. Create a Lottie Creator MCP prompt.
4. Use Lottie Creator MCP to produce the animation source.
5. Render a GIF and poster image.
6. Insert a centered hero block into `README.md`.

## Goals

- Support a high-quality Codex-driven flow where Codex can call the CLI, drive Lottie Creator MCP, and finalize the README asset in one coordinated session.
- Support a standalone CLI flow where the user can generate a brief and MCP prompt, run that prompt in any MCP-capable assistant, then resume with a finalize command.
- Keep deterministic responsibilities inside the CLI: README reading, brief generation, prompt generation, output path management, rendering, validation, and README patching.
- Keep animation authoring inside Lottie Creator MCP, where the quality bar can be higher than a static local template system.
- Produce assets that render safely in GitHub markdown.

## Non-Goals

- No GitHub Action in the MVP.
- No section-level animations in the MVP.
- No dark/light theme variants in the MVP.
- No full repo analysis beyond `README.md` in the MVP.
- No live Lottie player embed in GitHub README markdown.
- No requirement that users understand Lottie, dotLottie, ThorVG, or MCP internals.

## User-Facing Commands

The MVP exposes two explicit commands and one agent-friendly convenience command.

```bash
beautiful-readme brief --prompt "sleek dark-mode animation with terminal energy"
beautiful-readme finalize .github/readme/hero.json
beautiful-readme create --prompt "sleek dark-mode animation with terminal energy"
```

### `brief`

`brief` is the standalone-safe command. It reads `README.md`, writes `.github/readme/brief.json`, and writes `.github/readme/lottie-creator-prompt.md`. The prompt is designed to be pasted into Codex, Claude, Cursor, or another MCP-capable assistant with Lottie Creator MCP enabled.

### `finalize`

`finalize` is deterministic. It accepts an exported Lottie JSON or `.lottie` source file, validates it, renders `.github/readme/hero.gif`, renders `.github/readme/poster.png`, and patches `README.md` between stable markers.

If rendering or validation fails, `finalize` does not touch `README.md`.

### `create`

`create` is the Codex-friendly convenience flow. It runs the same brief-generation logic, emits an agent handoff payload, expects an MCP-capable agent to drive Lottie Creator, then resumes with the same finalize behavior.

The project should be designed so `create` is composition over special behavior:

```text
create = brief + agent authoring step + finalize
```

## Architecture

Beautiful README has one shared pipeline with two authoring modes.

```text
README.md
  +
design prompt
  |
  v
ReadmeReader
  |
  v
BriefBuilder
  |
  v
LottiePromptBuilder
  |
  +--> Codex mode: agent drives Lottie Creator MCP
  |
  +--> Standalone mode: user copies prompt into MCP-capable assistant
  |
  v
Renderer
  |
  v
ReadmePatcher
```

### Components

`ReadmeReader` locates and reads `README.md` from the current working directory unless a path is explicitly provided.

`BriefBuilder` extracts a compact project summary from the README and combines it with the user's design prompt into a structured motion brief.

`LottiePromptBuilder` turns the brief into an explicit Lottie Creator MCP prompt with dimensions, duration, loop behavior, visual direction, accessibility constraints, and expected export path.

`Renderer` converts the exported Lottie JSON or `.lottie` source into a README-safe GIF and poster PNG.

`ReadmePatcher` inserts or replaces the generated hero block in `README.md` using stable markers.

`CliCommands` wires the shared pipeline into `brief`, `finalize`, and `create`.

## File Layout

The MVP writes generated files under `.github/readme/`.

```text
.github/readme/
  brief.json
  lottie-creator-prompt.md
  hero.json
  hero.gif
  poster.png
```

`brief.json` is the structured motion brief.

`lottie-creator-prompt.md` is the human-readable MCP handoff prompt.

`hero.json` is the exported Lottie source for the MVP. `.lottie` can be accepted by `finalize`, but `hero.json` remains the default documented source path.

`hero.gif` is the primary README embed.

`poster.png` is a static preview/fallback frame and a useful debugging artifact.

## Motion Brief

The motion brief should be stable, inspectable, and easy for an agent to consume.

```json
{
  "readme": {
    "title": "Beautiful README",
    "summary": "Creates animated README hero assets from README context and a design prompt.",
    "audience": "GitHub visitors and project maintainers"
  },
  "designPrompt": "sleek dark-mode animation with terminal energy",
  "animation": {
    "width": 1200,
    "height": 630,
    "durationSeconds": 5,
    "loop": "seamless",
    "style": "polished developer-tool hero",
    "beats": [
      "README context is scanned",
      "design prompt becomes a motion plan",
      "animated hero asset is generated",
      "README preview resolves"
    ]
  },
  "constraints": {
    "readableAtSmallSize": true,
    "avoidTinyText": true,
    "avoidFlashing": true,
    "githubReadmeSafe": true
  },
  "outputs": {
    "source": ".github/readme/hero.json",
    "gif": ".github/readme/hero.gif",
    "poster": ".github/readme/poster.png"
  }
}
```

The first implementation can use local heuristics to build the summary and animation beats. A later version can optionally use an LLM to produce richer summaries and visual metaphors.

## Lottie Creator MCP Prompt

The generated prompt should be explicit and constrained. It should ask Lottie Creator MCP to create a `1200x630`, five-second, seamless looping animation for a GitHub README hero. It should reference the motion brief, avoid tiny text, avoid flashing, prefer readable vector forms, use smooth easing, and export Lottie JSON to `.github/readme/hero.json`.

The prompt should make the expected output path clear so the CLI can resume without guessing.

## README Embed

The README block uses stable markers so reruns are safe.

```md
<!-- beautiful-readme:start -->
<p align="center">
  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />
</p>
<!-- beautiful-readme:end -->
```

If the markers already exist, `ReadmePatcher` replaces only the content between them. If the markers do not exist, it inserts the block near the top of the README after the first title when possible. If no title is found, it inserts the block at the start of the file.

## Codex Flow

When Codex runs `beautiful-readme create --prompt "..."`, the CLI creates the brief and emits an agent handoff payload.

```json
{
  "nextStep": "lottie_creator_mcp",
  "briefPath": ".github/readme/brief.json",
  "promptPath": ".github/readme/lottie-creator-prompt.md",
  "expectedExportPath": ".github/readme/hero.json"
}
```

Codex can then use Lottie Creator MCP in the browser-based Lottie Creator session, save the exported animation source at the expected path, and call:

```bash
beautiful-readme finalize .github/readme/hero.json
```

## Standalone Flow

Standalone users run:

```bash
beautiful-readme brief --prompt "..."
```

The CLI prints:

```text
Open Lottie Creator with MCP enabled.
Ask your MCP-capable assistant to run the prompt saved at:
.github/readme/lottie-creator-prompt.md

After export, run:
beautiful-readme finalize .github/readme/hero.json
```

This preserves the same artifact contract as Codex mode without requiring the CLI itself to be a full MCP client in the MVP.

## Rendering

The renderer should accept Lottie JSON and `.lottie` sources. The default MVP target is `1200x630` GIF plus a poster PNG.

The renderer should validate that output files were created and should inspect dimensions before `README.md` is patched. If file size checks are implemented in the first version, the failure should be clear and should leave the README unchanged.

## Error Handling

The CLI should fail clearly for these cases:

- `README.md` was not found.
- The design prompt is empty.
- The Lottie export is missing.
- The Lottie source is invalid.
- GIF rendering fails.
- Poster rendering fails.
- Existing README markers are malformed.
- The output file is too large, if size enforcement is enabled.

The CLI should avoid partial success states. In particular, it should never patch `README.md` until rendering and validation have succeeded.

## Testing

MVP tests should focus on deterministic behavior:

- `BriefBuilder` extracts a sensible title and summary from README markdown.
- `BriefBuilder` includes the user design prompt in the brief.
- `LottiePromptBuilder` includes dimensions, duration, loop behavior, constraints, and expected export path.
- `ReadmePatcher` inserts a new block into a README with a title.
- `ReadmePatcher` inserts a new block into a README without a title.
- `ReadmePatcher` replaces an existing generated block without touching surrounding content.
- `finalize` refuses to patch the README if rendering fails.
- `finalize` creates `hero.gif` and `poster.png` from a known-good Lottie fixture.

## Future Work

Future versions can add richer repo context, light and dark variants, `.lottie` as the default source artifact, MP4/WebM exports, GitHub Actions support, multiple README placements, template-based offline fallback, and direct MCP-client behavior inside the standalone CLI.

