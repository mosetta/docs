// Minimal HTTP JSON-RPC client for the selected stage.
export function mcpClient(api, token) {
  let id = 0;
  async function rpc(method, params) {
    const bearer = typeof token === 'function' ? await token() : token;
    const res = await fetch(`${api}/mcp`, {
      redirect: 'manual',
      method: 'POST',
      headers: {
        authorization: `Bearer ${bearer}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-06-18',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method}: ${res.status}`);
    const data = text.trimStart().startsWith('{') ? text : text.split('\n').find((line) => line.startsWith('data:'))?.slice(5);
    const answer = JSON.parse(data ?? '{}');
    if (answer.error) throw new Error(`${method}: ${answer.error.message ?? JSON.stringify(answer.error)}`);
    return answer.result;
  }
  const call = (name, args) => rpc('tools/call', { name, arguments: args });
  return {
    initialize: () => rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'docs-compose', version: '0.1.0' } }),
    tools: async () => (await rpc('tools/list', {})).tools,
    call,
    async json(name, args) {
      const result = await call(name, args);
      const text = (result.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
      if (result.isError) throw new Error(`${name}: ${text.slice(0, 500)}`);
      return JSON.parse(text);
    },
  };
}
