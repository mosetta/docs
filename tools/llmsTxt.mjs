// THE TEXT OF THE `/llms.txt` ADDRESS: a compact index of this documentation for AI agents and
// plain HTTP clients, in the llms.txt convention — one H1, a blockquote saying what the file is,
// then link lists. Pure: nothing is read from disk or sent over HTTP here. Every link is a
// root-relative path (`/route`) because one page bundle serves two stages on different origins;
// the address's handler (`tiles/llmsTxt`) makes them absolute when it answers.
import { guideRouteOf, plainOf, routeOf } from './sitePages.mjs';

/** the most a listed description runs before it is cut at a word with an ellipsis */
const DESCRIPTION_MAX = 90;

/** one line of plain text, cut at a word with an ellipsis when it runs past `max` */
export function summarize(text, max = DESCRIPTION_MAX) {
  const line = plainOf(text ?? '').replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const at = line.lastIndexOf(' ', max - 1);
  return `${line.slice(0, at >= max / 2 ? at : max - 1).replace(/[\s,;:.]+$/, '')}…`;
}

/** link text on one line, its brackets escaped so it cannot end the link early */
const labelOf = (text) => plainOf(text).replace(/[[\]]/g, (mark) => `\\${mark}`).replace(/\s+/g, ' ').trim();

/** a link list entry: `- [title](/route): description` */
const entryOf = (title, route, description) => `- [${labelOf(title)}](${route}): ${summarize(description)}`;

/** the commands a new project lives by, each with what it does */
export const CLI_COMMANDS = [
  ['npm create mosetta@latest . --yes', 'a new project in the folder you are in'],
  ['npm create mosetta@latest my-site', 'or in a new folder, then: cd my-site'],
  ['pnpm install', 'or: npm install'],
  ['npx mosetta add tile pricingCard --server', 'a new tile, its settings and a starter test'],
  ['pnpm test', 'Vitest and @mosetta/testing'],
  ['npx mosetta build', 'typecheck, then build into dist/'],
  ['npx mosetta dev --open', 'http://localhost:3000 with /workbench; Ctrl+C stops it'],
  ['npx mosetta login && npx mosetta push --draft', 'sign in, then upload a draft'],
  ['npx mosetta push', 'publish a new version'],
];

/** a `notice` tile end to end: its files in the order an author writes them */
export const WORKING_EXAMPLE = [
  ['tiles/notice/notice.settings.ts', 'ts', `import { bindable, settingsOf, z } from '@mosetta/settings';

export interface INoticeSettings {
  readonly title: string;
  readonly body: string;
}

export const settings = settingsOf<INoticeSettings>()(z.object({
  title: bindable(z.string().describe('The heading')),
  body: bindable(z.string().describe('The message')),
}).describe('A notice with a dismiss button'));`],
  ['tiles/notice/noticeCommon.ts', 'ts', `import { ServerActionToken } from '@mosetta/server-action/core';

/** what \`dismiss\` takes and answers: the notice's id, and how many times it was dismissed */
export const dismissToken = new ServerActionToken<{ id: string }, { count: number }>({
  actionName: 'dismiss',
});`],
  ['tiles/notice/notice.component.tsx', 'tsx', `import { defineComponentSide, useSettings } from '@mosetta/react';
import { useServerAction } from '@mosetta/react/server-action';
import { EServerActionStart } from '@mosetta/server-action/core';
import { dismissToken } from './noticeCommon';
import type { INoticeSettings } from './notice.settings';

export default defineComponentSide<INoticeSettings>({
  Component() {
    const { title, body } = useSettings<INoticeSettings>();
    const dismiss = useServerAction({ token: dismissToken, start: EServerActionStart.START_MANUAL });
    return (
      <aside className="notice">
        <h2>{title}</h2>
        <p>{body}</p>
        <button type="button" disabled={dismiss.isLoading()} onClick={() => dismiss.start?.({ id: 'notice' })}>
          Dismiss ({dismiss.isSuccess() ? dismiss.serverData.count : 0})
        </button>
      </aside>
    );
  },
  bindable: { title: 'text', body: 'text' },
  defaultSettings: () => ({ title: 'Notice', body: 'Edit this text in the workbench.' }),
});`],
  ['tiles/notice/notice.server.ts', 'ts', `import { DATABASE_TOKEN, DiInject, DiServerAction, ServerAction, defineServerSide } from '@mosetta/server-action/server';
import type { ICreateSchema, IDatabase, IServerActionAccess, IServerActionPayload } from '@mosetta/server-action/server';
import { dismissToken } from './noticeCommon';

@DiServerAction(dismissToken, { description: 'Counts who dismissed the notice' })
class Dismiss extends ServerAction<{ id: string }, { count: number }> {
  constructor(@DiInject(DATABASE_TOKEN) private readonly db: IDatabase) {
    super();
  }

  authorize(_access: IServerActionAccess<{ id: string }>) {
    return true; // a visitor's click: anyone may call it — say so for every action
  }

  createSchema({ builder }: ICreateSchema) {
    return builder.object({ id: builder.string().min(1).max(64) });
  }

  async action({ input }: IServerActionPayload<{ id: string }>) {
    await this.db.exec('CREATE TABLE IF NOT EXISTS dismissals (id TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0)');
    await this.db.prepare('INSERT INTO dismissals (id, count) VALUES (?, 1) ON CONFLICT (id) DO UPDATE SET count = count + 1').bind(input.id).run();
    const row = await this.db.prepare('SELECT count FROM dismissals WHERE id = ?').bind(input.id).first<{ count: number }>();
    return { count: row?.count ?? 0 };
  }
}

export default defineServerSide({ services: [Dismiss] });`],
];

