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

## Conceptual guides (`guides/`)

- `why-mosetta.md` — why mosaic beats monolith on Day 2 and how it saves time, effort, and money.
- `how-it-works.md` — the four-concept mental model (Tiles, Palettes, Blueprints, Factory).
- `quick-start.md` — two paths: 5-minute Cloud Studio start and building a full-stack React + SQLite tile.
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

The check runs lint, type checking, component previews, page and link tests, and an
offline build with the installed Mosetta CLI. `dist/public/@mosetta/docs@<version>/`
contains the tile manifest, `site-pages.json` and content-addressed `site-assets/`.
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
It verifies the published version on the home page, quick start and core reference.
Retrying an interrupted page application requires the same bundle. The target must
already have the editor and UI kit versions named by the snapshot.

For individual draft previews through MCP, use a docs project token in
`MOSETTA_API_TOKEN` and run `pnpm compose --target stage-cf --only quickStart`.
The command uploads assets and writes drafts. It refuses to overwrite an existing
draft. Use the stage workflow for a full release.

To verify a deployed version in Chromium, run
`pnpm exec playwright install chromium --only-shell`, then `pnpm smoke stage-cf`
or `pnpm smoke stage-vps`. The stage workflow does this after publishing. It checks
the page version, stylesheet responses, computed styling and browser errors.
