# mosetta documentation site

The blocks and conceptual guides of mosetta's documentation site (`@mosetta/docs`). The site is an
ordinary site on the platform: its pages are composed from the tile kit's blocks, these site-palette
blocks, the conceptual guides in `guides/`, and the reference gathered from doc comments in the
framework's code.

## Blocks

- `anchorHeading` — a heading a link can land on (`#anchor`), with a permalink `#` and an optional
  badge (`How to`, `Example`, `Pitfall`).
- `code` — lines of code as written, with the language bar and a copy button.
- `callout` — highlighted takeaway box (`why`, `tip`, `note`, `warning`) for architectural insights
  and honest trade-offs.

## Addresses

- `llmsTxt` (`tiles/llmsTxt/llmsTxt.server.ts`) — the handler of `/llms.txt`, a `text/plain` index
  of this documentation for AI agents and plain HTTP clients. `tools/llmsTxt.mjs` writes the text
  offline: every guide and package page with its route, the CLI commands, a working tile example
  and the rules of a portable project. The page bundle keeps it as the settings of the locked
  `llmsTxt` address, and the handler answers it as `text/plain` with every link made absolute on
  the origin the request came to, so one bundle serves both stages.

## Conceptual guides (`guides/`)

- `why-mosetta.md` — why mosaic beats monolith on Day 2 and how it saves time, effort, and money.
- `how-it-works.md` — the four-concept mental model (Tiles, Palettes, Blueprints, Factory).
- `quick-start.md` — two paths: 5-minute Cloud Studio start and building a full-stack React + SQLite
  tile, in a new folder or in the one you are already in.
- `the-workbench.md` — the Workbench a section at a time: pages, prefabs and the canvas, tile palettes
  with their capabilities, extensions and upgrades, and secrets, domains, scopes, roles and the MCP
  connector. Its headings carry written anchors; the help points of the Workbench link to them.
- `compare.md` — honest comparison against AI monolith builders, visual editors, micro-frontends, and PaaS.
- `telemetry.md` — investigate site health with MQL, alerts, dashboards, and MCP.
- `self-hosting-and-platform.md` — open-source protocol freedom vs managed Mosetta Cloud convenience.

## Build from npm

Use Node.js 24 and pnpm 9.15.9.

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build --out /tmp/docs-preview
```

The check runs lint, type checking, component previews, page, link and address tests, and an
offline build with the installed Mosetta CLI. `dist/public/@mosetta/docs@<version>/`
contains the tile manifest, `site-pages.json` and content-addressed `site-assets/`.
It refuses to pack when the CLI skipped the `llmsTxt` server side.
The site has no dependency on another checkout or a running server.

## Update the reference

The `reference/` directory pins one versioned API export from
[mosetta/mosetta](https://github.com/mosetta/mosetta). Download the
`api-v1-<commit>` artifact from the Publish npm packages workflow or run
`pnpm docs:export --out <directory>` in the core repository. Replace
`reference/` with the contents of that export, including the diagram images alongside
`api-v1.json`. Review the changes, update the pinned npm packages if the SDK changed
and run `pnpm check`. The loader checks the format, SDK version, hashes and doc links.
Edit guide text in `guides/` and tile code in `tiles/`. Change reference text at
its source in the published packages.

## Publish to a stage

Increment the patch version for every change to pages, images or tile code.
The **Docs** workflow checks every push to main and every pull request. Run it
manually on main with `stage-cf` or `stage-vps` to publish after the check.
Configure each matching GitHub environment with `MOSETTA_TOKEN` for code release
in the docs project and `MOSETTA_OPERATOR_TOKEN` for the system page operator.
For local publication, supply these variables in the process environment and run
`pnpm stage stage-cf` or `pnpm stage stage-vps`.

The stage command builds against the target's released module IDs, retains the
site's CSS, pushes the palette and applies the exact page bundle by digest.
It verifies the published version on the home page, quick start and core reference,
and that `/llms.txt` answers `text/plain` with the text of this build.
Retrying an interrupted page application requires the same bundle. The target must
already have the editor and UI kit versions named by the snapshot.

For individual draft previews through MCP, use a docs project token in
`MOSETTA_API_TOKEN` and run `pnpm compose --target stage-cf --only quickStart`.
The command uploads assets and writes drafts. It refuses to overwrite an existing
draft. Use the stage workflow for a full release.

To verify a deployed version in Chromium, run
`pnpm exec playwright install chromium --only-shell`, then `pnpm smoke stage-cf`
or `pnpm smoke stage-vps`. The stage workflow does this after publishing. It checks
the page version, stylesheet responses, computed styling, browser errors, and
`/llms.txt` over plain HTTP.
