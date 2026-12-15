import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gatherGuides } from '../tools/guides.mjs';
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
  expect(pkg.mosetta).toEqual({});
  expect(existsSync('mosetta.json')).toBe(false);
  for (const key of ['brand', 'libraries', 'devLibraries', 'publish', 'id']) expect(pkg[key]).toBeUndefined();
  expect(JSON.stringify(pkg)).not.toMatch(/https?:\/\/[^\s"']*mosetta\.(?:org|dev|link)|workspace:|file:|link:/);
});

it('keeps guides public, current and internally linked', () => {
  const guides = gatherGuides();
  const copy = guides.map(({ file }) => readFileSync(file, 'utf8')).join('\n');
  expect(copy + readFileSync('README.md', 'utf8')).not.toMatch(/@mosetta\/docs-site|_ns_|mosetta\.json|\bADR-\d{3,4}\b|mosetta-docs\/|docs\/requirements\//);
  expect(copy).toContain('package.json');
  expect(copy).toContain('exports');
  expect(copy).toMatch(/"mosetta"|package\.json#mosetta|`mosetta`/);
  expect(copy).toContain('.mosetta/publish.json');
  const pages = JSON.parse(composeBundle().bundle).entries;
  const routes = new Set(pages.map((page) => page.document.pattern));
  for (const [, route] of copy.matchAll(/\]\((\/[^#)\s]+)/g)) expect(routes.has(route), route).toBe(true);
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
