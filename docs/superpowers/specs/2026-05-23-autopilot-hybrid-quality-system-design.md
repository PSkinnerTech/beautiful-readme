# Autopilot Hybrid Quality System Design

Date: 2026-05-23
Status: Approved for implementation planning

## Purpose

Beautiful README should generate README hero animations that feel intentionally art-directed without requiring the user to babysit the process. The first Lottie showcase proved that the repo can render an animation, but it also showed the quality problem: a technically valid animation can still feel generic, overly diagrammatic, or visually underpowered.

This design replaces the one-shot "prompt to animation" assumption with an **Autopilot Hybrid** system:

1. Read the project README.
2. Infer the project promise, audience, and visual direction.
3. Choose a curated motion recipe.
4. Render a deterministic GIF/WebP/poster output.
5. Inspect the output with automated quality gates.
6. Retry or reroute when quality is not high enough.
7. Patch the README only after the artifact passes.

The default experience remains simple:

```bash
beautiful-readme create --prompt "make this feel like a premium AI developer tool"
```

The deeper system should make that command reliable enough to run without a human approval loop.

## Core Decision

Use **template-driven programmatic rendering** as the default one-command route, supported by two premium routes:

- **Default route:** curated motion recipes rendered deterministically to README-safe media.
- **Creator route:** browser-based Lottie Creator MCP for vector authoring and bespoke finishing.
- **AI video route:** optional cinematic generation, post-processed into README-safe GIF/WebP assets.

Pure AI video generation should not be the default. It can look excellent, but it is harder to control for README needs: exact text, product UI details, loop seams, reproducibility, editability, and file size. The AI video route is valuable when cinematic texture matters more than exact UI/text fidelity, or when it is used as a background layer under deterministic overlays.

## Goals

- Keep the happy path human-out-of-the-loop.
- Preserve a single-command Codex flow and standalone CLI flow.
- Generate assets that look intentionally designed, not merely valid.
- Prefer deterministic output for default generation.
- Support Lottie Creator MCP as a premium route, not a fragile dependency for every run.
- Support AI video generation as an optional route when configured.
- Save enough intermediate artifacts for debugging, review, and reruns.
- Patch `README.md` only after render and quality validation pass.

## Non-Goals

- Do not require manual Lottie Creator work for default generation.
- Do not make AI video provider access mandatory.
- Do not promise perfect brand design from arbitrary README text.
- Do not ship a marketplace-scale template library in the first version.
- Do not embed live Lottie players in GitHub markdown.
- Do not patch README output when quality gates fail unless the user explicitly forces it.

## User Experience

### Default Autopilot

```bash
beautiful-readme create --prompt "sleek, editorial, trustworthy"
```

Default behavior:

1. Analyze `README.md`.
2. Build a creative brief.
3. Select a motion recipe and route.
4. Generate multiple internal variants if needed.
5. Render `hero.gif`, `poster.png`, and optionally `hero.webp`.
6. Write a quality report.
7. Patch `README.md` if the winning artifact passes.

No browser session or manual approval is required.

### Explicit Route Selection

```bash
beautiful-readme create --route auto --prompt "..."
beautiful-readme create --route recipe --prompt "..."
beautiful-readme create --route creator --prompt "..."
beautiful-readme create --route ai-video --prompt "..."
```

`auto` is the default. It starts with the deterministic recipe route and escalates only when a route is configured and likely to improve the result.

### Review Mode

```bash
beautiful-readme create --review --prompt "..."
```

`--review` writes a contact sheet and pauses before patching the README. This is optional and should not be required for the normal flow.

### Force Mode

```bash
beautiful-readme create --force --prompt "..."
```

`--force` allows patching with the best available artifact even if soft quality gates fail. Hard failures such as invalid dimensions, unreadable source, or missing render output should still fail.

## Architecture

