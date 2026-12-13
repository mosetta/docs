import path from 'node:path';
import { gatherDocs } from './tools/gather.mjs';
import { gatherGuides } from './tools/guides.mjs';
import { docsSitePages } from './tools/sitePages.mjs';
import { markdownBlocks } from './tools/markdown.mjs';

/** Compose all public and shared pages offline. The snapshot pins the editor and UI tiles. */
export function systemPages({ version, assetUrl }) {
  const { repo, documented, index, knownTiles, editorVersion, uiVersion, sharedPages } = gatherDocs();
  const guides = gatherGuides();
  const versions = new Map([
    ['@mosetta/docs', version],
    ['@mosetta/editor', editorVersion],
    ['@mosetta/ui-kit-react', uiVersion],
  ]);
  const ref = (pkg, tile) => {
    if (!knownTiles.has(`${pkg}/${tile}`) || !versions.has(pkg)) throw new Error(`Unknown tile ${pkg}/${tile}`);
    return `${pkg}@${versions.get(pkg)}/${tile}`;
  };
  for (const guide of guides) {
    for (const block of markdownBlocks(guide.markdown)) {
      if (block.error) throw new Error(`${guide.file}: ${block.error}`);
    }
  }
  const pages = docsSitePages({
    repo, documented, index, guides,
    refs: {
      docs: (tile) => ref('@mosetta/docs', tile),
      ui: (tile) => ref('@mosetta/ui-kit-react', tile),
      tile(address) {
        const split = address.lastIndexOf('/');
        return ref(address.slice(0, split), address.slice(split + 1));
      },
    },
    imageUrlOf: (file) => assetUrl(path.resolve(repo, file)),
  });
  const entries = pages.map(({ name, route, meta, layout }) => ({
    kind: 'pages',
    name,
    document: {
      id: name,
      reference: ref('@mosetta/editor', 'page'),
      fallback: ref('@mosetta/editor', 'hostFallback'),
      pattern: route,
      ssr: true,
      meta,
      children: [layout],
    },
  }));
  return [...entries, ...sharedPages].sort((a, b) => a.name.localeCompare(b.name));
}
