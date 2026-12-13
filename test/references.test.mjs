import { expect, it } from 'vitest';
import { DocIndex } from '@mosetta/build/docs';
import { docsSitePages } from '../tools/sitePages.mjs';

it('sitePages.mjs builds pages with canonical @mosetta/docs & @mosetta/ui-kit-react refs and @preview blocks', () => {
  const index = new DocIndex();
  const uiModule = {
    address: '@mosetta/ui-kit-react/card',
    owner: '@mosetta/ui-kit-react',
    name: 'card',
    kind: 'tile',
    title: 'Card',
    body: 'Card block.',
    files: ['tiles/card/card.component.tsx'],
    sections: [],
  };
  index.add(uiModule);

  const documented = [
    {
      name: '@mosetta/ui-kit-react',
      description: 'UI kit',
      palette: { title: 'UI Kit' },
      owners: ['@mosetta/ui-kit-react'],
      modules: [uiModule],
    },
    {
      name: '@mosetta/docs',
      description: 'Docs tiles',
      palette: { title: 'Docs' },
      owners: ['@mosetta/docs'],
      modules: [],
    },
  ];
  const guides = [
    {
      slug: 'getting-started',
      title: 'Getting Started',
      description: 'Intro guide',
      markdown: '# Intro\n\n@preview @mosetta/ui-kit-react/card | Card Preview | {"text":"hello"}\n',
    },
  ];

  const pages = docsSitePages({
    documented,
    index,
    refs: {
      ui: (tile) => `@mosetta/ui-kit-react@1.0.0/${tile}`,
      docs: (tile) => `@mosetta/docs@1.0.0/${tile}`,
      tile: (addr) => {
        if (addr === 'docs/demoMosaic') {
          throw new Error('legacy docs/demoMosaic address passed to refs.tile');
        }
        if (addr === '@mosetta/ui-kit-react/card') return '@mosetta/ui-kit-react@1.0.0/card';
        if (addr === '@mosetta/docs/demoMosaic') return '@mosetta/docs@1.0.0/demoMosaic';
        return null;
      },
    },
    guides,
  });

  const homePage = pages.find((p) => p.route === '/');
  expect(homePage).toBeTruthy();
  expect(pages.some((p) => p.route.includes('getting-started'))).toBe(true);

  const uiPkgPage = pages.find((p) => p.route === '/ui-kit-react');
  expect(uiPkgPage?.layout?.settings?.sectionLabel).toMatch(/Tile Palette.*@mosetta\/ui-kit-react/);

  const pkgGrid = (homePage?.layout?.children ?? []).find((n) => n.settings?.heading === 'Packages & Tile Palettes');
  const pkgItems = pkgGrid ? JSON.parse(pkgGrid.settings.itemsJson) : [];
  const uiCard = pkgItems.find((item) => item.title === '@mosetta/ui-kit-react');
  expect(uiCard?.badge).toBeTruthy();
  expect(uiCard?.badge).not.toMatch(/^\d+ mod$/);

  const serialized = JSON.stringify(pages);
  expect(/_ns_/.test(serialized)).toBe(false);
  expect(serialized.includes('@mosetta/docs-site')).toBe(false);
  expect(serialized).toContain('@mosetta/ui-kit-react@1.0.0/card');
  expect(serialized).toContain('@mosetta/docs@1.0.0/demoMosaic');

  // Also verify PageBlocks.resolveTile fallback when refs.tile is omitted
  const fallbackPages = docsSitePages({
    documented,
    index,
    refs: {
      ui: (tile) => `@mosetta/ui-kit-react@1.0.0/${tile}`,
      docs: (tile) => `@mosetta/docs@1.0.0/${tile}`,
    },
    guides,
  });
  const fallbackSerialized = JSON.stringify(fallbackPages);
  expect(fallbackSerialized).toContain('@mosetta/docs@1.0.0/demoMosaic');
  expect(fallbackSerialized).toContain('@mosetta/ui-kit-react@1.0.0/card');
});
