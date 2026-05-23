# README Alchemy Showcase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current fixture-style README hero with the approved README Alchemy showcase GIF, using the project’s own brief/finalize flow.

**Architecture:** This is an asset-generation plan, not a product-code change. The deterministic CLI writes the motion brief and prompt, Lottie Creator MCP creates the exported Lottie source, and the existing renderer/finalizer produces `hero.gif`, `poster.png`, and the README embed.

**Tech Stack:** Node.js CLI, Beautiful README workflows, Lottie Creator MCP, Lottie JSON, GIF/PNG README assets, GitHub.

---

## File Structure

- Modify: `.github/readme/brief.json` - regenerated motion brief for README Alchemy.
- Modify: `.github/readme/lottie-creator-prompt.md` - generated prompt plus any final MCP authoring instruction refinements.
- Modify: `.github/readme/hero.json` - exported Lottie source from Lottie Creator MCP.
- Modify: `.github/readme/hero.gif` - final 1200x630 README-safe animated GIF.
- Modify: `.github/readme/poster.png` - final 1200x630 poster frame.
- Modify: `README.md` - should keep the existing generated hero embed block and project copy.
- Modify: `docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md` - check boxes during execution.

## Task 1: Generate README Alchemy Brief and Prompt

**Files:**
- Modify: `.github/readme/brief.json`
- Modify: `.github/readme/lottie-creator-prompt.md`
- Modify: `docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md`

- [x] **Step 1: Verify baseline state**

Run:

```bash
git status --short
```

Expected: no tracked source or asset changes except ignored `.superpowers/` files.

- [x] **Step 2: Build the current CLI**

Run:

```bash
npm run build
```

Expected: PASS and `dist/cli.js` exists.

- [x] **Step 3: Generate the README Alchemy brief**

Run:

```bash
node dist/cli.js brief --prompt "Create a premium GitHub README hero animation called README Alchemy. Show README markdown lines and a design prompt flowing into an elegant motion brief, then resolving into a beautiful animated GitHub README preview. Use a refined developer-tool aesthetic: deep ink background, crisp glassy panels, teal and cyan light, subtle violet accents, smooth orbital motion, polished easing, and no tiny unreadable text. Make it feel like a professional AI design tool, not a generic tech diagram."
```

Expected output includes:

```text
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/brief.json
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/lottie-creator-prompt.md
beautiful-readme finalize .github/readme/hero.json
```

- [x] **Step 4: Verify generated brief content**

Run:

```bash
node -e "const brief=require('./.github/readme/brief.json'); console.log(brief.readme.title); console.log(brief.readme.summary); console.log(brief.designPrompt);"
```

Expected output includes:

```text
Beautiful README
Create high-quality animated hero assets for GitHub README files with a simple CLI and Lottie Creator MCP.
Create a premium GitHub README hero animation called README Alchemy.
```

The summary must describe the project, not the existing `<img>` hero block.

- [x] **Step 5: Strengthen the MCP prompt**

Open `.github/readme/lottie-creator-prompt.md` and replace its contents with this complete prompt:

```text
Create a premium 1200x630 seamless looping Lottie animation for a GitHub README hero called README Alchemy.

Project title: Beautiful README
Project summary: Create high-quality animated hero assets for GitHub README files with a simple CLI and Lottie Creator MCP.
Audience: GitHub visitors and project maintainers

The animation should communicate this product: a CLI reads README context, combines it with a design prompt, uses Lottie Creator MCP, and outputs an embeddable GitHub README GIF.

Visual direction:
- Deep ink background.
- Crisp glassy dark panels.
- Cyan and teal light as the primary accent.
- Restrained violet accents.
- Smooth orbital motion.
- Polished easing.
- Subtle grid or terminal details.
- Premium developer-tool feel.

Motion beats:
1. README markdown lines scan with a soft cursor or light pass.
2. A compact design prompt chip appears: "sleek dark-mode animation with terminal energy".
3. README fragments and prompt tokens orbit into a central motion brief core.
4. The core unfolds into layered vector panels, arcs, and spark trails.
5. A GitHub README preview settles into frame with the generated hero glowing at the top.
6. Loop seamlessly back to the initial README scan.

Composition guidance:
- Keep text large and sparse. Use short labels such as README.md, prompt, brief, hero.gif, and GitHub README.
- The animation must be readable at normal README display size.
- The first frame should already look polished as a poster image.
- Use vector shapes and clean motion rather than noisy texture.
- Avoid tiny unreadable text, flashing, clutter, mascots, and generic stock-tech visuals.

Export Lottie JSON to .github/readme/hero.json.
```

- [x] **Step 6: Commit the brief and prompt**

Run:

```bash
git add .github/readme/brief.json .github/readme/lottie-creator-prompt.md docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md
git commit -m "docs: prepare README Alchemy motion brief"
```

## Task 2: Create Lottie Source with Lottie Creator MCP

**Files:**
- Modify: `.github/readme/hero.json`
- Modify: `docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md`

- [x] **Step 1: Open Lottie Creator with MCP enabled**

Open Lottie Creator in a browser session and confirm the Lottie Creator MCP server is connected. The expected MCP server command is:

