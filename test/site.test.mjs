import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gatherGuides } from '../tools/guides.mjs';
import { headingAnchorsOf, markdownBlocks } from '../tools/markdown.mjs';
import { guideRouteOf } from '../tools/sitePages.mjs';
import { composeBundle, palette, version } from '../tools/pack.mjs';
import { stageOf } from '../tools/targets.mjs';

it('declares a host-independent palette in package.json', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(pkg.name).toBe('@mosetta/docs');
  expect(pkg.description.trim()).toBeTruthy();
  expect(pkg.main).toBeUndefined();
  expect(pkg.exports).toEqual({ './*': './tiles/*/*.component.tsx', './llmsTxt': './tiles/llmsTxt/llmsTxt.server.ts' });
  // The handler imports the Author SDK's server side: a production dependency, pinned with the rest.
  expect(pkg.dependencies['@mosetta/server-action']).toBe(pkg.dependencies['@mosetta/core']);
  expect(pkg.mosetta).toEqual({ title: 'Docs', icon: './assets/icon.svg', cover: './assets/cover.svg' });
  expect(existsSync('mosetta.json')).toBe(false);
  for (const key of ['brand', 'libraries', 'devLibraries', 'publish', 'id']) expect(pkg[key]).toBeUndefined();
  expect(JSON.stringify(pkg)).not.toMatch(/https?:\/\/[^\s"']*mosetta\.(?:org|dev|link)|workspace:|file:|link:/);
});

it('keeps guides public, current and internally linked, anchors included', () => {
  const guides = gatherGuides();
  const copy = guides.map(({ file }) => readFileSync(file, 'utf8')).join('\n');
  expect(copy + readFileSync('README.md', 'utf8')).not.toMatch(/@mosetta\/docs-site|_ns_|mosetta\.json|\bADR-\d{3,4}\b|mosetta-docs\/|docs\/requirements\//);
  expect(copy).toContain('package.json');
  expect(copy).toContain('exports');
  expect(copy).toMatch(/"mosetta"|package\.json#mosetta|`mosetta`/);
  expect(copy).toContain('.mosetta/publish.json');
  const pages = JSON.parse(composeBundle().bundle).entries;
  const routes = new Set(pages.map((page) => page.document.pattern));
  const anchors = new Map(guides.map((guide) => [guideRouteOf(guide), new Set(headingAnchorsOf(guide.markdown, guide.file).values())]));
  for (const [, route, anchor] of copy.matchAll(/\]\((\/[^#)\s]+)(?:#([^)\s]+))?\)/g)) {
    expect(routes.has(route), route).toBe(true);
    if (anchor !== undefined) expect(anchors.get(route)?.has(anchor), `${route}#${anchor}`).toBe(true);
  }
});

it('gives a heading the anchor written above it and keeps the made ones apart', () => {
  const markdown = [
    '<a id="pages" name="pages"></a>',
    '## Pages, drafts and revisions',
    '',
    'Text.',
    '',
    '### Pages',
    '',
    '<a id="deep" name="deep"></a>',
    '',
    '#### Deep part',
  ].join('\n');
  expect(markdownBlocks(markdown).filter((block) => block.type === 'heading').map((block) => [block.level, block.anchor]))
    .toEqual([[2, 'pages'], [3, undefined], [4, 'deep']]);
  expect([...headingAnchorsOf(markdown).values()]).toEqual(['pages', 'pages-2', 'deep']);
});

it('reports a written anchor that names no heading, and refuses one that is taken', () => {
  const unused = { type: 'anchor', error: expect.stringContaining('is not used') };
  expect(markdownBlocks('<a id="lost" name="lost"></a>\n\nA paragraph, not a heading.')[0]).toMatchObject(unused);
  expect(markdownBlocks('Text.\n<a id="tail" name="tail"></a>\n').at(-1)).toMatchObject(unused);
  // The title of a page is the page itself: a link to it needs no anchor.
  expect(markdownBlocks('<a id="title" name="title"></a>\n# Title\n')[0]).toMatchObject(unused);
  // The rule of the anchored heading: a letter or a digit first, then letters, digits, dashes, dots and underscores.
  expect(markdownBlocks('<a id="-bad" name="-bad"></a>\n## A\n')[0]).toMatchObject(unused);
  expect(markdownBlocks('<a id="-bad" name="-bad"></a>\n## A\n')[1]).toEqual({ type: 'heading', level: 2, text: 'A' });
  expect(() => headingAnchorsOf('<a id="one" name="one"></a>\n## A\n\n<a id="one" name="one"></a>\n## B', 'g.md'))
    .toThrow('g.md: two headings land on #one');
  expect(() => headingAnchorsOf('## A b\n\n<a id="a-b" name="a-b"></a>\n## C')).toThrow('two headings land on #a-b');
  expect([...headingAnchorsOf('<a id="a-b" name="a-b"></a>\n## A\n\n## A, b!').values()]).toEqual(['a-b', 'a-b-2']);
});

it('packs a deterministic, complete set of pages, previews and assets', () => {
  const { bundle, files } = composeBundle();
  expect(composeBundle().bundle).toBe(bundle);
  const { entries } = JSON.parse(bundle);
  const page = (name) => entries.find((entry) => entry.name === name);
  expect(page('mcpReference').document.pattern).toBe('/mcp-reference');
  expect(page('workbench')).toMatchObject({
    locked: true,
    document: {
      reference: expect.stringMatching(/^@mosetta\/editor@\d+\.\d+\.\d+\/page$/),
      children: [{ reference: '@mosetta/editor@live/workbench/prefab' }],
    },
  });
  expect(page('mcp')).toMatchObject({
    locked: true,
    document: {
      reference: expect.stringMatching(/^@mosetta\/editor@\d+\.\d+\.\d+\/mcp\/server$/),
      endpoint: { handler: 'mcp' },
    },
  });
  expect(page('llmsTxt')).toMatchObject({
    locked: true,
    document: {
      id: 'llmsTxt',
      reference: `${palette}@${version}/llmsTxt/server`,
      pattern: '/llms.txt',
      endpoint: { kind: 'handler', handler: 'llmsTxt' },
      settings: { text: expect.stringContaining('# Mosetta') },
      children: [],
    },
  });
  expect(JSON.stringify(page('home'))).not.toMatch(/\bNew site\b|Your site is ready|Open the editor at \/workbench to change this page/i);
  expect(bundle).toContain(`${palette}@${version}/demoCounter`);
  expect(bundle).toContain(`${palette}@${version}/demoMosaic`);
  expect(bundle).not.toContain('"targetReference":""');
  expect(files.size).toBeGreaterThanOrEqual(6);
  for (const file of files.keys()) expect(bundle).toContain('mosetta-palette-asset:' + file);
});

it('rejects unknown stage targets before looking up credentials', () => {
  expect(() => stageOf('prod')).toThrow();
  expect(() => stageOf()).toThrow();
  expect(stageOf('stage-cf').site).toBe('https://docs.mosetta.dev');
  expect(stageOf('stage-vps').site).toBe('https://docs.mosetta.link');
});
