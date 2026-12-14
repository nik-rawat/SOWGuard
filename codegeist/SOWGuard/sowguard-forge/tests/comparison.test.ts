import { expect, it } from 'vitest';
import { compare, snapshot, inputDigest } from '../src/comparison';
import { parseJira, parseClauses, UnsupportedInput } from '../src/documents';
import { originalIssue as issue, revisedIssue, originalPage as page, revisedPage } from './fixtures/scope';

const ids = ['D-04', 'E-02'];
const baseline = snapshot(issue, page, ids);
const xml = page.body.storage.value;
const source = (value: string, version = 2) => ({ ...page, version: { number: version },
  body: { storage: { representation: 'storage', value } } });
const described = (description: unknown) => ({ fields: { ...issue.fields, description } });
const adf = (...content: unknown[]) => described({ type: 'doc', version: 1, content });
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const manual = 'Provide a manual CSV download.';
const hourly = 'Synchronize customer records to Salesforce every hour.';
function edits(current: ReturnType<typeof described>, accepted = baseline) {
  const result = compare(current, page, accepted);
  expect(result.status).toBe('Review required');
  expect(result.flags?.jiraChanged).toBe(true);
  return result.changes!.filter(c => c.kind !== 'kept').flatMap(c => c.lines.map(l => [c.kind, l.text]));
}

it('SG08 shows the exact addition with the same estimate', () => {
  expect(issue.fields.timetracking).toEqual(revisedIssue.fields.timetracking);
  expect(edits(revisedIssue)).toEqual([['added', hourly]]);
  expect(inputDigest(baseline)).toMatch(/^[a-f0-9]{64}$/);
  expect(inputDigest(snapshot(revisedIssue, page, ids))).not.toBe(inputDigest(baseline));
});
it('SG09 shows deletions, negation and explicit empty content', () => {
  for (const current of [described(null), adf(), adf({ type: 'paragraph', content: [] })])
    expect(edits(current)).toContainEqual(['removed', manual]);
  const negative = 'Do not provide a manual CSV download.';
  expect(edits(adf(paragraph(negative)))).toEqual([['removed', manual], ['added', negative]]);
});
it('SG10 retains frequency and numbers', () => {
  const frequent = hourly.replace('hour', '15 minutes');
  expect(edits(adf(paragraph(manual), paragraph(frequent)), snapshot(revisedIssue, page, ids)))
    .toEqual([['removed', hourly], ['added', frequent]]);
});
it('SG11 SG13 ignores status, comments and repeated spaces and identifies exclusions', () => {
  const current = adf(paragraph(manual.replace(' ', '   ')));
  Object.assign(current.fields, { status: 'Done', comment: { comments: [hourly] } });
  const result = compare(current, page, baseline);
  expect(result.status).toBe('Reviewed inputs unchanged');
  expect(result.coverage.excluded).toContain('Comments');
  expect(inputDigest(snapshot(current, page, ids))).toBe(inputDigest(baseline));
  expect(compare(current, page, baseline, true).status).toBe('Review required');
  expect(compare(current, page).status).toBe('Awaiting first review');
});
it('SG12 treats equivalent wording as a change', () => {
  const paraphrase = 'Allow manual downloading of a CSV file.';
  expect(edits(adf(paragraph(paraphrase)))).toEqual([['removed', manual], ['added', paraphrase]]);
});
it('SG14 preserves order, list kind, numbering, line breaks and destinations', () => {
  const list = (names: string[], type = 'orderedList', attrs = {}) => adf({ type, attrs,
    content: names.map(name => ({ type: 'listItem', content: [paragraph(name)] })) });
  const accepted = snapshot(list(['A', 'B']), page, ids);
  for (const current of [list(['B', 'A']), list(['A', 'B'], 'bulletList'), list(['A', 'B'], 'orderedList', { order: 3 })])
    expect(edits(current, accepted).length).toBeGreaterThan(0);
  const linked = (href: string) => adf({ type: 'paragraph', content: [
    { type: 'hardBreak' }, { type: 'text', text: 'A', marks: [{ type: 'link', attrs: { href } }] },
  ] });
  const old = snapshot(linked('https://example.org/A'), page, ids);
  const result = compare(linked('https://example.org/a'), page, old);
  expect(result.changes?.slice(1).map(c => c.lines[0]?.links[0]?.href))
    .toEqual(['https://example.org/A', 'https://example.org/a']);
  expect(parseJira(adf(paragraph('€5\r\nUSD')).fields)[1]?.text).toBe('€5\nUSD');
});
it('SG06 SG15 rejects ambiguous, incomplete, unsupported and oversized storage', () => {
  for (const value of ['', xml + '<p>E-02 | Other</p>', '<p>E-02 | </p>', '<p>E-02 missing pipe</p>',
    '<p>e-02 | Bad</p>', '<p>D-1 | a | E-02 | b</p>', xml + '<p>unfinished', xml + '<',
    xml + '<p><ac:macro/></p>', xml + '<p><a href="x">link</a></p>', xml + '<p>&unknown;</p>',
    '<!DOCTYPE x>' + xml, '<p>D-1 | ' + 'x'.repeat(1001) + '</p>',
    Array.from({ length: 31 }, (_, i) => '<p>D-' + i + ' | x</p>').join('')])
    expect(() => compare(issue, source(value, 1), baseline)).toThrow(UnsupportedInput);
  expect(parseClauses('<p><strong>A2-7</strong> | A &amp; B</p>').get('A2-7')).toBe('A & B');
  for (const invalid of [[], ['D-04', 'D-04'], [...ids, 'D-05', 'X-1']])
    expect(() => snapshot(issue, page, invalid)).toThrow();
});
it('SG15 rejects unsupported or partial ADF even after a matching prefix', () => {
  for (const invalid of [described(undefined), described({ type: 'doc', version: 1 }),
    described({ type: 'doc', content: [paragraph(manual)] }), adf(paragraph(manual), { type: 'mediaSingle' }),
    adf({ type: 'paragraph', content: [{ type: 'text' }] }), adf({ type: 'bulletList', content: [] }),
    adf({ type: 'paragraph', content: [{ type: 'text', text: manual, marks: [{ type: 'strike' }] }] }),
    adf(paragraph(' '.repeat(12000))), adf(...Array(2500).fill(paragraph('a')))])
    expect(() => compare(invalid, page, baseline)).toThrow(UnsupportedInput);
  expect(() => compare(issue, { ...page, status: 'historical' }, baseline)).toThrow();
});
it('SG16 shows both versions of the selected quote and concurrent Jira changes', () => {
  const result = compare(revisedIssue, revisedPage, baseline, false, page);
  expect(result.flags).toMatchObject({ sourceVersionChanged: true, clauseChanged: true, jiraChanged: true });
  expect(result.clauses[1]).toMatchObject({ previous: 'Automated synchronization with an external CRM is excluded.',
    text: 'Hourly outbound Salesforce synchronization is included. Bidirectional synchronization is excluded.' });
});
it('SG17 prompts for surrounding edits and moved clauses', () => {
  for (const value of [xml + '<p>Other terms</p>', xml.split(/(?=<p>)/).reverse().join('')]) {
    const result = compare(issue, source(value), baseline, false, page);
    expect(result.status).toBe('Check source revision');
    expect(result.flags).toMatchObject({ sourceVersionChanged: true, clauseChanged: false, clauseMissing: false });
  }
});
it('SG18 requires explicit replacement and retains the old selection', () => {
  const changed = source(xml.replace('E-02', 'E-03'));
  expect(compare(issue, changed, baseline, false, page).flags?.clauseMissing).toBe(true);
  expect(() => snapshot(issue, changed, ids)).toThrow(/replacement/);
  expect(baseline.selected[1]?.id).toBe('E-02');
});
it('SG19 suppresses unavailable or mismatched prior quotes and requires review', () => {
  for (const history of [undefined, revisedPage, source('<p>broken', 1), source(xml.replace('excluded', 'included'), 1)]) {
    const result = compare(issue, source(xml), baseline, false, history);
    expect(result.status).toBe('Review required');
    expect(result.flags?.priorUnavailable).toBe(true);
    expect(result.clauses).toMatchObject([{ previous: undefined }, { previous: undefined }]);
  }
});
it('SG36 compares a different page and reporting task', () => {
  const other = { ...source('<p>R-8 | Weekly report</p>'), id: '40002' };
  const task = (summary: string) => ({ fields: { summary, description: null } });
  const result = compare(task('Daily report'), other, snapshot(task('Weekly report'), other, ['R-8']));
  expect(result.changes?.map(c => [c.kind, c.lines[0]?.text])).toEqual([['removed', 'Weekly report'], ['added', 'Daily report']]);
  expect(result.clauses[0]).toMatchObject({ id: 'R-8', text: 'Weekly report', changed: false });
});

