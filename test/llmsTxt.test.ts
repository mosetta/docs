// The `/llms.txt` address: the text `tools/llmsTxt.mjs` writes, and the way its handler answers.
import { DESCRIBE_HEADER, ENDPOINT_HEADER, HostContextCodec } from '@mosetta/server-action/core';
import { describe, expect, it } from 'vitest';
import { gatherDocs } from '../tools/gather.mjs';
import { gatherGuides } from '../tools/guides.mjs';
import { CLI_COMMANDS, LLMS_TXT_TITLE, RULES, WORKING_EXAMPLE, renderLlmsTxt, summarize } from '../tools/llmsTxt.mjs';
import { composeBundle } from '../tools/pack.mjs';
import { plainOf, routeOf } from '../tools/sitePages.mjs';
import serverSide, { absoluteLinks } from '../tiles/llmsTxt/llmsTxt.server';

const { documented } = gatherDocs();
const guides = gatherGuides();
const text = renderLlmsTxt({ guides, documented });

/** every link in a Markdown text, in order */
const linksOf = (source: string) => [...source.matchAll(/\]\(([^)\s]+)\)/g)].map(([, href]) => href);

describe('the text of /llms.txt', () => {
  it('opens with one H1 and a blockquote, as the llms.txt convention asks', () => {
    expect(text.startsWith(`${LLMS_TXT_TITLE}\n\n> `)).toBe(true);
    expect(text.match(/^# .*$/gm)).toEqual([LLMS_TXT_TITLE]);
    expect(text).toContain('This file indexes its documentation for AI agents and plain HTTP clients');
  });

  it('lists every guide and every documented package on the route the site serves it at', () => {
    const guideRoutes = guides.map((guide: { slug: string }) => `/${guide.slug}`);
    const packageRoutes = documented.map((pkg: { name: string }) => routeOf(pkg));
    expect(guideRoutes).toHaveLength(12);
    expect(packageRoutes).toHaveLength(20);
    // the site keeps /mcp for its connector: the MCP package lives at /mcp-reference
    expect(packageRoutes).toContain('/mcp-reference');
    expect(packageRoutes).not.toContain('/mcp');
    expect(linksOf(text)).toEqual([...guideRoutes, ...packageRoutes]);
    for (const guide of guides) {
      expect(text).toContain(`- [${plainOf(guide.title)}](/${guide.slug}): `);
    }
    for (const pkg of documented) {
      expect(text).toContain(`- [${routeOf(pkg)}](${routeOf(pkg)}): `);
    }
  });

  it('names each CLI command with what it does', () => {
    const commands = [
      'npm create mosetta@latest . --yes',
      'npm create mosetta@latest my-site',
      'pnpm install',
      'npx mosetta add tile pricingCard --server',
      'pnpm test',
      'npx mosetta build',
      'npx mosetta dev --open',
      'npx mosetta login && npx mosetta push --draft',
      'npx mosetta push',
    ];
    expect(CLI_COMMANDS.map(([command]) => command)).toEqual(commands);
    const open = text.indexOf('```bash\n');
    const block = text.slice(open, text.indexOf('```', open + 8));
    for (const [command, about] of CLI_COMMANDS) {
      expect(block).toContain(`\n${command}`);
      expect(block).toContain(`# ${about}`);
    }
  });

  it('carries a working example laid out the way a tile is written', () => {
    expect(WORKING_EXAMPLE.map(([file]) => file)).toEqual([
      'tiles/notice/notice.settings.ts',
      'tiles/notice/noticeCommon.ts',
      'tiles/notice/notice.component.tsx',
      'tiles/notice/notice.server.ts',
    ]);
    const [, , settings] = WORKING_EXAMPLE[0];
    const [, , common] = WORKING_EXAMPLE[1];
    const [, , component] = WORKING_EXAMPLE[2];
    const [, , server] = WORKING_EXAMPLE[3];
    expect(settings).toContain(`import { bindable, settingsOf, z } from '@mosetta/settings';`);
    expect(common).toContain(`import { ServerActionToken } from '@mosetta/server-action/core';`);
    expect(component).toContain(`import { defineComponentSide, useSettings } from '@mosetta/react';`);
    expect(component).toContain('useSettings<INoticeSettings>()');
    for (const part of ['@DiServerAction(dismissToken', 'authorize(', 'createSchema({ builder }', 'DATABASE_TOKEN', 'defineServerSide({ services: [Dismiss] })']) {
      expect(server).toContain(part);
    }
    // the example keeps the rules it sits beside
    for (const [, , code] of WORKING_EXAMPLE) {
      expect(code).not.toMatch(/from '(?:zod|node:[^']*|cloudflare:[^']*)'/);
    }
    for (const [file, language, code] of WORKING_EXAMPLE) {
      expect(text).toContain(`\`${file}\`:\n\n\`\`\`${language}\n${code}\n\`\`\``);
    }
  });

  it('states the rules agents trip on', () => {
    expect(RULES).toHaveLength(5);
    for (const rule of RULES) expect(text).toContain(`- ${rule}`);
  });

  it('links only to pages the site has', () => {
    const { entries } = JSON.parse(composeBundle().bundle);
    const routes = entries.map(({ document }: { document: { pattern: string } }) => document.pattern);
    expect(routes).toContain('/llms.txt');
    expect(() => renderLlmsTxt({ guides, documented, routes })).not.toThrow();
    expect(() => renderLlmsTxt({ guides, documented, routes: new Set(['/']) })).toThrow('llms.txt links to a page the site does not have: /why-mosetta');
  });

  it('stays a file an agent reads in one go', () => {
    const bytes = Buffer.byteLength(text);
    expect(bytes).toBeGreaterThan(3_000);
    expect(bytes).toBeLessThan(12_000);
  });

  it('cuts a long description at a word', () => {
    expect(summarize('short', 80)).toBe('short');
    expect(summarize('one two three four five six', 14)).toBe('one two three…');
    expect(summarize('abcdefghijklmnopqrst uvwxyz', 10)).toBe('abcdefghi…');
    expect(summarize('Why monolithic websites and AI app generators hit a Day-2 wall', 50)).toBe('Why monolithic websites and AI app generators hit…');
    expect(summarize('**bold** and `code`', 80)).toBe('bold and code');
  });
});

describe('the handler of the /llms.txt address', () => {
  const ORIGIN = 'https://docs.example.dev';

  /** a request as the host hands it to the isolate: nobody vouched for, the address's settings in the endpoint header */
  const call = (settings: Record<string, unknown>, origin = ORIGIN) => serverSide.fetch(new Request(`${origin}/llms.txt`, {
    headers: {
      [ENDPOINT_HEADER]: HostContextCodec.encodeEndpoint({ address: 'llmsTxt', pattern: '/llms.txt', params: {}, handler: 'llmsTxt', settings }),
    },
  }));

  it('answers the text the address carries as text/plain, briefly cacheable', async () => {
    const response = await call({ text });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('public, max-age=300');
    const body = await response.text();
    expect(body.startsWith(`${LLMS_TXT_TITLE}\n`)).toBe(true);
    expect(body).toBe(absoluteLinks(text, ORIGIN));
    // the whole text, link for link, and nothing root-relative left
    expect(body.split(`](${ORIGIN}`).join('](')).toBe(text);
    expect(body).not.toMatch(/\]\(\//);
  });

  it('makes the links absolute on the origin each stage is asked on', async () => {
    const origins = ['https://docs.example.dev', 'https://docs.example.link'];
    for (const origin of origins) {
      const body = await (await call({ text }, origin)).text();
      expect(body).toContain(`](${origin}/quick-start)`);
      expect(body).toContain(`](${origin}/core)`);
      expect(body).toContain(`](${origin}/mcp-reference)`);
      // one stage's answer never names the other
      expect(body).not.toContain(`](${origins.find((other) => other !== origin)}/`);
    }
  });

  it('refuses an address published without its text', async () => {
    for (const settings of [{}, { text: '' }, { text: '   ' }, { text: 42 }, { text: null }]) {
      const response = await call(settings);
      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
  });

  it('tells the host what it offers: one handler, and the text that handler keeps', async () => {
    const response = await serverSide.fetch(new Request(`${ORIGIN}/_describe`, { headers: { [DESCRIBE_HEADER]: '1' } }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      actions: [],
      handlers: [{
        name: 'llmsTxt',
        route: '/llms.txt',
        settings: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } },
      }],
    });
  });

  it('leaves every link that is not root-relative alone', () => {
    const source = '](/a) ](/a#b) ](//host/x) ](https://x.dev/y) [a](b) `/a`';
    expect(absoluteLinks(source, 'https://s.dev')).toBe('](https://s.dev/a) ](https://s.dev/a#b) ](//host/x) ](https://x.dev/y) [a](b) `/a`');
  });

  it('names https on a public site reached through a TLS-terminating proxy, and keeps a local run as it came', async () => {
    const at = (url: string, headers: Record<string, string> = {}) => serverSide.fetch(new Request(url, {
      headers: { ...headers, [ENDPOINT_HEADER]: HostContextCodec.encodeEndpoint({ address: 'llmsTxt', pattern: '/llms.txt', params: {}, handler: 'llmsTxt', settings: { text } }) },
    }));
    const served = async (url: string, headers?: Record<string, string>) => (await at(url, headers)).text();

    // the self-hosted stage behind its Caddy: the request arrives as http, the visitor used https
    const proxied = await served('http://docs.example.link/llms.txt', { 'x-forwarded-proto': 'https' });
    expect(proxied).toContain('](https://docs.example.link/quick-start)');
    expect(proxied).not.toContain('](http://');
    // the same arrival without the header: a public site is served over https
    expect(await served('http://docs.example.link/llms.txt')).toBe(proxied);
    // a list of proxies: what the visitor used is the first
    expect(await served('http://docs.example.link/llms.txt', { 'x-forwarded-proto': 'https, http' })).toBe(proxied);

    // a site really served over http, and a local run: the origin as it came
    expect(await served('http://intranet.example/llms.txt', { 'x-forwarded-proto': 'http' })).toContain('](http://intranet.example/quick-start)');
    expect(await served('http://127.0.0.1:3000/llms.txt', { 'x-forwarded-proto': 'https' })).toContain('](http://127.0.0.1:3000/quick-start)');
    expect(await served('http://localhost:5173/llms.txt')).toContain('](http://localhost:5173/quick-start)');
  });
});
