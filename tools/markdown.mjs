// A SMALL MARKDOWN READER for the documentation the doc comments make: headings, paragraphs,
// fenced code (with optional title="..."), lists, quotes, tables, inline code, emphasis, links —
// plus generative doc directives (`@preview`, `@callout`, `@diagram`, standalone `![alt](src)`,
// ```preview, ```callout, ```tabs, ```steps, ```cards) and explicit `<a id>` anchors: one written
// above a heading gives that heading its anchor, so a link to it survives the words being reworded.
const PREVIEW_PACKAGE = /^(?:@[a-z0-9][a-z0-9-]{0,63}\/)?[a-z0-9][a-z0-9._-]{0,63}$/;

/** valid callout tones matching `tiles/callout` */
export const CALLOUT_TONES = Object.freeze(['why', 'tip', 'note', 'warning']);

const CALLOUT_TONE_SET = new Set(CALLOUT_TONES);
const TILE_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*(?:\/[a-zA-Z0-9][a-zA-Z0-9._-]*)*$/;

function isValidTileAddress(address) {
  if (typeof address !== 'string' || !address || address.includes('..')) return false;
  let slash = address.indexOf('/');
  if (address.startsWith('@')) {
    if (slash <= 1) return false;
    slash = address.indexOf('/', slash + 1);
  }
  if (slash <= 0) return false;
  const pkg = address.slice(0, slash);
  const tile = address.slice(slash + 1);
  return !pkg.endsWith('.') && PREVIEW_PACKAGE.test(pkg) && TILE_PATH_RE.test(tile);
}