it('accepts exact pilot bounds and rejects a single excess character before normalization', () => {
  const room = 12000 - issue.fields.summary.length;
  const full = adf(paragraph('a'.repeat(room)));
  expect(snapshot(full, page, ids).lines[1]?.text).toHaveLength(room);
  expect(() => snapshot(adf(paragraph('a'.repeat(room + 1))), page, ids)).toThrow(/12,000/);
  const maximum = Array.from({ length: 30 }, (_, i) => '<p>A-' + i + ' | ' + 'x'.repeat(1000) + '</p>').join('');
  expect(parseClauses(maximum).size).toBe(30);
  expect(() => parseClauses(xml + '<p>&#0;</p>')).toThrow();
});
it('retains nested bullet items and distinguishes paragraph boundaries from breaks', () => {
  const nested = adf({ type: 'orderedList', content: [{ type: 'listItem', content: [
    paragraph('A'), { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('B')] }] },
  ] }] });
  expect(parseJira(nested.fields)[2]?.path).toEqual(['orderedList:1:1', 'bulletList:1:1']);
  const breaks = adf({ type: 'paragraph', content: [
    { type: 'text', text: 'A' }, { type: 'hardBreak' }, { type: 'text', text: 'B' },
  ] });
  expect(edits(breaks, snapshot(adf(paragraph('A'), paragraph('B')), page, ids)))
    .toEqual([['removed', 'B'], ['added', 'B']]);
});
