---
title: The Workbench — Pages, Palettes and Access
shortTitle: The Workbench
group: Getting Started
description: Where a site is edited without touching code — pages, prefabs and the canvas, the tile palettes with their capabilities, extensions and upgrades, and who may do what: secrets, domains, scopes, roles and the MCP connector.
slug: the-workbench
order: 3
---

# The Workbench: Pages, Palettes and Access

The Workbench is where a site is edited without touching code: pages and prefabs in the visual editor, the tile palettes the site draws its blocks from, and the settings that decide who may do what. It is the site's own page at `/workbench` — on a local project (`npx mosetta dev --open`), on a self-hosted installation and in Mosetta Cloud alike — so everything below reads the same wherever the site runs.

Sign in with a role in the project. The sidebar lists **Home**, **Pages**, **Prefabs**, **API**, **Tile palettes**, **Domains** and **Secrets**; **Scopes**, **People** and **Roles** join them where the host provides them (a local dev server declares none of the three). A `?` beside a heading opens two lines about the section and a link to the part of this guide that explains it.

The server checks every change against the permissions of the signed-in person, and a refused change comes back as a message. Where a section depends on a permission, the section says so.

<a id="pages" name="pages"></a>
## Pages

A page is a versioned tree of blocks — [data, not a build artifact](/how-it-works#3-pages-drafts-and-immutable-revisions). In the Workbench you work on a **draft**; **Publish** turns it into the next revision visitors see. An earlier revision opens read-only and can be cloned back into a draft.

- **Where:** **Pages** in the sidebar. The tree groups the pages by route; a page opens in the editor with its canvas and block tree.
- **What you can do:** create a page (the dialog derives its id from the path), start a new draft from a published revision, clone, move or rename it, discard a draft (the trash asks a second time), delete a page together with its drafts and revisions, search by route.
- **Rights and limits:** publishing and deleting need the content permissions of your role; the server refuses without them. A page the platform delivers — the Workbench itself, for one — is [managed](#managed-pages): it cannot be edited, republished or deleted here.

<a id="prefabs" name="prefabs"></a>
## Prefabs

A prefab is a saved piece of a page — a header, a pricing section, a card — that many pages place as one block. It is edited once, and every page that places it shows the published change. A prefab can **open** some of its blocks' settings (a button's text, a link): each page that places it sets those for itself, and the rest stays the prefab's.

- **Where:** **Prefabs** in the sidebar. A prefab is kept like a page: a draft, numbered revisions, the same actions.
- **What you can do:** create a prefab, open or close the settings each page sets, publish a new revision, and place a prefab on a page from the insert dialog of the canvas — the project's prefabs are listed beside the tiles.
- **Rights and limits:** the same content permissions as pages. A published prefab is available to every scope of the project.

<a id="canvas" name="canvas"></a>
## Canvas

The canvas is the page as visitors get it, drawn beside its block tree inside a draft. Click a block to select it: the settings inspector opens, the tree follows, and a `+` offers where to insert another block or a prefab. The draft saves as you work; **Publish** waits until everything is saved.

- **Where:** open a page or a prefab. The canvas takes the stage and the tree sits beside it; drag the seam between them, or resize it with the keyboard.
- **What you can do:** insert, move, reorder, copy, cut and paste blocks; undo and redo; edit the settings of a block; preview at Desktop, Tablet or Mobile width — a real device resolution in a scaled frame, remembered in the browser — or full screen; drag a branch of the tree into a slot.
- **Rights and limits:** a published revision opens read-only: start a new draft to change it. Pasting needs the browser's clipboard permission. If someone else saved the draft meanwhile, the canvas offers to fork your edits or to reload theirs.

<a id="tile-palettes" name="tile-palettes"></a>
## Tile palettes

A tile palette is a released set of blocks — [an npm package](/packages-and-protocol#tile-palette-manifest-package-json). **Tile palettes** shows the ones this site draws from, with their versions, and where the server side of each one runs: on this site, as the site's own code; at its publisher, for a palette another site serves (it works here as the person using it, never beyond what that person may do here); or offered from here to other sites.

- **Where:** **Tile palettes** in the sidebar. A card opens the palette's page.
- **What you can do:** see a palette's blocks rendered live; turn a palette on or off for this site; read where its server runs, and disconnect one that runs at its publisher; connect a palette from another site and review the pages, server actions and capabilities its release brings; [upgrade](#upgrades) the whole project to a new version.
- **Rights and limits:** only an owner of the project turns a palette on or off, and the base palette stays on. Connecting, enabling and removing a palette from another site needs the palette management of the project; reviewing its server access and changing its release is for owners. A host that adds no palettes from other sites says so here.

<a id="managed-pages" name="managed-pages"></a>
## Managed pages

Some palettes bring whole pages and prefabs with them — the Workbench itself, a blog, a documentation hub. They arrive with the palette and are **managed** by it: the palette's next release updates them.

- **Where:** **Pages** or **Prefabs**. A managed entry says `Managed by <palette>` once its row is expanded. When a palette that carries pages is connected or reviewed, its dialog **Managed pages and prefabs** lists what the release offers.
- **What you can do:** keep it managed and always current; **Unlock** it to edit it here — it stops receiving updates; **Create a copy**: an editable draft of it, while the original stays managed.
- **Rights and limits:** a managed page cannot be edited, republished or deleted while it stays managed. Unlocking and copying need the write access of your role; adding the pages of a release to the project needs publish access.

<a id="capabilities" name="capabilities"></a>
## Capabilities

The server actions of a palette run with grants from the host. A **capability** names one grant: reading the settings of the block that started the action (`block.settings`), reading site content within the caller's access (`content.read`), making outbound requests through the project host (`host.outbound`), using the local administration API with the signed-in person's permissions (`admin.api`). The palette's page shows which of its actions need which capability, and a project owner grants or withholds each one.

- **Where:** the palette's page under **Tile palettes**, in the panel **Server capabilities** — shown for a palette that requests any.
- **What you can do:** see each capability with the actions that require it; withhold one and the panel names the actions that become unavailable; save the new policy.
- **Rights and limits:** only a project owner changes the grants; everyone else reads them. A required capability that is withheld fails closed — the host refuses the action before it starts.

<a id="extensions" name="extensions"></a>
## Extensions

An extension point is a place where one palette adds to another. The Workbench itself defines two: a **UI slot** in its sidebar, where a palette can add a link, and a **data point** that adds status badges beside pages, blocks and palette versions. A palette may also offer **MCP tools** to the connector. The palette's page lists the extension points it declares, and an owner turns each one on or off for this site.

- **Where:** the palette's page under **Tile palettes**, in the panel **Extensions** — shown for a palette that declares any.
- **Rights and limits:** only a project owner changes them; everyone else reads them. A slot switched on takes its place after a reload — the Workbench reloads the page for you.

<a id="upgrades" name="upgrades"></a>
## Upgrades

A page keeps the exact palette versions it was saved with; a new release changes nothing until you upgrade. An upgrade is planned first: every affected page and prefab comes out **clean**, with a **field-loss warning**, or **blocked**, and you choose what to apply. Drafts are the default, and each applied batch can be rolled back.

- **Where:** a palette's page under **Tile palettes** — **Upgrade in project** moves the whole project to that version. In the canvas, **Updates** offers new versions for the page open in the draft.
- **Rights and limits:** reading the plan needs content read access; applying and publishing need what applying and publishing always need. An upgrade that requires a capability the project has not granted asks for the owner's approval first.
- The whole procedure, with the CLI and MCP commands and the batch rollback: [Mass Palette Upgrades & Batch Rollback](/preflight-upgrades-and-sync#mass-upgrade).

<a id="secrets" name="secrets"></a>
## Secrets

A secret is a value the site's server code asks for by name — a database token, an API key. Marked as a secret, it is sealed on the server and never shown again; a plain server setting is kept in the open. Secrets cascade from the narrowest scope to the widest — one tile, its palette, the whole site — and the server actions of a tile receive the secrets of their scope.

- **Where:** **Secrets** in the sidebar. Elsewhere: `.mosetta/secrets.json` on a local project, and `mosetta secret put` in the CLI.
- **What you can do:** add a secret or a setting for a tile, a palette or the whole site; replace (rotate) a secret by saving a new value under the same name; remove one (the dialog says that server actions reading it will fail until it is set again); search the list.
- **Rights and limits:** only a role with `secrets.manage` changes secrets; everyone else reads a note saying so. A sealed value cannot be read back — rotate it instead. A host without secret storage says secrets are not configured. Page renders never receive secrets; only authorized server actions and endpoints do.
- How the scopes resolve and how a server action reads a secret: [Scoped Secrets](/server-pipeline#scoped-secrets).

<a id="domains" name="domains"></a>
## Domains

A site answers at its **site address** — the address the host gave it, a subdomain of the installation (`<name>.mosetta.app` in Mosetta Cloud). A **custom domain** of your own leads to the same site: you prove that you control the name with a DNS `TXT` record, route it with a `CNAME`, then verify it here. HTTPS follows once both have propagated.

- **Where:** **Domains** in the sidebar.
- **What you can do:** read the site address; add a custom domain and get its two DNS records; **Verify DNS**; disconnect a domain (the dialog asks again).
- **Rights and limits:** adding, verifying and disconnecting need the *Manage custom domains* permission; everyone else in the project reads the settings. For a root domain, use your DNS provider's ALIAS, ANAME or CNAME flattening instead of a `CNAME`. A host that routes no custom domains says so here.

<a id="scopes" name="scopes"></a>
## Scopes

A scope is a named group of a project's pages, prefabs and API addresses — `blog`, `docs`, `common`. Roles are granted per scope, so one role may publish in `blog` and only read in `docs`. The scope selected above the navigation filters the lists and is where new pages go.

- **Where:** **Scopes** in the sidebar, where the host provides scopes; a scope's own page holds its settings.
- **What you can do:** create a scope; change its title and description; move pages into it; delete an empty scope.
- **Rights and limits:** creating a scope needs a project-wide permission, and changing one needs the management of that scope. `common` is the initial scope and cannot be deleted. Creating a scope gives nobody any extra access: assign a role for that.

<a id="roles" name="roles"></a>
## Roles and people

A role is a named set of permissions — which operations are allowed, in which scopes — assigned to people. A role may include other whole roles; the role editor shows the permissions that result and refuses a circular inclusion. A person joins the project through an invitation that offers one or more roles and expires; the roles a person holds can be changed, a role can be revoked, and a pending invitation can be revoked too.

- **Where:** **People** and **Roles** in the sidebar, where the host provides them.
- **What you can do:** create and edit a role; create an invitation with the roles it offers; change the roles of a person; remove someone from the project (the dialog asks again).
- **Rights and limits:** creating and editing roles needs the role management of the project; assigning roles and revoking invitations needs the permission to assign. The system **Owner** role is fixed, and a project must keep at least one person with universal access.

<a id="mcp" name="mcp"></a>
## API addresses and the MCP connector

An API address is a route of the site that answers with its code instead of a page: the **MCP connector** (`/mcp`) that assistants connect to, a webhook, a feed. Each is published like a page and lives at its own route. The connector's form sets who may connect (sign-in required, or optional — each tool still decides), which of the site's tools it serves, its name in the assistant, and what the assistant is told about the site.

- **Where:** **API** in the sidebar. **New address** publishes one; a card opens it to change it.
- **What you can do:** create an address from what the site's code offers; publish it again after a change; for the connector, choose its tools and its sign-in policy.
- **Rights and limits:** publishing an address needs the publish permission, as a page does. A tool called over the connector runs with the permissions of the person (or key) that signed in — never beyond them.
- How the endpoint, its OAuth 2.1 consent and its tools work: [The `/mcp` AI & Automation Plane](/server-pipeline#mcp-plane).

```cards
- [How Mosetta Works](/how-it-works) | layers | Tiles, palettes, pages and the factory behind them.
- [Server Pipeline & Serverless](/server-pipeline) | zap | Server actions, scoped secrets and the `/mcp` plane.
- [Preflight, Upgrades & Sync](/preflight-upgrades-and-sync) | package | Mass palette upgrades with batch rollback.
```