const FENCE_RE = /^(\s*)(```|~~~)\s*([\w+-]*)(?:\s+(.*))?$/;
const HEADING_RE = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const UL_RE = /^(\s*)[-*+]\s+(.*)$/;
const OL_RE = /^(\s*)\d+[.)]\s+(.*)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const ANCHOR_LINE_RE = /^\s*<a id="([\w.-]+)" name="[\w.-]+"><\/a>\s*$/;
/** an anchor a link can name: the rule of the anchored heading's `anchor` setting */
const ANCHOR_ID_RE = /^[A-Za-z0-9][\w.-]{0,127}$/;
const PREVIEW_LINE_RE = /^@preview\s+(.+)$/;
const CALLOUT_LINE_RE = /^@callout\s+(.+)$/;
const DIAGRAM_LINE_RE = /^@diagram\s+(.+)$/;
const IMAGE_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;

/** a table row's cells (outer pipes optional; `\|` is a literal pipe) */
const cellsOf = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

/** the words of a Markdown text, without marks and link addresses */
export const plainOf = (markdown) => String(markdown)
  .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
  .replace(/`+([^`]+)`+/g, '$1')
  .replace(/(\*\*|__)(\S[\s\S]*?\S|\S)\1/g, '$2')
  .replace(/(^|\W)[*_](\S[^*_]*?\S|\S)[*_](?=\W|$)/g, '$1$2');

/** the anchor made of a heading's words: lower case, everything else turned to dashes */
export const headingAnchorOf = (text) => plainOf(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * The anchor of every heading a link can land on (levels 2 to 4) in a Markdown text: the one
 * written above the heading where there is one, else one made of the heading's words; a second
 * heading with the same words gets `-2`, the next `-3`. Throws when a written anchor is taken twice.
 * @param {string} markdown
 * @param {string} [where] names the text in an error
 * @returns {Map<number, string>} the anchor by the heading's index among `markdownBlocks(markdown)`
 */
export function headingAnchorsOf(markdown, where = '') {
  /** @type {Map<number, string>} */
  const anchors = new Map();
  const taken = new Set();
  markdownBlocks(markdown).forEach((block, index) => {
    if (block.type !== 'heading' || block.level < 2) return;
    if (block.anchor) {
      if (taken.has(block.anchor)) throw new Error(`${where ? `${where}: ` : ''}two headings land on #${block.anchor}`);
      taken.add(block.anchor);
      anchors.set(index, block.anchor);
      return;
    }
    const base = headingAnchorOf(block.text) || 'section';
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
    taken.add(id);
    anchors.set(index, id);
  });
  return anchors;
}

/** parse a JSON object string for preview props */
function parsePropsObject(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { props: {}, error: null };
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { props: {}, error: 'preview props must be a JSON object' };
    }
    return { props: parsed, error: null };
  } catch (err) {
    return { props: {}, error: `invalid preview props JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/** parse a fenced ```preview block body into a structured preview block */
function parsePreviewFence(lines) {
  let tile = '';
  let title = '';
  let caption = '';
  let propsRaw = '';
  let code = '';
  let error = null;
  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) { i += 1; continue; }
    if (trimmed === 'code: |' || trimmed === 'code:|') {
      i += 1;
      const codeLines = [];
      let indent = null;
      while (i < lines.length) {
        const current = lines[i];
        if (current.trim() && !/^\s+/.test(current)) break;
        if (indent === null && current.trim()) indent = current.match(/^(\s+)/)?.[1].length ?? 0;
        codeLines.push(indent ? current.slice(Math.min(indent, current.search(/\S|$/))) : current);
        i += 1;
      }
      code = codeLines.join('\n').trimEnd();
      continue;
    }
    const colon = trimmed.indexOf(':');
    if (colon <= 0) {
      error = error ?? `unexpected line in preview block: ${trimmed}`;
      i += 1;
      continue;
    }
    const key = trimmed.slice(0, colon).trim().toLowerCase();
    const value = trimmed.slice(colon + 1).trim();
    if (key === 'tile') tile = value.replace(/^['"]|['"]$/g, '');
    else if (key === 'title') title = value.replace(/^['"]|['"]$/g, '');
    else if (key === 'caption' || key === 'description') caption = value.replace(/^['"]|['"]$/g, '');
    else if (key === 'props') propsRaw = value;
    else error = error ?? `unknown preview field "${key}"`;
    i += 1;
  }
  if (!tile) error = error ?? 'preview block requires a "tile: <palette>/<name>" field';
  else if (!isValidTileAddress(tile)) error = error ?? `invalid preview tile address "${tile}" (expected <palette>/<tile>)`;
  const parsedProps = parsePropsObject(propsRaw);
  error = error ?? parsedProps.error;
  return {
    type: 'preview',
    tile,
    title,
    caption,
    props: parsedProps.props,
    propsRaw: propsRaw || '{}',
    code,
    error,
  };
}

function parsePreviewDirective(rest) {
  const trimmed = rest.trim();
  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map((p) => p.trim());
    const tile = parts[0] ?? '';
    const title = parts[1] ?? '';
    const propsRaw = parts.slice(2).join('|').trim();
    const parsed = parsePropsObject(propsRaw);
    const error = !isValidTileAddress(tile)
      ? `invalid @preview tile address "${tile}" (expected <palette>/<tile>)`
      : parsed.error;
    return { type: 'preview', tile, title, caption: '', props: parsed.props, propsRaw: propsRaw || '{}', code: '', error };
  }
  const space = trimmed.search(/\s+/);
  const tile = space < 0 ? trimmed : trimmed.slice(0, space);
  const propsRaw = space < 0 ? '' : trimmed.slice(space).trim();
  const parsed = parsePropsObject(propsRaw);
  const error = !isValidTileAddress(tile)
    ? `invalid @preview tile address "${tile}" (expected <palette>/<tile>)`
    : parsed.error;
  return { type: 'preview', tile, title: '', caption: '', props: parsed.props, propsRaw: propsRaw || '{}', code: '', error };
}

function parseCalloutDirective(rest) {
  const trimmed = rest.trim();
  if (trimmed.includes('|')) {
    const [head, title = '', ...bodyParts] = trimmed.split('|').map((p) => p.trim());
    const tone = head.toLowerCase();
    const text = bodyParts.join(' | ').trim();
    const error = !CALLOUT_TONE_SET.has(tone)
      ? `unknown @callout tone "${head}" (expected ${CALLOUT_TONES.join(', ')})`
      : (!text && !title ? '@callout requires text' : null);
    return { type: 'callout', tone: CALLOUT_TONE_SET.has(tone) ? tone : 'note', title, text, error };
  }
  const space = trimmed.search(/\s+/);
  const head = (space < 0 ? trimmed : trimmed.slice(0, space)).toLowerCase();
  const text = space < 0 ? '' : trimmed.slice(space).trim();
  const error = !CALLOUT_TONE_SET.has(head)
    ? `unknown @callout tone "${head}" (expected ${CALLOUT_TONES.join(', ')})`
    : (!text ? '@callout requires body text' : null);
  return { type: 'callout', tone: CALLOUT_TONE_SET.has(head) ? head : 'note', title: '', text, error };
}

function parseCalloutFence(meta, lines) {
  const trimmed = String(meta ?? '').trim();
  const space = trimmed.search(/\s+/);
  const head = (space < 0 ? trimmed : trimmed.slice(0, space)).toLowerCase();
  const title = space < 0 ? '' : trimmed.slice(space).trim();
  const text = lines.join('\n').trim();
  const tone = head || 'note';
  const error = !CALLOUT_TONE_SET.has(tone)
    ? `unknown callout tone "${tone}" (expected ${CALLOUT_TONES.join(', ')})`
    : (!text ? 'callout block requires body text' : null);
  return { type: 'callout', tone: CALLOUT_TONE_SET.has(tone) ? tone : 'note', title, text, error };
}

/**
 * Parse a one-line `@diagram` directive:
 *   `@diagram ./diagrams/arch.png | Architecture Overview | How palettes and blueprints meet.`
 */
function parseDiagramDirective(rest) {
  const parts = rest.split('|').map((p) => p.trim());
  const src = parts[0] ?? '';
  const title = parts[1] ?? '';
  const caption = parts.slice(2).join(' | ').trim();
  const error = !src ? '@diagram requires an image path or URL' : null;
  return { type: 'diagram', src, alt: title || caption || 'Architecture diagram', title, caption, error };
}

/**
 * Parse a fenced ```tabs block where tabs start with `=== <Label> [lang]`:
 *   === pnpm bash
 *   pnpm create mosetta@latest my-site
 *   === npm bash
 *   npm create mosetta@latest my-site
 */
function parseTabsFence(lines) {
  const items = [];
  let current = null;
  for (const line of lines) {
    const m = /^===\s+(.+)$/.exec(line.trim());
    if (m) {
      if (current) items.push({ ...current, code: current.lines.join('\n').trim() });
      const parts = m[1].trim().split(/\s+/);
      const maybeLang = parts.length > 1 && /^[a-z0-9+-]+$/i.test(parts[parts.length - 1]) ? parts.pop() : '';
      current = { label: parts.join(' '), language: maybeLang, lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) items.push({ ...current, code: current.lines.join('\n').trim() });
  const cleaned = items.map(({ label, language, code }) => ({ label, language, code }));
  return { type: 'tabs', items: cleaned, error: cleaned.length === 0 ? 'tabs block requires at least one "=== Label" section' : null };
}

/**
 * Parse a fenced ```steps block where steps start with `### <Step Title>`:
 */
function parseStepsFence(lines) {
  const items = [];
  let current = null;
  for (const line of lines) {
    const m = /^###\s+(.+)$/.exec(line.trim());
    if (m) {
      if (current) items.push({ title: current.title, body: current.lines.join('\n').trim() });
      current = { title: m[1].trim(), lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) items.push({ title: current.title, body: current.lines.join('\n').trim() });
  return { type: 'steps', items, error: items.length === 0 ? 'steps block requires at least one "### Title" step' : null };
}

/**
 * Parse a fenced ```cards block where each line is `- [Title](href) | icon | description`:
 */
function parseCardsFence(lines) {
  const items = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^-\s+\[([^\]]+)\]\(([^)\s]+)\)\s*(?:\|\s*([^|]*))?(?:\|\s*(.*))?$/.exec(line);
    if (!m) continue;
    const [, title, href, third = '', fourth = ''] = m;
    const hasIcon = fourth.trim().length > 0;
    items.push({
      title: title.trim(),
      href: href.trim(),
      icon: hasIcon ? third.trim() : 'arrow',
      description: (hasIcon ? fourth : third).trim(),
    });
  }
  return { type: 'cards', items, error: items.length === 0 ? 'cards block requires "- [Title](/href) | description" items' : null };
}

/** extract optional `title="file.ts"` from a fenced code info string */
function parseCodeTitle(meta) {
  const m = /title=(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(String(meta ?? ''));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
}

/**
 * @typedef {{ type: 'heading', level: number, text: string, anchor?: string }
 *   | { type: 'paragraph', text: string }
 *   | { type: 'code', language: string, title?: string, code: string }
 *   | { type: 'preview', tile: string, title: string, caption: string, props: Record<string, unknown>, propsRaw: string, code: string, error: string | null }
 *   | { type: 'callout', tone: string, title: string, text: string, error: string | null }
 *   | { type: 'diagram', src: string, alt: string, title: string, caption: string, error: string | null }
 *   | { type: 'tabs', items: { label: string, language: string, code: string }[], error: string | null }
 *   | { type: 'steps', items: { title: string, body: string }[], error: string | null }
 *   | { type: 'cards', items: { title: string, href: string, icon: string, description: string }[], error: string | null }
 *   | { type: 'anchor', id: string, error: string }
 *   | { type: 'rule' }
 *   | { type: 'quote', markdown: string }
 *   | { type: 'list', ordered: boolean, items: string[] }
 *   | { type: 'table', head: string[], rows: string[][] }} TMarkdownBlock
 */

export function markdownBlocks(markdown) {
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  /** @type {TMarkdownBlock[]} */
  const out = [];
  let i = 0;
  const paragraph = [];
  /** the anchor line last read, until the heading under it says which heading it names */
  let anchorWritten = null;
  const flush = () => {
    if (paragraph.length) out.push({ type: 'paragraph', text: paragraph.join(' ') });
    paragraph.length = 0;
  };
  const anchorError = (id, why) => {
    anchorWritten = null;
    out.push({ type: 'anchor', id, error: `the anchor "${id}" is not used: ${why}` });
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      flush();
      i += 1;
      continue;
    }
    if (anchorWritten !== null && !HEADING_RE.test(line)) {
      flush();
      anchorError(anchorWritten, 'write it right above the heading it names');
    }
    const trimmed = line.trim();
    const previewDirective = PREVIEW_LINE_RE.exec(trimmed);
    if (previewDirective) {
      flush();
      out.push(parsePreviewDirective(previewDirective[1]));
      i += 1;
      continue;
    }
    const calloutDirective = CALLOUT_LINE_RE.exec(trimmed);
    if (calloutDirective) {
      flush();
      out.push(parseCalloutDirective(calloutDirective[1]));
      i += 1;
      continue;
    }
    const diagramDirective = DIAGRAM_LINE_RE.exec(trimmed);
    if (diagramDirective) {
      flush();
      out.push(parseDiagramDirective(diagramDirective[1]));
      i += 1;
      continue;
    }
    const imageLine = IMAGE_LINE_RE.exec(trimmed);
    if (imageLine) {
      flush();
      const [, alt, src, titleAttr = ''] = imageLine;
      out.push({ type: 'diagram', src, alt, title: titleAttr || alt, caption: titleAttr ? alt : '', error: null });
      i += 1;
      continue;
    }
    const fence = FENCE_RE.exec(line);
    if (fence) {
      flush();
      const bodyLines = [];
      const indent = fence[1];
      i += 1;
      while (i < lines.length && !(lines[i].trim().startsWith(fence[2]) && lines[i].trim().length === fence[2].length)) {
        const codeLine = lines[i];
        bodyLines.push(codeLine.startsWith(indent) ? codeLine.slice(indent.length) : codeLine);
        i += 1;
      }
      i += 1;
      const lang = fence[3];
      const meta = fence[4] ?? '';
      if (lang === 'preview') out.push(parsePreviewFence(bodyLines));
      else if (lang === 'callout') out.push(parseCalloutFence(meta, bodyLines));
      else if (lang === 'tabs') out.push(parseTabsFence(bodyLines));
      else if (lang === 'steps') out.push(parseStepsFence(bodyLines));
      else if (lang === 'cards') out.push(parseCardsFence(bodyLines));
      else {
        const title = parseCodeTitle(meta);
        out.push({ type: 'code', language: lang, ...(title ? { title } : {}), code: bodyLines.join('\n') });
      }
      continue;
    }
    const heading = HEADING_RE.exec(line);
    if (heading) {
      flush();
      const level = heading[1].length;
      const anchor = anchorWritten;
      anchorWritten = null;
      if (anchor !== null && level === 1) anchorError(anchor, 'the title of a page takes none; name a heading of level 2, 3 or 4');
      else if (anchor !== null && !ANCHOR_ID_RE.test(anchor)) anchorError(anchor, 'use letters, digits, dashes, dots and underscores, starting with a letter or a digit');
      out.push({ type: 'heading', level, text: heading[2], ...(anchor !== null && out.at(-1)?.type !== 'anchor' ? { anchor } : {}) });
      i += 1;
      continue;
    }
    const anchor = ANCHOR_LINE_RE.exec(line);
    if (anchor) {
      flush();
      if (anchorWritten !== null) anchorError(anchorWritten, 'write it right above the heading it names');
      anchorWritten = anchor[1];
      i += 1;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flush();
      out.push({ type: 'rule' });
      i += 1;
      continue;
    }
    if (line.trimStart().startsWith('>')) {
      flush();
      const quoted = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoted.push(lines[i].trimStart().replace(/^>\s?/, ''));
        i += 1;
      }
      out.push({ type: 'quote', markdown: quoted.join('\n') });
      continue;
    }
    if (UL_RE.test(line) || OL_RE.test(line)) {
      flush();
      const ordered = OL_RE.test(line);
      const re = ordered ? OL_RE : UL_RE;
      const items = [];
      while (i < lines.length) {
        const m = re.exec(lines[i]);
        if (m) {
          items.push([m[2]]);
          i += 1;
          continue;
        }
        // The text list renderer has no block children. Emit a fenced example as its own block.
        if (FENCE_RE.test(lines[i])) break;
        if (items.length && lines[i].trim() && /^\s+/.test(lines[i]) && !UL_RE.test(lines[i]) && !OL_RE.test(lines[i])) {
          items[items.length - 1].push(lines[i].trim());
          i += 1;
          continue;
        }
        break;
      }
      out.push({ type: 'list', ordered, items: items.map((parts) => parts.join(' ')) });
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
      flush();
      const head = cellsOf(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(cellsOf(lines[i]));
        i += 1;
      }
      out.push({ type: 'table', head, rows });
      continue;
    }
    paragraph.push(trimmed);
    i += 1;
  }
  flush();
  if (anchorWritten !== null) anchorError(anchorWritten, 'write it right above the heading it names');
  return out;
}
