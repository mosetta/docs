// The site's `/llms.txt` address: a `text/plain` index of this documentation for AI agents and
// plain HTTP clients. The address's published settings carry the whole text (`settings.text`, as
// `tools/llmsTxt.mjs` writes it) with root-relative links, and the handler answers it with those
// links made absolute on the origin the request came to: one page bundle serves two stages.
import { DiServerEndpoint, ServerEndpoint, defineServerSide } from '@mosetta/server-action/server';
import type { IServerEndpointCall } from '@mosetta/server-action/server';

/** a public file: a cache may keep it for five minutes */
const HEADERS = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' } as const;

/** root-relative links (`](/route)`) made absolute on `origin`; every other link is left as it is */
export function absoluteLinks(text: string, origin: string): string {
  return text.replace(/\]\((\/(?!\/)[^)\s]*)/g, `](${origin}$1`);
}

const LOOPBACK_HOST_RE = /^(?:localhost|127\.\d+\.\d+\.\d+|\[::1\])$/;

/**
 * The origin a visitor reached the site on. Behind a TLS-terminating proxy (the self-hosted VPS
 * behind its Caddy) the request arrives here as `http:`; a public site is served over https unless
 * the proxy says the visitor used http. A loopback address is a local run and stays as it came.
 */
export function publicOriginOf(request: Request): string {
  const url = new URL(request.url);
  if (url.protocol !== 'http:' || LOOPBACK_HOST_RE.test(url.hostname)) return url.origin;
  const forwarded = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return forwarded === 'http' ? url.origin : `https://${url.host}`;
}

@DiServerEndpoint('llmsTxt', {
  title: 'Documentation index for assistants (llms.txt)',
  description: 'Answers the documentation index for AI agents and plain HTTP clients as text/plain',
  route: '/llms.txt',
  settings: (z) => z.object({
    text: z.string().describe('The whole file: Markdown with root-relative links, as tools/llmsTxt.mjs writes it'),
  }),
})
class LlmsTxtEndpoint extends ServerEndpoint {
  authorize() {
    return true; // a public file
  }

  async handle({ request, endpoint }: IServerEndpointCall) {
    const text = endpoint.settings.text;
    // The runner hands an address's settings over unchecked: an address published without its text has nothing to serve.
    if (typeof text !== 'string' || !text.trim()) {
      return new Response('This address carries no llms.txt text.\n', {
        status: 404,
        headers: { 'content-type': HEADERS['content-type'], 'cache-control': 'no-store' },
      });
    }
    return new Response(absoluteLinks(text, publicOriginOf(request)), { headers: HEADERS });
  }
}

export default defineServerSide({ services: [LlmsTxtEndpoint] });
