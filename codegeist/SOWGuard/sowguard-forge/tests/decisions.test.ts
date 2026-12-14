import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { kvs } from '@forge/kvs';
import { handler } from '../src/index';
import type { Confirmation, Intent } from '../src/decisions';
import type { Review } from '../src/adapters/review-store';
import { originalIssue, originalPage, revisedIssue, revisedPage } from './fixtures/scope';

const { jira, wiki } = vi.hoisted(() => ({ jira: vi.fn(), wiki: vi.fn() }));
vi.mock('@forge/api', async original => ({
  ...await original<typeof import('@forge/api')>(),
  default: { asUser: () => ({ requestJira: jira, requestConfluence: wiki }) },
}));

// Use the installed SDK's actual filter serialization, emulating only storage I/O.
type Key = { entityName: string; key: string };
type Operation = Key & { value?: object; conditions: {
  and: { property: string; condition: string; values: unknown[] }[];
} };
type Batch = { set?: Operation[]; delete?: Operation[]; check?: Operation[] };
const api = (kvs as unknown as { storageApi: {
  getEntity(key: Key): Promise<unknown>; transact(batch: Batch): Promise<void>;
} }).storageApi;
const rows = new Map<string, object>();
const address = (op: Key) => op.entityName + '/' + op.key;
const stored = () => rows.get('issue-review/10000:10001') as Review | undefined;
let afterWrite: (() => void) | undefined;
async function transact(batch: Batch) {
  const operations = [...batch.set ?? [], ...batch.check ?? [], ...batch.delete ?? []];
  if (new Set(operations.map(o => o.key)).size !== operations.length) throw Error('duplicate key');
  for (const op of operations) {
    const row = rows.get(address(op)) as Record<string, unknown> | undefined;
    for (const { property, condition, values } of op.conditions.and) {
      const actual = row?.[property];
      if (!(condition === 'NOT_EXISTS' ? actual === undefined :
        condition === 'EQUAL_TO' && actual === values[0])) throw Error('condition failed');
    }
  }
  for (const op of batch.set ?? []) rows.set(address(op), structuredClone(op.value!));
  for (const op of batch.delete ?? []) rows.delete(address(op));
  if (batch.set?.some(o => o.entityName === 'issue-review')) afterWrite?.();
}

const installContext = 'ari:cloud:jira::site/site';
const issue = { issueId: '10001' };
const initial: Intent = { ...issue, revision: 0, action: 'approve', ids: ['D-04', 'E-02'] };
const mapping = { page: '20001', makeMeReviewer: true, version: 1, revision: 0 };
function call(functionKey: string, payload: unknown, accountId = 'lead', connected = true, project = '10000') {
  const context = { cloudId: 'site', extension: { project: { id: project }, issue: { id: issue.issueId } } };
  return handler({ call: { functionKey, payload }, context }, {
    principal: { accountId }, installContext,
    installation: { contexts: connected ? [installContext, 'ari:cloud:confluence::site/site'] : [installContext] },
  });
}
const inspect = () => call('inspectIssue', issue);
async function preview(fields: Partial<Intent> = {}): Promise<Confirmation> {
  const input = { ...initial, ...fields };
  const result = await call('previewDecision', input);
  expect(result).toMatchObject({ status: 'ok' });
  const { requestId, expires, token } = result as Confirmation;
  return { ...input, requestId, expires, token, confirmed: true };
}
const commit = (input: Confirmation) => call('commitDecision', input);
async function approve() {
  const input = await preview();
  expect(await commit(input)).toMatchObject({ status: 'ok' });
  return input;
}
async function erasure(actor = 'lead') {
  const result = await call('previewPurge', issue, actor, false);
  expect(result).toMatchObject({ status: 'ok' });
  const { status, ...proof } = result as { status: string };
  return { ...issue, ...proof, confirmed: true };
}
let current = originalIssue;
let page = originalPage;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  rows.clear();
  afterWrite = undefined;
  vi.spyOn(api, 'getEntity').mockImplementation(async op => structuredClone(rows.get(address(op))));
  vi.spyOn(api, 'transact').mockImplementation(transact);
  current = originalIssue;
  page = originalPage;
  jira.mockReset().mockImplementation(({ value }) => Response.json(value.includes('/issue/') ? current :
    { permissions: { ADMINISTER_PROJECTS: { havePermission: true }, EDIT_ISSUES: { havePermission: true } } }));
  wiki.mockReset().mockImplementation(() => Response.json(page));
  expect(await call('saveConfig', mapping)).toMatchObject({ status: 'ok' });
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

