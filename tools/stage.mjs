import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import { build, cli, composeBundle, digestOf, palette, repo, version } from './pack.mjs';
import { stageOf } from './targets.mjs';
import { gatherDocs } from './gather.mjs';
import { gatherGuides } from './guides.mjs';
import { renderLlmsTxt } from './llmsTxt.mjs';

const [target] = process.argv.slice(2);
const { api, cabinet, code, site } = stageOf(target);
const token = process.env.MOSETTA_TOKEN?.trim() || process.env.MOSETTA_API_TOKEN?.trim();
const operator = process.env.MOSETTA_OPERATOR_TOKEN?.trim() || process.env.MOSETTA_API_TOKEN?.trim();
if (!token || !operator) throw new Error('Set the palette and operator tokens for the selected stage');

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(120_000) });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.ok === false) {
    throw new Error(`${url}: HTTP ${response.status} ${body?.error?.code ?? 'INVALID_RESPONSE'}`);
  }
  return body;
}

async function requestOptional(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(120_000) });
  if (response.status === 404) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.ok === false) {
    throw new Error(`${url}: HTTP ${response.status} ${body?.error?.code ?? 'INVALID_RESPONSE'}`);
  }
  return body;
}

async function release() {
  const { editorVersion, uiVersion } = gatherDocs();
  const [catalog, platform, editorCatalog, uiCatalog] = await Promise.all([
    request(`${code}/projects/docs/index.json`),
    requestOptional(`${code}/projects/platform/index.json`),
    requestOptional(`${code}/projects/editor/index.json`),
    requestOptional(`${code}/projects/ui-kit/index.json`),
  ]);
  for (const [name, pin, own] of [
    ['@mosetta/editor', editorVersion, editorCatalog],
    ['@mosetta/ui-kit-react', uiVersion, uiCatalog],
  ]) {
    const ownEntry = own?.palettes?.[name];
    const platformEntry = platform?.palettes?.[name];
    if (!ownEntry?.latest && !platformEntry?.versions?.includes(pin)) {
      throw new Error(`Release ${name}@${pin} on ${target} first`);
    }
  }
  const current = catalog.palettes[palette];
  // Retrying an interrupted page application can only apply the exact same bytes.
  if (current?.latest === version) return digestOf(composeBundle().bundle);
  if (current?.versions.includes(version)) throw new Error('This version already exists. Increment package.json version.');
  const known = await request(`${api}/v1/palettes/${palette}/released`, {
    headers: { authorization: `Bearer ${token}`, 'x-mosetta-project': 'docs' },
  });
  // Include stylesheets locally. Hydrated components load their CSS from the site's code origin.
  const released = known.released.filter((id) => !(id.startsWith('deps/') && id.endsWith('.css')));
  const root = mkdtempSync(path.join(tmpdir(), 'mosetta-docs-'));
  try {
    const descriptor = path.join(root, 'released.json');
    writeFileSync(descriptor, JSON.stringify({ released }));
    const digest = build(path.join(root, 'dist'), descriptor);
    copyFileSync(path.join(repo, 'package.json'), path.join(root, 'package.json'));
    const git = path.join(repo, '.git');
    cli(['push', '--root', root, '--target', target, '--cabinet', cabinet, '--api', api,
      '--target-path', `palettes/${palette}`, '--project', 'docs', '--no-build'], {
      ...process.env,
      ...(existsSync(git) ? { GIT_DIR: git, GIT_WORK_TREE: repo } : {}),
      MOSETTA_TOKEN: token, MOSETTA_AUTH_ORIGINS: `${cabinet},${api}`,
    });
    return digest;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function pages(action, digest) {
  return request(`${api}/v1/operator/system-pages`, {
    method: 'POST',
    headers: { authorization: `Bearer ${operator}`, 'content-type': 'application/json' },
    body: JSON.stringify({ site: 'docs', version, action, digest }),
  });
}

const digest = await release();
const plan = await pages('plan');
if (plan.digest !== digest) throw new Error('The active page bundle differs from this build');
const receipt = await pages('apply', digest);
if (receipt.digest !== digest) throw new Error('Unexpected receipt');
console.log(`${target} applied ${receipt.changes.length} documents at ${palette}@${version}`);
for (const route of ['/', '/quick-start', '/core']) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const response = await fetch(site + route, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
    const text = await response.text();
    if (response.status === 200 && text.includes(`${palette}@${version}`)) {
      console.log(`${site + route} HTTP 200, ${palette}@${version}`);
      break;
    }
    if (attempt === 6) throw new Error(`Expected HTTP 200 with ${palette}@${version} at ${site + route}`);
    await delay(2_000);
  }
}
// The text index is an address, not a page: its handler answers the text this build wrote, every
// link made absolute on the stage's origin.
const expected = renderLlmsTxt({ guides: gatherGuides(), documented: gatherDocs().documented });
for (let attempt = 1; attempt <= 6; attempt++) {
  const response = await fetch(`${site}/llms.txt`, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  const type = response.headers.get('content-type') ?? '';
  const served = (await response.text()).replaceAll(`](${site}`, '](');
  if (response.status === 200 && type.startsWith('text/plain') && served === expected) {
    console.log(`${site}/llms.txt HTTP 200, ${type}`);
    break;
  }
  if (attempt === 6) throw new Error(`Expected HTTP 200 text/plain with the llms.txt of this build at ${site}/llms.txt (HTTP ${response.status}, ${type})`);
  await delay(2_000);
}
