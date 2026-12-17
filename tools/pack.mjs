import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { systemPages } from '../system-pages.mjs';

export const repo = fileURLToPath(new URL('../', import.meta.url));
export const { name: palette, version } = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'));
export const digestOf = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function cli(args, env = process.env) {
  const childEnv = { ...env };
  delete childEnv.MOSETTA_OPERATOR_TOKEN;
  delete childEnv.MOSETTA_API_TOKEN;
  if (args[0] === 'build') delete childEnv.MOSETTA_TOKEN;
  execFileSync('mosetta', args, { cwd: repo, env: childEnv, stdio: 'inherit' });
}

export function readImage(file) {
  const rel = path.relative(repo, realpathSync(file)).split(path.sep).join('/');
  if (!/^(?:assets|reference\/packages\/[\w-]+\/docs-assets)\/[\w.-]+\.(?:png|jpe?g|svg|webp|avif|gif)$/i.test(rel)) {
    throw new Error(`Invalid image path: ${rel}`);
  }
  return readFileSync(file);
}

export function composeBundle() {
  const files = new Map();
  const entries = systemPages({
    version,
    assetUrl(file) {
      const bytes = readImage(file);
      const name = digestOf(bytes) + path.extname(file).toLowerCase();
      files.set(name, bytes);
      return 'mosetta-palette-asset:' + name;
    },
  });
  const routes = new Set(entries.map(({ document }) => document.pattern));
  if (!routes.has('/') || routes.size !== entries.length || new Set(entries.map(({ name }) => name)).size !== entries.length) {
    throw new Error('Expected unique page names and routes with a home page');
  }
  return { files, bundle: JSON.stringify({ format: 1, palette, version, entries }) + '\n' };
}

export function build(out, released) {
  cli(['build', '--root', repo, '--out', out, '--no-showcase', ...(released ? ['--released', released] : ['--standalone'])]);
  const dir = path.join(out, 'public', `${palette}@${version}`);
  const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  if (manifest.pkg !== palette || manifest.release !== version || !manifest.entities.some(({ id }) => id === `${palette}@${version}/docsShell/component`)
    || /_ns_|@mosetta\/docs-site/.test(JSON.stringify(manifest))) {
    throw new Error('Unexpected documentation palette manifest');
  }
  const descriptor = manifest.entities.find(({ reference }) => reference.type === 'distribution');
  for (const key of ['icon', 'cover']) {
    if (!descriptor?.[key] || !readFileSync(path.join(dir, descriptor[key])).equals(readImage(path.join(repo, 'assets', key + '.svg')))) {
      throw new Error(`Missing or incorrect catalog ${key}`);
    }
  }
  const { files, bundle } = composeBundle();
  // The CLI logs and skips a server side it cannot bundle; an address pointing at it would be dead.
  const address = JSON.parse(bundle).entries.find(({ document }) => document.endpoint && document.reference.startsWith(`${palette}@${version}/`));
  const serverFile = path.join(out, 'private', `${palette}@${version}`, 'llmsTxt', 'llmsTxt.server.json');
  const server = existsSync(serverFile) ? JSON.parse(readFileSync(serverFile, 'utf8')) : null;
  if (!server || server.id !== address?.document.reference || !server.offers?.handlers?.some(({ name }) => name === address.document.endpoint.handler)) {
    throw new Error('Expected the bundled llmsTxt server side to offer the handler its address points at');
  }
  mkdirSync(path.join(dir, 'site-assets'), { recursive: true });
  for (const [file, bytes] of files) writeFileSync(path.join(dir, 'site-assets', file), bytes);
  writeFileSync(path.join(dir, 'site-pages.json'), bundle);
  console.log(`Packed ${JSON.parse(bundle).entries.length} pages and ${files.size} assets into ${palette}@${version}`);
  return digestOf(bundle);
}