it('SG07 SG20–22 keeps pending through reversion and supersedes only on acceptance', async () => {
  await approve();
  const baseline = stored()!.data.baseline;
  expect(await inspect()).toMatchObject({ approvedRevision: 1, reviewer: 'lead', acceptedAt: expect.any(String),
    version: 1, ids: initial.ids, comparison: { status: 'Reviewed inputs unchanged' } });
  current = revisedIssue;
  await commit(await preview({ action: 'change-request', revision: 1 }));
  expect(await inspect()).toMatchObject({ revision: 2, approvedRevision: 1, pendingOutdated: false,
    comparison: { flags: { pending: true } } });
  expect(JSON.stringify(stored())).not.toContain('Salesforce');
  await commit(await preview({ action: 'clarify', reason: 'unclear', revision: 2 }));
  current = originalIssue;
  expect(await inspect()).toMatchObject({ pendingOutdated: true,
    comparison: { status: 'Review required', flags: { pending: true, jiraChanged: false } } });
  expect(stored()!.data.baseline).toEqual(baseline);
  current = revisedIssue;
  await commit(await preview({ action: 'accept', revision: 3 }));
  expect(await inspect()).toMatchObject({ approvedRevision: 2, comparison: { status: 'Reviewed inputs unchanged' } });
  expect(stored()!.data.recent.map(d => d.action)).toEqual(['accept', 'clarify', 'change-request', 'approve']);
});
it('SG23 requires reason and confirmation', async () => {
  await approve();
  const input = { ...initial, action: 'exception' as const, revision: 1 };
  expect(await call('previewDecision', input)).toMatchObject({ status: 'invalid-input' });
  const proof = await preview({ ...input, reason: 'internal-exception' });
  expect(await call('commitDecision', { ...proof, confirmed: false })).toMatchObject({ status: 'invalid-input' });
  expect(await commit(proof)).toMatchObject({ decision: { reason: 'internal-exception', approvedRevision: 2 } });
});
it('SG24 serializes simultaneous first approvals and competing revisions', async () => {
  for (const revision of [0, 1]) {
    const make = () => preview({ revision, action: revision ? 'accept' : 'approve' });
    const proofs = await Promise.all([make(), make()]);
    const results = await Promise.all(proofs.map(commit));
    expect(results).toEqual(expect.arrayContaining([
      expect.objectContaining({ status: 'ok' }), expect.objectContaining({ status: 'conflict' }),
    ]));
    expect(stored()?.revision).toBe(revision + 1);
    expect(rows.get('project-config/10000')).toMatchObject({ activeReviews: 1 });
  }
});
it.each(['jira', 'source', 'expired', 'intent'])('SG25 rejects stale or modified %s', async kind => {
  const proof = await preview();
  if (kind === 'jira') current = revisedIssue;
  if (kind === 'source') page = revisedPage;
  if (kind === 'expired') vi.setSystemTime(Date.now() + 300_000);
  if (kind === 'intent') proof.ids = ['D-05'];
  expect(await commit(proof)).toMatchObject({ status: 'conflict' });
  expect(stored()).toBeUndefined();
});
it('SG26 SG27 replays after lost write response, rejecting changed payload', async () => {
  const proof = await preview();
  afterWrite = () => { throw Error('timeout'); };
  expect(await commit(proof)).toMatchObject({ status: 'unavailable' });
  const decision = stored()?.data.recent[0];
  vi.setSystemTime(Date.now() + 600_000);
  current = revisedIssue;
  expect(await commit(proof)).toMatchObject({ status: 'ok', decision });
  expect(await commit({ ...proof, action: 'accept' })).toMatchObject({ status: 'conflict' });
  expect(stored()?.data.recent).toHaveLength(1);
});
it('rechecks after writes and bounds replay history', async () => {
  afterWrite = () => { current = revisedIssue; };
  const first = await preview();
  expect(await commit(first)).toMatchObject({ inspection: { comparison: { flags: { jiraChanged: true } } } });
  for (let revision = 1; revision <= 10; revision++)
    expect(await commit(await preview({ revision, action: 'accept' }))).toMatchObject({ status: 'ok' });
  expect(stored()?.data.recent).toHaveLength(10);
  expect(await commit(first)).toMatchObject({ status: 'conflict' });
});
it('SG28–30 returns only failure after denial, cross-project access or throttling', async () => {
  const first = await approve();
  const next = await preview({ revision: 1, action: 'accept' });
  for (const [actor, project] of [['other', '10000'], ['lead', '999']]) {
    expect(await call('commitDecision', next, actor, true, project)).toEqual({ status: 'denied', message: expect.any(String) });
  }
  wiki.mockImplementation(() => new Response('', { status: 403 }));
  for (const result of [await inspect(), await commit(first), await commit(next)])
    expect(result).toEqual({ status: 'denied', message: expect.any(String) });
  wiki.mockReturnValueOnce(new Response('', { status: 429 }));
  expect(await inspect()).toEqual({ status: 'throttled', retryAfterSeconds: 60, message: expect.any(String) });
  expect(stored()?.revision).toBe(1);
});
it('SG31 purges offline as admin, rotating even against unused first previews', async () => {
  const unused = await preview();
  const original = await approve();
  const next = await preview({ action: 'accept', revision: 1 });
  const proof = await erasure('admin');
  expect(await call('purgeReview', proof, 'lead', false)).toMatchObject({ status: 'conflict' });
  expect(await call('purgeReview', proof, 'admin', false)).toEqual({ status: 'ok', purged: true });
  expect(stored()).toBeUndefined();
  for (const old of [unused, original, next]) expect(await commit(old)).toMatchObject({ status: 'conflict' });
  await approve();
  expect(await call('purgeReview', proof, 'admin', false)).toMatchObject({ status: 'conflict' });
});
it('SG32 expires 30 days after latest decision with physical cleanup on read', async () => {
  const day = 86400_000;
  await approve();
  vi.setSystemTime(Date.now() + day);
  const second = await preview({ action: 'accept', revision: 1 });
  await commit(second);
  vi.setSystemTime(Date.now() + 29 * day);
  expect(await inspect()).toMatchObject({ revision: 2 });
  vi.setSystemTime(Date.now() + day);
  expect(await inspect()).toMatchObject({ revision: 0, recent: [], comparison: { status: 'Awaiting first review' } });
  expect(stored()).toBeUndefined();
  expect(rows.get('project-config/10000')).toMatchObject({ activeReviews: 0 });
  expect(await commit(second)).toMatchObject({ status: 'conflict' });
});
it('SG33 blocks active remap and invalidates old mapping previews', async () => {
  await approve();
  const remap = () => call('saveConfig', { ...mapping, revision: 1 }, 'new-lead');
  expect(await remap()).toMatchObject({ status: 'purge-required' });
  await call('purgeReview', await erasure());
  const old = await preview();
  expect(await remap()).toMatchObject({ status: 'ok' });
  expect(await call('commitDecision', old, 'new-lead')).toMatchObject({ status: 'conflict' });
  expect(await inspect()).toMatchObject({ status: 'denied' });
});