/** where agents lose time in a new project */
export const RULES = [
  'Import `z` from `@mosetta/settings`, never from `zod`: a project has no `zod` dependency of its own.',
  'No `node:*`, `cloudflare:*` or Durable Object imports inside `tiles/`: tile code runs in a portable isolate (local Node.js, a VPS or the Cloud), so use standard Web APIs.',
  'Every `ServerAction` declares an explicit `authorize()` and a Zod `createSchema()`; the database and secrets arrive only through `DATABASE_TOKEN` and `SECRETS_TOKEN`.',
  '`mosetta build` refuses a project with no tile, prefab or page on purpose: add a tile first with `npx mosetta add tile <name> --server`.',
  'Start from a scaffold so `package.json#exports`, the tests and `pnpm-workspace.yaml` are in place; `mosetta add tile` registers each new tile in `package.json#exports`.',
];

/** the H1 the file opens with */
export const LLMS_TXT_TITLE = '# Mosetta';

/**
 * The whole text of `/llms.txt`.
 * @param {{ guides?: { title: string, description?: string, slug: string }[], documented?: { name: string, description?: string }[],
 *   routes?: Iterable<string> | null }} input — `routes` (every route the site serves), when given,
 *   makes a link to a page that does not exist an error.
 * @returns {string}
 */
export function renderLlmsTxt({ guides = [], documented = [], routes = null } = {}) {
  const width = Math.max(...CLI_COMMANDS.map(([command]) => command.length));
  const text = [
    LLMS_TXT_TITLE,
    '',
    '> Mosetta is an open protocol for modular websites built from autonomous, versioned tiles: React UI, typed settings, isolated SQLite databases and visual editing, portable across local Node.js, a self-hosted VPS and Mosetta Cloud.',
    '> This file indexes its documentation for AI agents and plain HTTP clients; every link is a page of this site.',
    '',
    '## Guides',
    '',
    ...guides.map((guide) => entryOf(guide.title, guideRouteOf(guide), guide.description)),
    '',
    '## Reference',
    '',
    ...documented.map((pkg) => entryOf(routeOf(pkg), routeOf(pkg), pkg.description)),
    '',
    '## CLI commands',
    '',
    'Inside a project folder:',
    '',
    '```bash',
    ...CLI_COMMANDS.map(([command, about]) => `${command.padEnd(width)}  # ${about}`),
    '```',
    '',
    '## Working example',
    '',
    'A `notice` tile: settings, the action its button calls, the UI and the server side. `npx mosetta add tile notice --server` lays out the folder and registers the tile in `package.json#exports`.',
    '',
    ...WORKING_EXAMPLE.flatMap(([file, language, code]) => [`\`${file}\`:`, '', `\`\`\`${language}`, code, '```', '']),
    '## Rules agents trip on',
    '',
    ...RULES.map((rule) => `- ${rule}`),
    '',
  ].join('\n');
  if (routes) {
    const known = routes instanceof Set ? routes : new Set(routes);
    for (const [, route] of text.matchAll(/\]\((\/[^)\s]+)/g)) {
      if (!known.has(route)) throw new Error(`llms.txt links to a page the site does not have: ${route}`);
    }
  }
  return text;
}
