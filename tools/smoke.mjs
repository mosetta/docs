import { chromium } from 'playwright';
import { palette, version } from './pack.mjs';
import { stageOf } from './targets.mjs';

const { site } = stageOf(process.argv[2]);
// The text index is an address: a plain client gets it without a browser.
const index = await fetch(`${site}/llms.txt`, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
const indexType = index.headers.get('content-type') ?? '';
const indexText = await index.text();
if (index.status !== 200 || !/^text\/plain\b/i.test(indexType) || !indexText.startsWith('# Mosetta\n')
  || /\]\(\//.test(indexText) || !indexText.includes(`](${site}/`)) {
  throw new Error(`Expected HTTP 200 text/plain with absolute links at ${site}/llms.txt`);
}
console.log(`${site}/llms.txt HTTP 200, ${indexType}`);
const browser = await chromium.launch();
const errors = [];
const sheets = new Set();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'stylesheet') errors.push(`Failed CSS request: ${request.url()}`);
  });
  page.on('response', (response) => {
    if (response.request().resourceType() !== 'stylesheet') return;
    if (response.status() !== 200 || !/^text\/css\b/i.test(response.headers()['content-type'] ?? '')) {
      errors.push(`Invalid CSS response: ${response.status()} ${response.url()}`);
    }
    sheets.add(response.url());
  });
  for (const route of ['/', '/preflight-upgrades-and-sync', '/core']) {
    const response = await page.goto(site + route, { waitUntil: 'networkidle' });
    if (response.status() !== 200 || !(await response.text()).includes(`${palette}@${version}`)) {
      throw new Error(`Expected HTTP 200 with ${palette}@${version} at ${site + route}`);
    }
    await page.locator(route === '/' ? '.docs-hero__title' : '.docs-shell__article').waitFor();
    const links = await page.locator('link[rel="stylesheet"]').evaluateAll((nodes) =>
      nodes.map((link) => ({ href: link.href, loaded: Boolean(link.sheet) })));
    if (!links.length || links.some((item) => !item.loaded)) errors.push(`Missing stylesheet on ${route}`);
    if (route !== '/' && !links.some((item) => new URL(item.href).pathname.endsWith('/inline.css'))) errors.push(`Missing inline.css on ${route}`);
    const sticky = await page.locator('.docs-topbar').evaluate((node) => getComputedStyle(node).position === 'sticky');
    if (!sticky) errors.push(`Top bar has no sticky style on ${route}`);
    console.log(`${site + route} HTTP 200, ${links.length} stylesheet links`);
  }
  if (!sheets.size || errors.length) throw new Error(`Stylesheets: ${sheets.size}. Errors: ${errors.join('\n')}`);
  console.log(`${palette}@${version}: ${sheets.size} stylesheets, no console or page errors`);
} finally {
  await browser.close();
}