// Pause after all reads, immediately before the SDK's conditional request is applied.
async function interleave(proof: Confirmation, interveningWrite: () => Promise<unknown>) {
  let started!: () => void;
  let resume!: () => void;
  const pending = new Promise<void>(resolve => { started = resolve; });
  const release = new Promise<void>(resolve => { resume = resolve; });
  vi.mocked(api.transact).mockImplementationOnce(async batch => {
    started();
    await release;
    return transact(batch);
  });
  const delayed = commit(proof);
  await pending;
  try {
    expect(await interveningWrite()).toMatchObject({ status: 'ok' });
  } finally {
    resume();
  }
  expect(await delayed).toMatchObject({ status: 'conflict' });
  expect(stored()).toBeUndefined();
  expect(rows.get('project-config/10000')).toMatchObject({ activeReviews: 0 });
}

it('SG31 purge wins against an in-flight update and a delayed first write', async () => {
  const unused = await preview();
  await interleave(unused, async () => {
    await approve();
    return call('purgeReview', await erasure());
  });
  await approve();
  const next = await preview({ action: 'accept', revision: 1 });
  await interleave(next, async () => call('purgeReview', await erasure()));
});
it('SG33 remap wins against an in-flight first write', async () => {
  await interleave(await preview(), () => call('saveConfig', { ...mapping, revision: 1 }, 'new-lead'));
});

it('rejects a forged purge, expired confirmation and non-admin, with no Confluence dependency', async () => {
  await approve();
  wiki.mockClear();
  const proof = await erasure();
  expect(await call('purgeReview', { ...proof, confirmed: false })).toMatchObject({ status: 'invalid-input' });
  jira.mockImplementation(({ value }) => Response.json(value.includes('/issue/') ? current :
    { permissions: { ADMINISTER_PROJECTS: { havePermission: false }, EDIT_ISSUES: { havePermission: true } } }));
  expect(await call('previewPurge', issue, 'other', false)).toMatchObject({ status: 'denied' });
  vi.setSystemTime(Date.now() + 300_000);
  expect(await call('purgeReview', proof)).toMatchObject({ status: 'conflict' });
  expect(stored()?.revision).toBe(1);
  expect(wiki).not.toHaveBeenCalled();
});
it('hides the post-write inspection when permission disappears during commit', async () => {
  const proof = await preview();
  afterWrite = () => wiki.mockImplementation(() => new Response('', { status: 403 }));
  expect(await commit(proof)).toEqual({ status: 'denied', message: expect.any(String) });
  expect(stored()?.revision).toBe(1);
  expect(await commit(proof)).toEqual({ status: 'denied', message: expect.any(String) });
  expect(stored()?.revision).toBe(1);
});
it('allows explicit replacement of a missing selection only through acceptance', async () => {
  await approve();
  page = structuredClone(revisedPage);
  page.body.storage.value = page.body.storage.value.replace('E-02', 'E-03');
  expect(await inspect()).toMatchObject({ comparison: { flags: { clauseMissing: true, priorUnavailable: true } } });
  const replacement = { ...initial, revision: 1, ids: ['D-04', 'E-03'] };
  expect(await call('previewDecision', { ...replacement, action: 'change-request' })).toMatchObject({ status: 'invalid-input' });
  expect(await commit(await preview({ ...replacement, action: 'accept' }))).toMatchObject({
    inspection: { ids: replacement.ids, approvedRevision: 2, comparison: { status: 'Reviewed inputs unchanged' } },
  });
});
