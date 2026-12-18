import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../src/index';
import { readPage, guarded } from '../src/adapters/products';
import type { Config } from '../src/adapters/config';
import { originalIssue, originalPage, revisedIssue, revisedPage } from './fixtures/scope';

const { jira, wiki, get, set, execute } = vi.hoisted(() => ({
  jira: vi.fn(), wiki: vi.fn(), get: vi.fn(), set: vi.fn(), execute: vi.fn(),
}));
vi.mock('../src/plan-repair', () => ({ proposeRepair: vi.fn() }));
vi.mock('@forge/api', async importOriginal => ({
  ...await importOriginal<typeof import('@forge/api')>(),
  getAppContext: vi.fn(() => ({})),
  default: { asUser: () => ({ requestJira: jira, requestConfluence: wiki }) },
}));
vi.mock('@forge/kvs', async importOriginal => ({
  ...await importOriginal<typeof import('@forge/kvs')>(),
  kvs: { entity: (name: string) => ({ get: name === 'project-config' ? get : async () => undefined }), transact: () => ({ set }) },
}));

const context = { cloudId: 'site', extension: { project: { id: '10000' }, issue: { id: '10001' } } };
const installContext = 'ari:cloud:jira::site/site';
const connected = 'ari:cloud:confluence::site/site';
function invoke(functionKey: string, payload: unknown, accountId = 'admin', connection = connected) {
  return handler({ call: { functionKey, payload }, context }, {
    principal: { accountId }, installContext, installation: { contexts: [installContext, connection].filter(Boolean) },
  });
}
const issue = { issueId: '10001' };
const save = { page: '20001', version: 1, revision: 0, makeMeReviewer: true };
const inspect = () => invoke('inspectIssue', issue);
const ok = (value: unknown) => Response.json(value);
const permissions = (havePermission: boolean) => ok({ permissions: {
  ADMINISTER_PROJECTS: { havePermission }, EDIT_ISSUES: { havePermission },
} });
let stored: Config | undefined;
beforeEach(() => {
  vi.resetAllMocks();
  stored = undefined;
  get.mockImplementation(() => stored);
  set.mockImplementation((_key, value) => ({ execute: () => execute(value) }));
  execute.mockImplementation(value => { stored = value; });
  jira.mockImplementation(({ value }) => {
    if (value.endsWith('/serverInfo')) return ok({ baseUrl: 'https://demo.atlassian.net' });
    if (value.includes('/issue/')) return ok(originalIssue);
    return permissions(true);
  });
  wiki.mockImplementation(() => ok(originalPage));
});

