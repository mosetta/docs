import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DocIndex } from '@mosetta/build/docs';

const repo = fileURLToPath(new URL('../', import.meta.url));

/** Rebuild the public doc index exclusively from the pinned export. */
export function gatherDocs() {
  const snapshot = JSON.parse(readFileSync(path.join(repo, 'reference/api-v1.json'), 'utf8'));
  const { sdk, packages: documented, editorVersion, uiVersion, sharedPages, assets } = snapshot;
  const manifest = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'));
  if (snapshot.format !== 1 || sdk !== manifest.dependencies['@mosetta/core']) {
    throw new Error('Use an api-v1.json export matching the installed Author SDK');
  }
  for (const [file, digest] of Object.entries(assets)) {
    if (!/^packages\/[\w-]+\/docs-assets\/[\w.-]+\.(?:png|jpe?g|svg|webp|avif|gif)$/i.test(file)) {
      throw new Error(`Invalid reference image: ${file}`);
    }
    const bytes = readFileSync(path.join(repo, 'reference', file));
    if (createHash('sha256').update(bytes).digest('hex') !== digest) throw new Error(`Diagram mismatch: ${file}`);
  }
  const index = new DocIndex();
  for (const pkg of documented) {
    pkg.dir = path.join(repo, 'reference/packages', pkg.name.replace(/^@[^/]+\//, ''));
    for (const module of pkg.modules) index.add(module);
  }
  const issues = index.problems();
  if (issues.length) throw new Error(issues.map((issue) => issue.message).join('\n'));
  const knownTiles = new Set(snapshot.tiles);
  for (const name of readdirSync(path.join(repo, 'tiles'))) {
    const dir = path.join(repo, 'tiles', name);
    // a tile of this palette by either of its sides: a component, or a server side an address points at
    if (existsSync(path.join(dir, `${name}.component.tsx`)) || existsSync(path.join(dir, `${name}.server.ts`))) knownTiles.add(`@mosetta/docs/${name}`);
  }
  return { repo, sdk, documented, index, knownTiles, editorVersion, uiVersion, sharedPages };
}
