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
    return new Response(absoluteLinks(text, new URL(request.url).origin), { headers: HEADERS });
  }
}

export default defineServerSide({ services: [LlmsTxtEndpoint] });