describe('settings boundary', () => {
  it('checks the API origin for product-specific Confluence identifiers', async () => {
    const runtime = vi.mocked((await import('@forge/api')).getAppContext);
    const contexts = [{ toString: () => 'ari:cloud:confluence::site/product-id' }];
    runtime.mockReturnValue({ installation: { contexts } } as unknown as ReturnType<typeof runtime>);
    const preview = () => invoke('previewSource', { page: save.page });
    wiki.mockImplementationOnce(() => ok({ ...originalPage, _links: { base: 'https://demo.atlassian.net/wiki' } }));
    expect(await preview()).toMatchObject({ status: 'ok', clauseIds: ['D-04', 'E-02', 'D-05'] });
    wiki.mockImplementationOnce(() => ok({ ...originalPage, _links: { base: 'https://other.atlassian.net/wiki' } }));
    expect(await invoke('saveConfig', save)).toMatchObject({ status: 'connection-required' });
    wiki.mockImplementationOnce(() => ok({ ...originalPage, _links: undefined }));
    expect(await preview()).toMatchObject({ status: 'connection-required' });
    expect(set).not.toHaveBeenCalled();
  });
  it('uses the runtime installation when resolver metadata is incomplete', async () => {
    const runtime = vi.mocked((await import('@forge/api')).getAppContext);
    runtime.mockReturnValueOnce({ installation: { contexts: [{ toString: () => connected }] } } as unknown as ReturnType<typeof runtime>);
    expect(await invoke('previewSource', { page: save.page }, 'admin', '')).toMatchObject({ status: 'ok' });
    runtime.mockReturnValueOnce({ installation: { contexts: [] } } as unknown as ReturnType<typeof runtime>);
    expect(await invoke('previewSource', { page: save.page })).toMatchObject({ status: 'connection-required' });
  });
  it.each(['', connected + '2'])('SG02 requires the same site connection before any read (%s)', async connection => {
    expect(await invoke('inspectIssue', issue, 'admin', connection)).toEqual({
      status: 'connection-required', message: expect.stringContaining('Connect Confluence'),
    });
    expect(jira).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });
  it('SG03 previews the canonical URL and binds the runtime principal', async () => {
    const page = 'https://demo.atlassian.net/wiki/spaces/D/pages/20001/Scope';
    expect(await invoke('previewSource', { page })).toEqual({
      status: 'ok', title: originalPage.title, pageId: '20001', version: 1,
      clauseIds: ['D-04', 'E-02', 'D-05'], revision: 0,
    });
    expect(set).not.toHaveBeenCalled();
    expect(await invoke('saveConfig', save)).toEqual({ status: 'ok', revision: 1 });
    expect(jira.mock.calls[0]?.[0].value).toContain('projectId=10000&permissions=ADMINISTER_PROJECTS');
    expect(stored).toEqual({ reviewer: 'admin', generation: expect.any(String), revision: 1,
      schemaVersion: 1, projectId: '10000', activeReviews: 0, pageId: '20001' });
    expect(set.mock.calls[0]?.[2].conditions.filters()).toHaveLength(1);
    expect(wiki).toHaveBeenCalledTimes(2);
  });
  it('SG04 rejects direct non-admin writes', async () => {
    jira.mockReturnValueOnce(permissions(false));
    expect(await invoke('saveConfig', save)).toMatchObject({ status: 'denied' });
    expect(wiki).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
  it('SG05 rejects foreign origins and injected project identifiers', async () => {
    for (const input of [{ ...save, page: 'https://other.atlassian.net/wiki/spaces/D/pages/20001' },
      { ...save, projectId: '999' }]) {
      expect(await invoke('saveConfig', input)).toMatchObject({ status: 'invalid-input' });
    }
    expect(jira.mock.calls.map(([path]) => path.value)).toEqual([
      '/rest/api/3/mypermissions?projectId=10000&permissions=ADMINISTER_PROJECTS', '/rest/api/3/serverInfo',
    ]);
    expect(wiki).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
  it('blocks stale setup and active remaps, rotates after purge', async () => {
    await invoke('saveConfig', save);
    const old = stored!;
    expect(await invoke('saveConfig', save)).toMatchObject({ status: 'conflict' });
    stored = { ...old, activeReviews: 1 };
    const remap = () => invoke('saveConfig', { ...save, revision: 1 }, 'other-admin');
    expect(await remap()).toMatchObject({ status: 'purge-required' });
    expect(set).toHaveBeenCalledTimes(1);
    stored = old;
    expect(await remap()).toEqual({ status: 'ok', revision: 2 });
    expect(stored!.generation).not.toBe(old.generation);
    expect(set.mock.calls[1]?.[2].conditions.filters()).toHaveLength(3);
  });
  it('rejects changed source and reports missing setup', async () => {
    expect(await inspect()).toMatchObject({ status: 'missing' });
    expect(await invoke('saveConfig', { ...save, version: 2 })).toMatchObject({ status: 'conflict' });
    expect(set).not.toHaveBeenCalled();
  });
});

describe('review boundary', () => {
  beforeEach(async () => {
    await invoke('saveConfig', save);
    vi.clearAllMocks();
  });
  it.each([401, 403, 404])('SG28 suppresses protected data after access loss (%i)', async status => {
    expect(await inspect()).toMatchObject({ status: 'ok', issueId: '10001', version: 1 });
    wiki.mockReturnValueOnce(new Response('private', { status }));
    expect(await inspect()).toEqual({ status: 'denied', message: 'Unable to verify. Check your access and app consent.' });
    expect(set).not.toHaveBeenCalled();
  });
  it('SG29 rejects wrong principal, altered context and payload, and lost edit rights', async () => {
    expect(await invoke('inspectIssue', issue, 'other')).toMatchObject({ status: 'denied' });
    expect(await invoke('inspectIssue', { ...issue, reviewer: 'admin' })).toMatchObject({ status: 'invalid-input' });
    expect(await invoke('inspectIssue', { issueId: '1' })).toMatchObject({ status: 'denied' });
    jira.mockReturnValueOnce(ok({ ...originalIssue, fields: { ...originalIssue.fields, project: { id: '2' } } }));
    expect(await inspect()).toMatchObject({ status: 'denied' });
    jira.mockReturnValueOnce(ok(originalIssue)).mockReturnValueOnce(permissions(false));
    expect(await inspect()).toMatchObject({ status: 'denied' });
    expect(jira.mock.calls[1]?.[0].value).toContain('issueId=10001&permissions=EDIT_ISSUES');
    expect(wiki).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
  it('SG30 discards success on throttle, timeout and partial reads', async () => {
    expect(await inspect()).toMatchObject({ status: 'ok' });
    wiki.mockReturnValueOnce(new Response('', { status: 429, headers: { 'Retry-After': '9' } }));
    expect(await inspect()).toEqual({ status: 'throttled', retryAfterSeconds: 9, message: expect.any(String) });
    jira.mockRejectedValueOnce(new Error('timeout private')).mockReturnValueOnce(ok({})).mockReturnValueOnce(new Response('', { status: 503 }));
    for (let i = 0; i < 3; i++) {
      expect(await inspect()).toEqual({ status: 'unavailable', message: 'Unable to verify. Retry the check.' });
    }
  });
  it('requests an exact prior version and rejects a current-body substitution', async () => {
    expect(await readPage('20001', undefined, 1)).toEqual(originalPage);
    expect(wiki.mock.calls[0]?.[0].value).toBe('/wiki/api/v2/pages/20001?body-format=storage&version=1');
    wiki.mockReturnValueOnce(ok(revisedPage));
    expect(await guarded(() => readPage('20001', undefined, 1))).toMatchObject({ status: 'unavailable' });
  });
});

it('SG06 rejects duplicate clauses on both preview and save', async () => {
  const bad = structuredClone(originalPage);
  bad.body.storage.value += '<p>E-02 | Duplicate</p>';
  wiki.mockImplementation(() => ok(bad));
  for (const result of [await invoke('previewSource', { page: save.page }), await invoke('saveConfig', save)])
    expect(result).toMatchObject({ status: 'unavailable', message: expect.stringContaining('duplicate Confluence clause ID E-02') });
  expect(set).not.toHaveBeenCalled();
});

describe('resolver smoke', () => {
  it.each([undefined, null, {}, { issueId: 'bad' }, { ...issue, reviewer: 'admin' }])(
    'rejects malformed inspection before I/O (%j)', async payload => {
      expect(await invoke('inspectIssue', payload)).toEqual({ status: 'invalid-input', message: expect.any(String) });
      for (const operation of [jira, wiki, get, set]) expect(operation).not.toHaveBeenCalled();
    });
  it('previews a published source without creating a mapping', async () => {
    expect(await invoke('previewSource', { page: save.page })).toMatchObject({
      status: 'ok', pageId: save.page, version: 1, revision: 0, clauseIds: ['D-04', 'E-02', 'D-05'],
    });
    expect(set).not.toHaveBeenCalled();
    for (const request of [...jira.mock.calls, ...wiki.mock.calls])
      expect(request[1]?.method ?? 'GET').toBe('GET');
  });
  it('provides repeatable versions of the same synthetic issue and scope page', () => {
    expect(revisedIssue.id).toBe(originalIssue.id);
    expect(revisedIssue.fields.timetracking).toEqual(originalIssue.fields.timetracking);
    expect(revisedIssue.fields.description.content).toEqual([
      ...originalIssue.fields.description.content,
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Synchronize customer records to Salesforce every hour.' }],
      },
    ]);
    expect(revisedPage.id).toBe(originalPage.id);
    expect(revisedPage.version.number).toBe(originalPage.version.number + 1);
    expect(originalPage.body.storage.value).toContain('E-02 | Automated synchronization');
    expect(revisedPage.body.storage.value).toContain('E-02 | Hourly outbound Salesforce synchronization');
  });
});
