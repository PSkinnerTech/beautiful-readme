# Beautiful README

<!-- beautiful-readme:start -->
<p align="center">
  <img src=".github/readme/hero.gif" alt="Animated project overview" width="100%" />
</p>
<!-- beautiful-readme:end -->

Create high-quality animated hero assets for GitHub README files with a simple CLI and Lottie Creator MCP.

## Usage

Generate a motion brief and Lottie Creator MCP prompt:

```bash
beautiful-readme brief --prompt "sleek dark-mode animation with terminal energy"
```

After exporting the animation from Lottie Creator MCP, finalize the README asset:

```bash
beautiful-readme finalize .github/readme/hero.json
```

Autopilot flow:

```bash
beautiful-readme create --prompt "premium developer-tool hero with terminal craft"
```

Route examples:

```bash
beautiful-readme create --route auto --prompt "premium developer-tool hero"
beautiful-readme create --route recipe --prompt "polished CLI-to-README transformation"
beautiful-readme create --route creator --prompt "bespoke vector animation with Lottie Creator MCP"
```

`create` defaults to the deterministic recipe route, writes `.github/readme/quality-report.json` and `.github/readme/contact-sheet.png`, and patches `README.md` only after hard quality gates pass. Use `--route creator` when you want a browser-based Lottie Creator MCP handoff instead of the autopilot renderer.

## Output

The CLI writes generated README assets under `.github/readme/`:

```text
.github/readme/
  brief.json
  lottie-creator-prompt.md
  storyboard.json
  hero.json
  hero.gif
  poster.png
  quality-report.json
  contact-sheet.png
```