```text
README.md
  |
  v
ReadmeAnalyzer
  |
  v
CreativeBriefBuilder
  |
  v
RecipeSelector
  |
  +--> RecipeRenderer
  |
  +--> LottieCreatorRoute
  |
  +--> AiVideoRoute
  |
  v
RenderPipeline
  |
  v
QualityInspector
  |
  +--> Retry or reroute
  |
  v
ReadmePatcher
```

### `ReadmeAnalyzer`

Extracts the project title, summary, audience, category, stack hints, tone, existing screenshots, badges, and current README structure.

The first implementation can use deterministic heuristics. Later versions can add an LLM pass when configured.

### `CreativeBriefBuilder`

Produces a structured creative brief:

```json
{
  "project": {
    "title": "Beautiful README",
    "summary": "Create high-quality animated README hero assets.",
    "category": "developer-tool",
    "audience": ["GitHub visitors", "project maintainers"],
    "visualNouns": ["README", "motion brief", "hero asset", "GitHub preview"]
  },
  "direction": {
    "prompt": "premium AI developer tool",
    "tone": ["clear", "polished", "confident"],
    "avoid": ["tiny text", "generic glows", "busy diagrams"]
  },
  "outputs": {
    "width": 1200,
    "height": 630,
    "durationSeconds": 5,
    "loop": true
  }
}
```

### `RecipeSelector`

Chooses from a small library of excellent motion recipes. The selector should prefer a strong fit over variety.

Initial recipes:

- **Transformation:** rough project inputs transform into a polished README hero.
- **Interface Reveal:** product UI or CLI output resolves into a finished GitHub preview.
- **Pipeline Flow:** a focused, elegant sequence of inputs, processing, and output.
- **Constellation:** project concepts orbit and settle into a coherent product promise.
- **Terminal Craft:** terminal commands trigger refined visual construction.

Each recipe defines:

- Required text slots.
- Layout grid and safe areas.
- Motion beats.
- Color and typography constraints.
- Allowed shape language.
- Exportable source types.
- Quality checks specific to the recipe.

### `RecipeRenderer`

The default renderer should be deterministic and inspectable. It can be implemented as a programmatic scene renderer using web technologies, then exported to GIF/WebP/poster frames.

The renderer should treat text, logos, and UI surfaces as deterministic overlays. This is the main reason it is more reliable than pure AI video generation.

### `LottieCreatorRoute`

The Creator route uses Lottie Creator MCP for higher-touch vector authoring. It is useful when the user explicitly wants Lottie source quality or when Codex is driving a browser-based Creator session.

The route should:

1. Generate a Creator-specific brief.
2. Open or verify a browser-based Lottie Creator session.
3. Drive Creator through MCP scripts.
4. Validate the created scene with layer inventory checks.
5. Export or save a source artifact.
6. Render through the same output and quality pipeline.

If source export cannot be validated, the route should fail safely or fall back to the recipe route. A browser session should not be the only source of truth for the final README asset.

### `AiVideoRoute`

The AI video route is optional and provider-backed. It should be used when a cinematic texture, camera move, or atmospheric reveal is more important than exact text and UI control.

Preferred use:

1. Generate video background or abstract motion.
2. Composite deterministic text, product UI, and README-safe overlays on top.
3. Convert to GIF/WebP.
4. Run the same quality gates.

Pure model-generated text should be avoided. The route should also preserve the final prompt, provider metadata, seed or generation ID when available, and post-processing steps.

## Quality Gates

Beautiful README should not treat "rendered successfully" as "good enough." Every route should produce a `quality-report.json`.

### Hard Gates

Failure blocks README patching.

- Output exists.
- Dimensions are correct.
- Duration and frame count are within bounds.
- First frame and poster are nonblank.
- GIF/WebP file size is within configured hard limit.
- README embed path is valid.
- No frame has unsafe flashing.
- Source file is valid when a source format is promised.

### Soft Gates

Failure triggers retry or reroute before patching.