```toml
[mcp_servers.lottiefiles-creator]
command = "npx"
args = ["-y", "@lottiefiles/creator-mcp@latest"]
```

Expected: the MCP-capable assistant can control the open Lottie Creator document.

- [x] **Step 2: Send the authoring prompt**

Send the full contents of `.github/readme/lottie-creator-prompt.md` to Lottie Creator MCP.

Expected: Lottie Creator creates a 1200x630 animation matching README Alchemy.

- [x] **Step 3: Inspect the animation in Lottie Creator**

Verify the animation has these visible elements:

```text
README markdown surface
design prompt chip
motion brief core
layered vector panels, arcs, or spark trails
GitHub README preview with generated hero at the top
```

Expected: the animation is premium, readable, and not cluttered.

- [x] **Step 4: Export Lottie JSON**

Export the animation from Lottie Creator to:

```text
.github/readme/hero.json
```

Expected: `.github/readme/hero.json` exists and is valid Lottie JSON.

- [x] **Step 5: Validate exported source file**

Run:

```bash
node -e "const fs=require('node:fs'); const data=JSON.parse(fs.readFileSync('.github/readme/hero.json','utf8')); const layers=data.layers?.length ?? 0; if (data.w !== 1200 || data.h !== 630 || layers < 1) { throw new Error(`Invalid Lottie export: ${data.w}x${data.h}, ${layers} layers`); } console.log('valid 1200 630');"
```

Expected output:

```text
valid 1200 630
```

If the width or height is not `1200 630`, reopen the export in Lottie Creator and correct the canvas size before continuing.

- [x] **Step 6: Commit the Lottie source**

Run:

```bash
git add .github/readme/hero.json docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md
git commit -m "asset: add README Alchemy Lottie source"
```

## Task 3: Finalize README Assets

**Files:**
- Modify: `.github/readme/hero.gif`
- Modify: `.github/readme/poster.png`
- Modify: `README.md`
- Modify: `docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md`

- [x] **Step 1: Render final README assets**

Run:

```bash
node dist/cli.js finalize .github/readme/hero.json
```

Expected output includes:

```text
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/hero.gif
Wrote /Users/SuperBuilder/Downloads/Beautiful-README/.github/readme/poster.png
Updated /Users/SuperBuilder/Downloads/Beautiful-README/README.md
```

- [x] **Step 2: Verify output dimensions**

Run:

```bash
file .github/readme/hero.gif .github/readme/poster.png
```

Expected output includes:

```text
.github/readme/hero.gif:   GIF image data, version 89a, 1200 x 630
.github/readme/poster.png: PNG image data, 1200 x 630
```

- [x] **Step 3: Verify README embed remains stable**

Run:

```bash
sed -n '1,16p' README.md
```

Expected output includes:

```md
# Beautiful README

<!-- beautiful-readme:start -->
<p align="center">
  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />
</p>
<!-- beautiful-readme:end -->
```

- [x] **Step 4: Run project verification**

Run:

```bash
npm test
npm run typecheck
npm run build
```

Expected: all commands pass.

- [x] **Step 5: Commit finalized assets**

Run:

```bash
git add README.md .github/readme/hero.gif .github/readme/poster.png docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md
git commit -m "asset: render README Alchemy showcase"
```

## Task 4: Visual Review, Package Check, and Push

**Files:**
- Modify: `.github/readme/hero.gif` if visual review requires another Lottie export and finalize pass.
- Modify: `.github/readme/poster.png` if visual review requires another Lottie export and finalize pass.
- Modify: `.github/readme/hero.json` if visual review requires another Lottie export.
- Modify: `docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md`

- [ ] **Step 1: Preview the GIF locally**

Open `.github/readme/hero.gif` in the browser or image preview.

Expected: the animation clearly reads as README Alchemy, not a generic loading graphic.

- [ ] **Step 2: Review against acceptance criteria**

Check each item:

```text
hero.gif is 1200x630.
hero.gif loops cleanly.
hero.gif is visually richer than the old fixture-style demo.
The first README viewport communicates the product promise.
Text is readable at normal README display size.
No flashing, clutter, mascots, or tiny text.
```

Expected: all items pass.

- [ ] **Step 3: Check npm package contents**

Run:

```bash
npm pack --dry-run
```

Expected output includes:

```text
.github/readme/hero.gif
.github/readme/hero.json
.github/readme/poster.png
dist/cli.js
README.md
```

- [ ] **Step 4: Run final verification**

Run:

```bash
git status --short
npm test
npm run typecheck
npm run build
```

Expected: tests, typecheck, and build pass. `git status --short` shows only the plan checklist file if Task 4 checkboxes were updated after the previous commit.

- [ ] **Step 5: Commit final checklist if needed**

If `docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md` is modified after the asset commits, run:

```bash
git add docs/superpowers/plans/2026-05-23-readme-alchemy-showcase.md
git commit -m "docs: complete README Alchemy showcase plan"
```

If the working tree is clean, skip this step.

- [ ] **Step 6: Push to GitHub**

Run:

```bash
git push origin main
```

Expected: `main` pushes successfully to `https://github.com/PSkinnerTech/beautiful-readme`.
