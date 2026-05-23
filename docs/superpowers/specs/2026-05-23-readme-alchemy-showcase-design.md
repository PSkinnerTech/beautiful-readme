# README Alchemy Showcase Design

Date: 2026-05-23
Status: Approved for implementation planning

## Purpose

Create a flagship animated README hero for Beautiful README that demonstrates the project at its best. The current demo proves the renderer works, but the replacement should show the product promise: README context plus a design prompt becomes a polished embeddable GitHub README animation.

## Concept

The showcase animation is called **README Alchemy**.

It opens on a quiet GitHub README-like surface with markdown lines, a repo title, and a compact design prompt chip. The README content lifts into motion, flows through a luminous motion-brief core, unfolds into layered vector shapes, and resolves back into a GitHub README preview with the generated animated hero embedded at the top.

## Motion Beats

1. README markdown lines scan with a soft cursor or light pass.
2. A design prompt chip appears: `sleek dark-mode animation with terminal energy`.
3. README fragments and prompt tokens orbit into a central motion-brief core.
4. The core unfolds into layered vector panels, arcs, and spark trails.
5. A GitHub README preview settles into frame with the generated hero glowing at the top.
6. The loop returns cleanly to the initial README scan.

## Visual Direction

Use a premium developer-tool aesthetic:

- Deep ink background.
- Glassy dark panels.
- Crisp cyan and teal light.
- Restrained violet accents.
- Smooth orbital motion.
- Polished easing.
- Subtle grid or terminal details.

Avoid tiny unreadable text, flashing, clutter, mascots, and generic stock-tech visuals.

## Output Contract

The animation should preserve the project’s existing README asset contract:

```text
.github/readme/brief.json
.github/readme/lottie-creator-prompt.md
.github/readme/hero.json
.github/readme/hero.gif
.github/readme/poster.png
```

The final README should continue to embed:

```md
<!-- beautiful-readme:start -->
<p align="center">
  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />
</p>
<!-- beautiful-readme:end -->
```

## Generation Flow

Use the actual Beautiful README flow:

```bash
node dist/cli.js brief --prompt "<README Alchemy design prompt>"
```

Then use Lottie Creator MCP to create and export `.github/readme/hero.json`.

Finalize through the CLI:

```bash
node dist/cli.js finalize .github/readme/hero.json
```

## Lottie Creator MCP Prompt Direction

```text
Create a premium 1200x630 seamless looping Lottie animation for a GitHub README hero called “README Alchemy”.

Show README markdown lines and a design prompt transforming into a beautiful animated README hero. The animation should communicate this product: a CLI reads README context, combines it with a design prompt, uses Lottie Creator MCP, and outputs an embeddable GitHub README GIF.

Use a refined developer-tool aesthetic: deep ink background, crisp glassy panels, cyan/teal light, subtle violet accents, smooth orbital motion, and polished easing. Avoid tiny unreadable text, flashing, clutter, mascots, and generic stock-tech visuals.

Motion beats:
1. README markdown lines scan with a soft cursor/light pass.
2. A design prompt chip appears.
3. README fragments and prompt tokens orbit into a motion brief core.
4. Vector shapes unfold into an animated hero composition.
5. A GitHub README preview resolves with the generated hero embedded at the top.
6. Loop seamlessly back to the initial README scan.

Export Lottie JSON to .github/readme/hero.json.
```

## Acceptance Criteria

- `hero.gif` is 1200x630 and loops cleanly.
- `hero.gif` is visually richer than the current fixture-style demo.
- The first viewport of the GitHub README clearly communicates the product promise.
- The animation remains readable at normal README display size.
- `npm test`, `npm run typecheck`, and `npm run build` pass after updating assets.
- README assets are committed and pushed to `PSkinnerTech/beautiful-readme`.