- First frame works as a poster.
- Text boxes fit and remain readable.
- Contrast meets minimum threshold for deterministic text.
- Motion density is high enough to feel alive.
- Motion density is low enough to avoid chaos.
- Loop seam difference is below threshold.
- Main subject stays inside safe area.
- Composition has a clear focal hierarchy.
- Palette is not a one-note dark-tech default unless requested.
- The artifact communicates the project promise within the first second.

### Review Artifacts

Each run should write:

```text
.github/readme/brief.json
.github/readme/storyboard.json
.github/readme/quality-report.json
.github/readme/contact-sheet.png
.github/readme/hero.gif
.github/readme/poster.png
```

When multiple variants are generated, variants can live under:

```text
.github/readme/variants/<run-id>/<variant-id>/
```

Only the winning final assets remain at the stable README paths.

## Retry Policy

Autopilot quality depends on the system being able to improve its own output.

Recommended first policy:

1. Generate up to three recipe variants.
2. Score each variant with hard and soft gates.
3. If all fail hard gates, fail without patching.
4. If one passes hard gates but fails soft gates, adjust style tokens and timing once.
5. If a configured premium route is likely to help, reroute.
6. Select the highest-scoring passing artifact.
7. Patch `README.md` only after pass or explicit `--force`.

The quality report should explain why the winner was chosen.

## Route Selection Heuristics

Default `--route auto` should prefer the deterministic recipe route.

Use the Creator route when:

- The user explicitly asks for Lottie Creator MCP.
- The prompt asks for editable vector source.
- Codex is available to drive a browser session.
- The deterministic route cannot satisfy the desired vector style.

Use the AI video route when:

- A provider is configured.
- The prompt asks for cinematic, atmospheric, or non-vector motion.
- Exact text is handled by deterministic overlays.
- The output can still meet README size and loop requirements.

Stay on the recipe route when:

- The project is a developer tool, CLI, SDK, library, or dashboard.
- The README needs exact text, UI, terminal, or product framing.
- The user wants maximum autonomy and repeatability.

## README Output Contract

The stable README block remains:

```md
<!-- beautiful-readme:start -->
<p align="center">
  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />
</p>
<!-- beautiful-readme:end -->
```

Future versions can prefer WebP with GIF fallback when GitHub rendering behavior and repository expectations are clear.

## Implementation Phases

### Phase 1: Quality System Foundation

- Add creative brief and route-selection data structures.
- Add quality report output.
- Add contact sheet generation.
- Add hard gates for dimensions, nonblank frames, file size, and loop seam.
- Keep existing Lottie finalization behavior working.

### Phase 2: Recipe Renderer

- Add the first two deterministic recipes.
- Render GIF/poster through the same stable output paths.
- Add recipe-specific soft gates.
- Add retry and variant selection.

### Phase 3: Creator Route Upgrade

- Convert the current Lottie Creator handoff into an explicit route.
- Add browser-session verification.
- Add Creator layer inventory checks.
- Fail safely when export/source validation is not possible.

### Phase 4: AI Video Route

- Add provider abstraction.
- Generate video backgrounds or full cinematic variants.
- Composite deterministic overlays.
- Apply the same README quality gates.
- Keep the route opt-in unless configured and stable.

## Acceptance Criteria

- `beautiful-readme create --prompt "..."` can complete without manual review.
- The default route produces a README-safe GIF and poster.
- The CLI writes a quality report and contact sheet for every run.
- README patching is blocked on hard quality failures.
- At least two curated recipes exist before replacing the current showcase.
- Route selection is inspectable in the generated report.
- The Lottie Creator MCP path remains supported as a premium route.
- AI video generation is optional and does not weaken deterministic output quality.

## Open Questions

- Should the first recipe renderer use Remotion, a browser-captured HTML/CSS scene, or a direct Canvas/SVG scene graph?
- Should WebP become the preferred README asset with GIF fallback?
- What should the default hard file-size limit be for GitHub README comfort?
- Should the first autopilot release include an LLM creative brief pass, or remain heuristic-only until the renderer is stronger?
