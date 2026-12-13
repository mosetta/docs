export function stageOf(target) {
  const domain = new Map([['stage-cf', 'mosetta.dev'], ['stage-vps', 'mosetta.link']]).get(target);
  if (!domain) throw new Error('Select stage-cf or stage-vps');
  return {
    api: `https://api.${domain}`,
    cabinet: `https://platform.${domain}`,
    code: `https://code.${domain}`,
    site: `https://docs.${domain}`,
  };
}
