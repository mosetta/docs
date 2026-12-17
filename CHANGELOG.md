# docs

## 0.0.44

- Identify the documentation palette with a book icon and guide cover.

## 0.0.43

- A guide opened at a section (`#anchor`) brings that section into view whenever it appears. The managed Cloud stage at times answers with a page that carries no article and draws it in the browser; a browser scrolls to the fragment only while it reads the document, so such a page stayed at its top and the help points of the Workbench landed nowhere. The shell now scrolls to the section once, on a page the reader has not moved.

## 0.0.42

- Add the guide `The Workbench`: pages, prefabs and the canvas, tile palettes with managed pages, capabilities, extensions and upgrades, and secrets, domains, scopes, roles and the MCP connector — each section with what it is, where to find it and what the server checks. The help points of the Workbench link to its sections.
- A guide heading can take a written anchor (`<a id="…" name="…"></a>` above it), which stays put when the words of the heading change. The mass upgrade, scoped secrets and `/mcp` plane sections have one now, and the site test refuses a guide link to a section that does not exist.

## 0.0.41

- The links of `/llms.txt` name `https` on a public site reached through a TLS-terminating proxy: behind its Caddy the self-hosted stage hands the request over as `http`, and `0.0.40` answered with `http` links there. A local run keeps the origin it was reached on.

## 0.0.40

- Add the `/llms.txt` address: a `text/plain` index of the documentation for AI agents and plain HTTP clients, listing every guide, package page, the CLI commands, a working tile example and the rules of a portable project. Its `llmsTxt` handler answers with every link made absolute, so one bundle serves both stages.
- The quick start shows `npm create mosetta@latest . --yes`, which scaffolds a project into the current folder without prompts.

## 0.0.39

- Build the site independently from the npm Author SDK and a pinned API snapshot. Package diagrams and shared pages for either stage.

## 0.0.11

- Update `steps` default copy and documentation guides to reflect portable V8 isolates (pure Node.js `@mosetta/dev-runtime`, Deno `supabase/edge-runtime` on VPS, managed edge in Cloud) and the `esbuild` passive factory loader.

## 0.0.10

- Add Fumadocs-inspired 3-column `docsShell` tile with glass sticky topbar, `⌘K` instant search modal, grouped sticky sidebar, right-hand "On this page" TOC with scroll-spy, Copy page for LLM (Markdown), Dark/Light theme toggle, and Prev/Next pagination cards.
- Add `homeHero`, `diagram` (with click-to-zoom Lightbox), `tabs`, `steps`, and `cardGrid` tiles.
- Upgrade `code` with zero-dependency syntax highlighting and optional filename bar; refine Dark/Light contrast across `callout`, `anchorHeading`, `liveExample`, and interactive `demo*` tiles.

## 0.0.9

- Add `liveExample` workbench tile with Preview, Live Props, and Code tabs rendering real protocol tiles via children slot and live `BlueprintNodeRenderer`.
- Add interactive `demoCard`, `demoCounter`, and `demoMosaic` showcase tiles for conceptual guides and generative `@doc` `@preview` directives.

## 0.0.8

- Add `callout` tile for architectural takeaways, tips, notes, and trade-offs.

## 0.0.7

### Patch Changes

- @mosetta/react@0.0.32
- @mosetta/core@0.0.32
- @mosetta/settings@0.0.32
- @mosetta/ui@0.0.32

## 0.0.6

### Patch Changes

- Updated dependencies
  - @mosetta/react@0.0.31
  - @mosetta/core@0.0.31
  - @mosetta/settings@0.0.31
  - @mosetta/ui@0.0.31

## 0.0.5

### Patch Changes

- @mosetta/react@0.0.30
- @mosetta/core@0.0.30
- @mosetta/settings@0.0.30
- @mosetta/ui@0.0.30

## 0.0.4

### Patch Changes

- @mosetta/core@0.0.29
- @mosetta/react@0.0.29
- @mosetta/settings@0.0.29
- @mosetta/ui@0.0.29

## 0.0.3

### Patch Changes

- Updated dependencies [81174bd]
  - @mosetta/react@0.0.28
  - @mosetta/core@0.0.28
  - @mosetta/settings@0.0.28
  - @mosetta/ui@0.0.28

## 0.0.2

- The anchored heading wraps a long word instead of running past the page, and its sizes step down on a phone.

## 0.0.1

- The anchored heading: a heading a link can land on, with a `#` to copy the link and a badge for How to, Example and Pitfall.
- The code block: lines of code as written, the language above them, a button that copies them.
