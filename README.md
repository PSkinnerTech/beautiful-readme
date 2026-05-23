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

Codex-friendly flow:

```bash
beautiful-readme create --prompt "sleek dark-mode animation with terminal energy"
```

## Output

The CLI writes generated README assets under `.github/readme/`:

```text
.github/readme/
  brief.json
  lottie-creator-prompt.md
  hero.json
  hero.gif
  poster.png
```
