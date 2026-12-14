import { DOMParser, type Element } from '@xmldom/xmldom';
import { z } from 'zod';

export class UnsupportedInput extends Error {}
function reject(message: string): never {
  throw new UnsupportedInput('Unable to verify. ' + message);
}

export function checkBytes(value: unknown) {
  if (Buffer.byteLength(JSON.stringify(value)) > 128 * 1024)
    reject('Reduce the encoded review to 128 KiB or less.');
}

const normalize = (text: string) => text.replace(/\r\n?/g, '\n').replace(/ {2,}/g, ' ');
const attrs = z.strictObject({ localId: z.string().min(1).optional() });
const position = z.int().positive();
const link = z.strictObject({
  type: z.literal('link'),
  attrs: z.strictObject({ href: z.string().min(1).refine(s => !/\s/.test(s)) }),
});
const inline = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('hardBreak') }),
  z.strictObject({ type: z.literal('text'), text: z.string().min(1),
    marks: z.array(link).max(1).optional() }),
]);
const paragraph = z.strictObject({
  type: z.literal('paragraph'), attrs: attrs.optional(), content: z.array(inline).optional(),
});
const list = z.strictObject({
  type: z.enum(['bulletList', 'orderedList']),
  attrs: attrs.extend({ order: position.optional() }).optional(),
  content: z.array(z.strictObject({
    type: z.literal('listItem'), attrs: attrs.optional(), content: z.array(z.unknown()).min(1),
  })).min(1),
});
const doc = z.strictObject({ type: z.literal('doc'), version: z.literal(1), content: z.array(z.unknown()) });

export type Line = {
  field: 'summary' | 'description';
  path: string[];
  continuation?: true;
  text: string;
  links: { start: number; end: number; href: string }[];
};

export function parseJira(fields: { summary: string; description: unknown }) {
  const { summary, description } = fields;
  if (typeof summary !== 'string' || !summary.trim()) reject('Restore the Jira summary.');
  let length = summary.length;
  const lines: Line[] = [{ field: 'summary', path: [], text: normalize(summary), links: [] }];
  function unsupported(): never {
    reject('Use complete Jira paragraphs, simple links, line breaks and lists up to eight levels deep.');
  }
  function blocks(nodes: unknown[], path: string[]) {
    let group = 0;
    for (const node of nodes) {
      const p = paragraph.safeParse(node);
      if (!p.success) {
        const result = list.safeParse(node);
        if (!result.success || path.length >= 8) return unsupported();
        const { type, attrs, content } = result.data;
        if (type === 'bulletList' && attrs?.order !== undefined) unsupported();
        const start = attrs?.order ?? 1;
        if (!Number.isSafeInteger(start + content.length - 1)) unsupported();
        group++;
        content.forEach((item, i) => {
          if (!paragraph.safeParse(item.content[0]).success) unsupported();
          blocks(item.content, [...path, type + ':' + group + ':' + (start + i)]);
        });
        continue;
      }
      let line: Line = { field: 'description', path, text: '', links: [] };
      lines.push(line);
      for (const run of p.data.content ?? []) {
        if (run.type === 'hardBreak') {
          length++;
          line = { field: 'description', path, continuation: true, text: '', links: [] };
          lines.push(line);
          continue;
        }
        const start = line.text.length;
        line.text += normalize(run.text);
        const href = run.marks?.[0]?.attrs.href;
        length += run.text.length + (href?.length ?? 0);
        if (href) line.links.push({ start, end: line.text.length, href });
      }
    }
  }
  if (description !== null) {
    const result = doc.safeParse(description);
    if (!result.success) unsupported();
    blocks(result.data.content, []);
  }
  if (length > 12000) reject('Reduce Jira summary, description and links to 12,000 characters.');
  checkBytes(lines);
  return lines;
}

export function parseClauses(xml: string) {
  const invalid = 'Use complete Confluence paragraphs such as D-04 | Manual export. Remove embedded content.';
  if (typeof xml !== 'string' || !xml.trim() || /<!|<\?|[\u0000-\u0008\u000b\u000c\u000e-\u001f]|&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-fA-F]+;)/.test(xml))
    reject(invalid);
  for (const reference of xml.matchAll(/&#(x[\da-fA-F]+|\d+);/g)) {
    const value = reference[1]!;
    const code = Number(value.startsWith('x') ? '0' + value : value);
    if (!(code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 0xd7ff) ||
        (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff))) reject(invalid);
  }
  let root;
  try {
    root = new DOMParser({ onError() { throw new Error(); } })
      .parseFromString('<scope>' + xml + '</scope>', 'application/xml').documentElement;
  } catch { return reject(invalid); }
  if (!root) reject(invalid);
  const clauses = new Map<string, string>();
  function validate(element: Element, depth: number) {
    if (depth > 8 || Array.from(element.attributes).some(a => a.name !== 'local-id')) reject(invalid);
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType === 3) continue;
      if (child.nodeType !== 1 || !['strong', 'em', 'b', 'i'].includes(child.nodeName)) reject(invalid);
      validate(child as Element, depth + 1);
    }
  }
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === 3 && !node.textContent?.trim()) continue;
    if (node.nodeType !== 1 || node.nodeName !== 'p') reject(invalid);
    validate(node as Element, 0);
    const text = node.textContent ?? '';
    if (!text.includes('|') && !/^\s*[A-Za-z][A-Za-z0-9]*-\d+\b/.test(text)) continue;
    const match = /^ *([A-Z][A-Z0-9]*-\d+) *\| *([^|\r\n]+)$/.exec(text);
    if (!match || !match[2]!.trim() || /[\r\n]/.test(text)) reject(invalid);
    const id = match[1]!;
    if (clauses.has(id)) reject('Remove the duplicate Confluence clause ID ' + id + '.');
    if (match[2]!.length > 1000 || clauses.size >= 30)
      reject('Use at most 30 Confluence clauses of 1,000 characters each.');
    clauses.set(id, normalize(match[2]!));
  }
  return clauses;
}

export function setupIds(xml: string) {
  const ids = [...parseClauses(xml).keys()];
  if (!ids.length) reject('Add a Confluence paragraph such as D-04 | Manual export.');
  return ids;
}
