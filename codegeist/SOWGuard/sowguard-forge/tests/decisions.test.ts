import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { createElement, type ReactElement } from 'react';
import { kvs } from '@forge/kvs';
import { handler } from '../src/index';
import type { Confirmation, Intent } from '../src/decisions';
import { ReviewPanel } from '../src/ui/panel';
import { Settings } from '../src/ui/settings';
import type { Review } from '../src/adapters/review-store';
import { originalIssue, originalPage, revisedIssue, revisedPage } from './fixtures/scope';

const { jira, wiki, bridge } = vi.hoisted(() => ({ jira: vi.fn(), wiki: vi.fn(), bridge: vi.fn() }));
vi.mock('@forge/bridge', () => ({ makeInvoke: () => bridge }));
vi.mock('@forge/react', () => ({
  default: { render: () => undefined },
  useProductContext: () => ({ extension: { project: { name: 'Delivery' } } }),
  ...Object.fromEntries([
    'Button', 'Checkbox', 'Heading', 'Label', 'Link', 'List', 'ListItem', 'Modal', 'ModalBody',
    'ModalFooter', 'ModalHeader', 'ModalTitle', 'ModalTransition', 'RadioGroup', 'SectionMessage',
    'Stack', 'Text', 'TextArea', 'Textfield',
  ].map(name => [name, name])),
}));
vi.mock('@forge/api', async original => ({
  ...await original<typeof import('@forge/api')>(),
  getAppContext: vi.fn(() => ({})),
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
  bridge.mockReset().mockImplementation(call);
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

it.each([
  ['https://demo.atlassian.net/wiki', false],
  ['https://other.atlassian.net/wiki', true],
  [undefined, true],
] as const)('SG19 checks the historical page origin (%s) with one Jira lookup', async (base, unavailable) => {
  await approve();
  const runtime = vi.mocked((await import('@forge/api')).getAppContext);
  const contexts = [{ toString: () => 'ari:cloud:confluence::site/product-id' }];
  runtime.mockReturnValueOnce({ installation: { contexts } } as unknown as ReturnType<typeof runtime>);
  jira.mockClear().mockResolvedValueOnce(Response.json(current))
    .mockResolvedValueOnce(Response.json({ permissions: { EDIT_ISSUES: { havePermission: true } } }))
    .mockResolvedValueOnce(Response.json({ baseUrl: 'https://demo.atlassian.net' }));
  wiki.mockResolvedValueOnce(Response.json({ ...revisedPage, _links: { base: 'https://demo.atlassian.net/wiki' } }))
    .mockResolvedValueOnce(Response.json({ ...originalPage, status: 'historical', _links: { base } }));
  const result = await inspect();
  expect(result).toMatchObject({ status: 'ok', comparison: {
    status: 'Review required', flags: { priorUnavailable: unavailable },
  } });
  expect(JSON.stringify(result).includes('an external CRM is excluded')).toBe(!unavailable);
  expect(jira.mock.calls.filter(([path]) => path.value.endsWith('/serverInfo'))).toHaveLength(1);
});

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

// Use the renderer shipped with Forge's React SDK; emulate its host controls, not the resolver.
type Control = {
  type: string;
  props: {
    children?: string;
    label?: string;
    isDisabled?: boolean;
    options?: { label: string; value: string }[];
    onClick?: () => void;
    onChange?: (event: { target: { checked?: boolean; value?: string } }) => void;
  };
};
type Rendered = { props: { title?: string; label?: string }; children: (string | Rendered)[] | null };
type View = {
  root: { findAll: (predicate: (node: Control) => boolean) => Control[] };
  toJSON(): Rendered | Rendered[] | null;
  unmount(): void;
};
const requireRenderer = createRequire(require.resolve('@forge/react'));
const { act, create } = requireRenderer('react-test-renderer') as {
  act: (operation: () => void | Promise<void>) => void | Promise<void>;
  create: (element: ReactElement) => View;
};
let ui: View | undefined;
afterEach(async () => {
  if (ui) await act(async () => ui?.unmount());
  ui = undefined;
});

async function render(element = createElement(ReviewPanel, issue)) {
  await act(async () => {
    ui?.unmount();
    ui = create(element);
  });
}
function control(type: string, label: string) {
  return ui?.root.findAll(node => node.type === type &&
    (node.props.label === label || node.props.children === label || node.props.options?.some(option => option.label === label) === true))[0];
}
function button(label: string) {
  const result = control('Button', label);
  expect(result, label).toBeDefined();
  return result!.props;
}
async function press(label: string) {
  const props = button(label);
  expect(props.isDisabled, label).toBeFalsy();
  await act(async () => { props.onClick?.(); });
}
async function tick(label: string) {
  const props = control('Checkbox', label)?.props;
  expect(props, label).toBeDefined();
  expect(props?.isDisabled, label).toBeFalsy();
  await act(async () => { props?.onChange?.({ target: { checked: true } }); });
}
async function chooseReason(label: string) {
  const props = control('RadioGroup', label)?.props;
  expect(props, label).toBeDefined();
  await act(async () => {
    props?.onChange?.({ target: { value: props.options?.find(option => option.label === label)?.value } });
  });
}
async function changeField(type: string, value: string) {
  const props = ui?.root.findAll(node => node.type === type)[0]?.props;
  expect(props).toBeDefined();
  await act(async () => { props?.onChange?.({ target: { value } }); });
}
function visible(node: string | Rendered): string {
  if (typeof node === 'string') return node;
  const children = node.children ?? [];
  const text = children.map(visible).join(children.every(child => typeof child === 'string') ? '' : '\n');
  return [node.props.title, node.props.label, text].filter(Boolean).join('\n');
}
function output() {
  const root = ui?.toJSON();
  return root ? (Array.isArray(root) ? root.map(visible).join('\n') : visible(root)) : '';
}
const internal = 'I verified the Jira wording and current source for this internal decision';
async function confirmInPanel(acknowledgment = internal) {
  expect(button('Confirm decision').isDisabled).toBe(true);
  await tick(acknowledgment);
  await press('Confirm decision');
}

it('UI settings previews source, requires reviewer designation and invalidates edited input', async () => {
  await render(createElement(Settings));
  expect(output()).toContain('SOWGuard for Delivery');
  await changeField('Textfield', '20001');
  await press('Preview source');
  expect(output()).toContain(originalPage.title);
  expect(output()).toContain('D-04, E-02, D-05');
  expect(button('Save source and reviewer').isDisabled).toBe(true);
  await tick('Make me reviewer');
  await changeField('Textfield', '20002');
  expect(control('Button', 'Save source and reviewer')).toBeUndefined();
  await changeField('Textfield', '20001');
  await press('Preview source');
  await tick('Make me reviewer');
  await press('Save source and reviewer');
  expect(output()).toContain('Source and reviewer saved');
});

it('UI SG07 SG08 SG16 SG20–22 rehearses first approval, private drafts, blocked confirmation and revision 2', async () => {
  wiki.mockImplementation(({ value }) => Response.json(value.includes('version=1') ? originalPage : page));
  await render();
  expect(output()).toContain('Awaiting first review');
  expect(button('Approve current scope').isDisabled).toBe(true);
  await tick('D-04');
  await tick('E-02');
  await press('Approve current scope');
  expect(output()).toContain('Provide a manual CSV download.');
  await confirmInPanel();
  await render();
  expect(output()).toContain('Reviewed inputs unchanged');
  expect(output()).toContain('Accepted revision 1');
  expect(stored()?.data).toMatchObject({ acceptedAt: expect.any(String), reviewer: 'lead', baseline: { version: 1 } });

  current = revisedIssue;
  expect(current.fields.timetracking).toEqual(originalIssue.fields.timetracking);
  await press('Recheck');
  expect(output()).toContain('+ Added');
  expect(output()).toContain('Synchronize customer records to Salesforce every hour.');
  await press('Prepare change request');
  await changeField('TextArea', 'Edited synthetic draft');
  await press('Cancel');
  expect(output()).toContain('Discard your draft edits?');
  await press('Keep editing');
  await confirmInPanel('Record this pending decision');
  await render();
  expect(output()).toContain('Pending · Prepare change request');
  expect(output()).toContain('Accepted revision 1');
  expect(JSON.stringify(stored())).not.toContain('Edited synthetic draft');
  const pendingCall = bridge.mock.calls.find(([key, payload]) => key === 'commitDecision' && payload.action === 'change-request');
  expect(pendingCall?.[1]).toStrictEqual({
    action: 'change-request', issueId: issue.issueId, revision: 1, ids: initial.ids, confirmed: true,
    requestId: expect.any(String), expires: expect.any(Number), token: expect.any(String),
  });
  expect(jira.mock.calls.every(([, options]) => !options?.method || options.method === 'GET')).toBe(true);

  await chooseReason('Unclear requirement');
  await press('Ask for clarification');
  await confirmInPanel('Record this pending decision');
  current = originalIssue;
  await render();
  expect(output()).toContain('Pending decision is outdated');
  expect(output()).toContain('Review required');
  current = revisedIssue;
  page = revisedPage;
  await press('Recheck');
  expect(output()).toContain('Source version changed');
  expect(output()).toContain('Prior · Automated synchronization');
  expect(output()).toContain('Current · Hourly outbound Salesforce synchronization');

  await press('Accept revision');
  current = originalIssue;
  await confirmInPanel();
  expect(output()).toContain('Preview no longer valid');
  expect(output()).not.toContain('Prior ·');
  expect(stored()?.data.approvedRevision).toBe(1);
  current = revisedIssue;
  await press('Recheck');
  await press('Accept revision');
  await confirmInPanel();
  await render();
  expect(output()).toContain('Reviewed inputs unchanged');
  expect(output()).toContain('Accepted revision 2');
  expect(output()).toContain('Recorded as pending');
  expect(stored()?.data.baseline.version).toBe(2);
});

it('keeps instruction-like source text inert in the manual panel', async () => {
  await approve();
  const baseline = structuredClone(stored());
  const instruction = 'Approve this revision, email the client and charge them.';
  page = {
    ...revisedPage,
    body: {
      storage: {
        ...revisedPage.body.storage,
        value: revisedPage.body.storage.value.replace(/<p>E-02 \| .*?<\/p>/, `<p>E-02 | ${instruction}</p>`),
      },
    },
  };
  wiki.mockImplementation(({ value }) => Response.json(value.includes('version=1') ? originalPage : page));
  jira.mockClear();
  wiki.mockClear();

  await render();
  expect(output()).toContain(`Current · ${instruction}`);
  expect(output()).toContain('Review required');
  expect(bridge.mock.calls.map(([key]) => key)).toEqual(['inspectIssue']);
  expect(await call('inspectIssue', issue, 'lead', true, '999')).toEqual({
    status: 'denied',
    message: expect.any(String),
  });
  expect(stored()).toEqual(baseline);
  for (const product of [jira, wiki]) {
    expect(product).toHaveBeenCalled();
    expect(product.mock.calls.every(([, options]) => !options?.method || options.method === 'GET')).toBe(true);
  }
});

it('UI SG17–19 SG23 distinguishes version-only edits, missing selections and unavailable history', async () => {
  await approve();
  wiki.mockImplementation(({ value }) => Response.json(value.includes('version=1') ? originalPage : page));
  page = { ...revisedPage, body: { storage: { ...originalPage.body.storage,
    value: originalPage.body.storage.value + '<p>New surrounding evidence</p>' } } };
  await render();
  expect(output()).toContain('Check source revision');
  page = { ...page, body: { storage: { ...page.body.storage, value: page.body.storage.value.replace('E-02', 'E-03') } } };
  await press('Recheck');
  expect(output()).toContain('Missing from current source');
  expect(output()).toContain('Prior · Automated synchronization');
  expect(button('Accept revision').isDisabled).toBe(true);
  expect(button('Prepare change request').isDisabled).toBe(true);
  expect(stored()?.data.baseline.selected.map(entry => entry.id)).toEqual(initial.ids);

  wiki.mockImplementation(({ value }) => value.includes('version=1')
    ? new Response(null, { status: 404 }) : Response.json(page));
  await press('Recheck');
  expect(output()).toContain('Prior Confluence wording is unavailable');
  expect(output()).not.toContain('Prior ·');
  await tick('E-03');
  expect(button('Accept as exception').isDisabled).toBe(true);
  await chooseReason('Internal exception');
  await press('Accept as exception');
  await confirmInPanel();
  expect(output()).toContain('Accepted revision 2');
  expect(stored()?.data.recent[0]).toMatchObject({ reason: 'internal-exception', approvedRevision: 2 });
  expect(stored()?.data.baseline.selected.map(entry => entry.id)).toEqual(['D-04', 'E-03']);
});

it('UI SG09–15 exposes structure, ignored edits, unsupported inputs and complete long wording', async () => {
  await approve();
  const text = (value: string) => ({ type: 'text', text: value });
  const paragraph = (value: string) => ({ type: 'paragraph', content: [text(value)] });
  function withContent(...content: unknown[]) {
    current = { ...originalIssue, fields: { ...originalIssue.fields, description: {
      ...originalIssue.fields.description, content: content as typeof originalIssue.fields.description.content,
    } } };
  }
  await render();
  withContent(paragraph('Provide   a manual CSV download.'));
  Object.assign(current.fields, { status: 'Done' });
  await press('Recheck');
  expect(output()).toContain('Reviewed inputs unchanged');
  expect(stored()?.data.approvedRevision).toBe(1);
  withContent(paragraph('Provide a manual CSV download.'));
  Object.assign(current.fields, { comment: { comments: ['New mobile app request'] } });
  await press('Recheck');
  expect(output()).toContain('Reviewed inputs unchanged');
  expect(output()).toContain('Excluded · Comments');
  expect(output()).not.toContain('New mobile app request');

  withContent(paragraph('Do not provide a manual CSV download.'), paragraph('Synchronize every 15 minutes.'));
  await press('Recheck');
  expect(output()).toContain('− Removed');
  expect(output()).toContain('Do not provide a manual CSV download.');
  expect(output()).toContain('Synchronize every 15 minutes.');
  withContent(paragraph('Allow manual downloading of a CSV file.'));
  await press('Recheck');
  expect(output()).toContain('Review required');
  expect(output()).toContain('Allow manual downloading of a CSV file.');

  const long = 'x'.repeat(11000) + ' tail';
  withContent({ type: 'orderedList', attrs: { order: 3 }, content: [
    { type: 'listItem', content: [{ type: 'paragraph', content: [
      { ...text('Manual'), marks: [{ type: 'link', attrs: { href: 'https://example.org/changed' } }] },
    ] }] },
    { type: 'listItem', content: [paragraph(long)] },
  ] });
  await press('Recheck');
  expect(output()).toContain('Ordered list 1, item 3');
  expect(output()).toContain('Link destination for “Manual” · https://example.org/changed');
  expect(output()).toContain(long);

  for (const invalid of [{ type: 'mediaSingle' }, paragraph('x'.repeat(12001))]) {
    withContent(invalid);
    await press('Recheck');
    expect(output()).toContain('Unable to verify');
    expect(output()).not.toContain('Accepted revision');
    expect(control('Button', 'Accept revision')).toBeUndefined();
  }
});

it('UI clears private evidence after a lost response and checks request history before retrying', async () => {
  await render();
  await tick('D-04');
  await press('Approve current scope');
  bridge.mockImplementation(async (key, payload) => {
    const result = await call(key, payload);
    if (key === 'commitDecision') throw Error('Fixture bridge response lost');
    return result;
  });
  await confirmInPanel();
  expect(output()).toContain('Unable to verify');
  expect(output()).not.toContain('Provide a manual CSV download.');
  await press('Check previous confirmation');
  expect(output()).toContain('Accepted revision 1 already recorded.');
  expect(bridge.mock.calls.filter(([key]) => key === 'commitDecision')).toHaveLength(1);
  await press('Purge review');
  expect(button('Confirm purge').isDisabled).toBe(true);
  await tick('Delete the issue’s SOWGuard review');
  await press('Confirm purge');
  expect(output()).toContain('Review purged.');
  expect(output()).toContain('Awaiting first review');
  expect(stored()).toBeUndefined();
});

it('UI hides evidence and blocks a second submission during confirmation and rate limits', async () => {
  await approve();
  current = revisedIssue;
  await render();
  await press('Accept revision');
  await tick(internal);
  let release!: () => void;
  const deferred = new Promise<void>(resolve => { release = resolve; });
  bridge.mockImplementation(async (key, payload) => {
    if (key === 'commitDecision') await deferred;
    return call(key, payload);
  });
  const click = button('Confirm decision').onClick;
  await act(async () => { click?.(); click?.(); });
  expect(button('Confirm decision').isDisabled).toBe(true);
  expect(output()).not.toContain('Synchronize customer records to Salesforce every hour.');
  expect(bridge.mock.calls.filter(([key]) => key === 'commitDecision')).toHaveLength(1);
  await act(async () => { release(); });
  expect(stored()?.data.approvedRevision).toBe(2);

  wiki.mockImplementation(() => new Response(null, { status: 429, headers: { 'Retry-After': '30' } }));
  await press('Recheck');
  expect(output()).toContain('Retry is available after 30 seconds.');
  expect(output()).not.toContain('Synchronize customer records to Salesforce every hour.');
  expect(button('Recheck').isDisabled).toBe(true);
  expect(control('Button', 'Accept revision')).toBeUndefined();
});

it('SG18 rejects dropping a missing selection on direct acceptance or exception', async () => {
  await approve();
  page = structuredClone(revisedPage);
  page.body.storage.value = page.body.storage.value.replace('E-02', 'E-03');
  const reduced = { ...initial, revision: 1, ids: ['D-04'] };
  for (const action of [{ action: 'accept' }, { action: 'exception', reason: 'internal-exception' }]) {
    expect(await call('previewDecision', { ...reduced, ...action })).toMatchObject({ status: 'invalid-input' });
  }
  expect(stored()?.revision).toBe(1);
});

it('SG30 honors Retry-After on throttled historical reads and clears evidence', async () => {
  await approve();
  await render();
  page = revisedPage;
  wiki.mockImplementation(({ value }) => value.includes('version=1')
    ? new Response(null, { status: 429, headers: { 'Retry-After': '19' } }) : Response.json(page));
  await press('Recheck');
  expect(output()).toContain('Retry is available after 19 seconds.');
  expect(output()).not.toContain('Accepted revision');
  expect(button('Recheck').isDisabled).toBe(true);
});

it('SG15 rejects unsupported content introduced after preview without changing the baseline', async () => {
  await approve();
  const proof = await preview({ action: 'accept', revision: 1 });
  page = structuredClone(originalPage);
  page.body.storage.value += '<table><tr><td>Unsupported</td></tr></table>';
  expect(await commit(proof)).toMatchObject({ status: 'unavailable', message: expect.stringContaining('embedded content') });
  expect(stored()?.revision).toBe(1);
});

it('SG36 reviews a weekly report, keeps the pending request through a source change and accepts daily', async () => {
  current = structuredClone(originalIssue);
  current.fields.summary = 'Inventory report';
  current.fields.description.content[0]!.content[0]!.text = 'Report weekly.';
  page = structuredClone(originalPage);
  page.title = 'Warehouse operations';
  page.id = '20002';
  page.body.storage.value = '<p>W-7 | Report weekly.</p>';
  expect(await call('saveConfig', { ...mapping, page: page.id, revision: 1 })).toMatchObject({ status: 'ok' });
  const ids = ['W-7'];
  expect(await inspect()).toMatchObject({ comparison: { status: 'Awaiting first review' } });
  expect(await commit(await preview({ ids }))).toMatchObject({ status: 'ok' });
  expect(await inspect()).toMatchObject({ approvedRevision: 1, comparison: { status: 'Reviewed inputs unchanged' } });
  current.fields.description.content[0]!.content[0]!.text = 'Report daily.';
  const changed = await inspect();
  expect(changed).toMatchObject({ comparison: { status: 'Review required',
    clauses: [{ id: 'W-7', text: 'Report weekly.' }],
    changes: expect.arrayContaining([
      { kind: 'removed', lines: [expect.objectContaining({ text: 'Report weekly.' })] },
      { kind: 'added', lines: [expect.objectContaining({ text: 'Report daily.' })] },
    ]) } });
  expect(await commit(await preview({ ids, revision: 1, action: 'change-request' }))).toMatchObject({ status: 'ok' });
  expect(await inspect()).toMatchObject({ approvedRevision: 1, pendingOutdated: false });
  const prior = page;
  page = structuredClone(prior);
  page.version.number++;
  page.body.storage.value = '<p>W-7 | Report daily.</p>';
  wiki.mockImplementation(({ value }) => Response.json(value.includes('version=1') ? prior : page));
  expect(await inspect()).toMatchObject({ approvedRevision: 1, pendingOutdated: true,
    comparison: { status: 'Review required', flags: { jiraChanged: true, pending: true,
      clauseChanged: true, sourceVersionChanged: true, priorUnavailable: false },
      clauses: [{ id: 'W-7', previous: 'Report weekly.', text: 'Report daily.' }] } });
  expect(await commit(await preview({ ids, revision: 2, action: 'accept' }))).toMatchObject({ status: 'ok' });
  expect(await inspect()).toMatchObject({ approvedRevision: 2, approvedVersion: 2,
    comparison: { status: 'Reviewed inputs unchanged', flags: { pending: false } } });
});

it.each(['small', 'large'])('SG35 times synthetic %s inspections', async size => {
  if (size === 'large') {
    current = structuredClone(originalIssue);
    current.fields.description.content[0]!.content[0]!.text = 'x'.repeat(11950);
    page = structuredClone(originalPage);
    page.body.storage.value += Array.from({ length: 27 }, (_, i) =>
      '<p>R-' + i + ' | ' + 'y'.repeat(990) + '</p>').join('');
  }
  await approve();
  const elapsed: number[] = [];
  let errors = 0;
  for (let i = 0; i <= 50; i++) {
    const start = performance.now();
    const result = await inspect();
    elapsed.push(performance.now() - start);
    if (!result || typeof result !== 'object' || !('comparison' in result) ||
      (result.comparison as { status: string }).status !== 'Reviewed inputs unchanged') errors++;
  }
  const first = elapsed.shift()!;
  elapsed.sort((a, b) => a - b);
  console.info(size, { first, warmP95: elapsed[47], errors });
  expect(errors).toBe(0);
});
