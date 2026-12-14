import { createHash } from 'node:crypto';
import { diffArrays } from 'diff';
import { checkBytes, parseClauses, parseJira, UnsupportedInput, type Line } from './documents';

export const coverage = {
  tracked: ['Summary', 'Description'],
  excluded: ['Comments', 'Attachments', 'Custom fields', 'Conversations', 'Status', 'Estimate'],
};

type Page = {
  id: string;
  status: string;
  version: { number: number };
  body: { storage: { representation: string; value: string } };
};
type Issue = { fields: { summary: string; description: unknown } };
type Selection = { id: string; digest: string };
export type Baseline = {
  schema: 1;
  lines: Line[];
  pageId: string;
  version: number;
  selected: Selection[];
};

// Keep the serialized field order independent of storage object key ordering.
function serialize(line: Line) {
  return JSON.stringify([line.field, line.path, line.continuation ?? false, line.text,
    line.links.map(link => [link.start, link.end, link.href])]);
}

function hash(kind: string, value: unknown) {
  return createHash('sha256').update(JSON.stringify(['SOWGuard', 1, kind, value])).digest('hex');
}

function source(page: Page, historical = false) {
  const published = page.status === 'current' || (historical && page.status === 'historical');
  if (!published ||
      !/^[1-9]\d*$/.test(page.id) || !Number.isSafeInteger(page.version.number) ||
      page.version.number < 1 || page.body.storage.representation !== 'storage')
    throw new UnsupportedInput('Unable to verify. Reload a complete published page.');
  return parseClauses(page.body.storage.value);
}

function validateIds(ids: string[]) {
  if (!ids.length || ids.length > 3 || new Set(ids).size !== ids.length)
    throw new UnsupportedInput('Select one to three distinct clauses.');
}

export function snapshot(issue: Issue, page: Page, ids: string[]): Baseline {
  validateIds(ids);
  const clauses = source(page);
  const selected = ids.map(id => {
    const text = clauses.get(id);
    if (!text) throw new UnsupportedInput('Select an explicit replacement for each missing clause.');
    return { id, digest: hash('clause', [id, text]) };
  });
  const result = { schema: 1 as const, lines: parseJira(issue.fields),
    pageId: page.id, version: page.version.number, selected };
  checkBytes(result);
  return result;
}

export function inputDigest(baseline: Baseline) {
  return hash('review', [baseline.schema, baseline.pageId, baseline.version,
    baseline.lines.map(serialize), baseline.selected.map(({ id, digest }) => [id, digest])]);
}

function previousQuotes(baseline: Baseline, page?: Page) {
  if (!page || page.id !== baseline.pageId || page.version.number !== baseline.version) return;
  try {
    const clauses = source(page, true);
    if (baseline.selected.every(({ id, digest }) => {
      const text = clauses.get(id);
      return text !== undefined && hash('clause', [id, text]) === digest;
    })) return clauses;
  } catch (error) {
    if (!(error instanceof UnsupportedInput)) throw error;
  }
}

function changes(before: Line[], after: Line[]) {
  const keyed = (lines: Line[]) => lines.map(line => ({ line, key: serialize(line) }));
  return diffArrays(keyed(before), keyed(after), { comparator: (a, b) => a.key === b.key })
    .map(part => ({
      kind: part.added ? 'added' as const : part.removed ? 'removed' as const : 'kept' as const,
      lines: part.value.map(entry => entry.line),
    }));
}

// Call only after authorizedInputs. An absent historical page is never a current read fallback.
export function compare(issue: Issue, page: Page, baseline?: Baseline, pending = false, history?: Page) {
  const lines = parseJira(issue.fields);
  const current = source(page);
  if (!baseline) return { status: 'Awaiting first review' as const, lines, coverage, clauses: [...current] };
  if (baseline.schema !== 1 || page.id !== baseline.pageId || page.version.number < baseline.version)
    throw new UnsupportedInput('Unable to verify. Reload the configured source and approval.');
  validateIds(baseline.selected.map(c => c.id));
  const sourceVersionChanged = baseline.version !== page.version.number;
  const prior = previousQuotes(baseline, sourceVersionChanged ? history : page);
  const clauses = baseline.selected.map(({ id, digest }) => {
    const text = current.get(id);
    return { id, text, previous: prior?.get(id), missing: text === undefined,
      changed: text !== undefined && hash('clause', [id, text]) !== digest };
  });
  const jiraChanged = hash('jira', lines.map(serialize)) !== hash('jira', baseline.lines.map(serialize));
  const clauseChanged = clauses.some(c => c.changed);
  const clauseMissing = clauses.some(c => c.missing);
  const flags = { jiraChanged, clauseChanged, clauseMissing, sourceVersionChanged,
    priorUnavailable: !prior, pending };
  const status = jiraChanged || clauseChanged || clauseMissing || pending || !prior
    ? 'Review required' : sourceVersionChanged ? 'Check source revision' : 'Reviewed inputs unchanged';
  return { status, flags, coverage, clauses, changes: changes(baseline.lines, lines) } as const;
}
