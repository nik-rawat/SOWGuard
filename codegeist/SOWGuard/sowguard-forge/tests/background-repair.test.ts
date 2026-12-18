import { beforeEach, expect, it, vi } from 'vitest';
import { prepareBackgroundRepairs } from '../src/background-repair';

const mocks = vi.hoisted(() => ({
  get: vi.fn(), set: vi.fn(), delete: vi.fn(), index: vi.fn(), where: vi.fn(), getMany: vi.fn(),
  config: vi.fn(), asReviewer: vi.fn(), receipt: vi.fn(), draft: vi.fn(),
}));
vi.mock('@forge/kvs', () => ({
  kvs: {
    get: mocks.get, set: mocks.set, delete: mocks.delete,
    entity: () => ({ query: () => ({
      index: mocks.index.mockImplementation(() => ({
        limit: () => ({ where: mocks.where.mockReturnValue({ getMany: mocks.getMany }), getMany: mocks.getMany }),
      })),
    }) }),
  },
  WhereConditions: { greaterThan: (key: string) => ({ greaterThan: key }) },
}));
vi.mock('../src/adapters/config', () => ({ configFor: mocks.config }));
vi.mock('../src/repair-execution', () => ({ readRepairReceipt: mocks.receipt }));
vi.mock('../src/repair-drafts', () => ({ loadRepairDraft: mocks.draft }));
vi.mock('../src/adapters/products', async () => {
  const { z } = await import('zod');
  return { id: z.string().regex(/^[1-9]\d{0,19}$/), withReviewerReads: mocks.asReviewer };
});

const invocation = { installContext: 'ari:cloud:jira::site/sandbox' };
const generation = 'd4bda26d-a845-4e10-9939-05674d0dd7b9';
const review = {
  key: '10:20', value: { projectId: '10', issueId: '20', configGeneration: generation,
    expiresAt: '2099-01-01T00:00:00.000Z' },
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.config.mockResolvedValue({ reviewer: 'project-reviewer', generation });
  mocks.asReviewer.mockImplementation((_reviewer: string, run: () => Promise<void>) => run());
  mocks.receipt.mockResolvedValue({ status: 'ok', receipt: null });
  mocks.getMany.mockResolvedValue({ results: [review], nextCursor: 'more' });
});

it('prepares only mapped active issues as the configured reviewer and advances the batch', async () => {
  mocks.get.mockResolvedValue('10:19');
  mocks.getMany.mockResolvedValue({ results: [
    review,
    { key: '10:21', value: { ...review.value, issueId: '21', expiresAt: '2000-01-01T00:00:00.000Z' } },
    { key: '10:22', value: { ...review.value, issueId: '22', configGeneration: 'e978d48d-efb1-49fc-bd34-7e525d41b65e' } },
  ], nextCursor: 'more' });
  await prepareBackgroundRepairs({ accountId: 'untrusted-event-actor' }, invocation);
  expect(mocks.index).toHaveBeenCalledWith('by-key');
  expect(mocks.where).toHaveBeenCalledWith({ greaterThan: '10:19' });
  expect(mocks.asReviewer).toHaveBeenCalledExactlyOnceWith('project-reviewer', expect.any(Function));
  expect(mocks.draft).toHaveBeenCalledExactlyOnceWith({
    accountId: 'project-reviewer', installContext: invocation.installContext, cloudId: 'sandbox',
    extension: { project: { id: '10' }, issue: { id: '20' } },
  }, { issueId: '20', prepare: true });
  expect(mocks.set).toHaveBeenCalledWith('background-repair:last-reviewed-key', '10:22');
});

it('skips executed or inaccessible reviews and ignores non-Jira trigger context', async () => {
  await prepareBackgroundRepairs({}, { installContext: 'ari:cloud:confluence::site/sandbox' });
  expect(mocks.getMany).not.toHaveBeenCalled();
  mocks.receipt.mockResolvedValueOnce({ status: 'ok', receipt: { status: 'verified' } })
    .mockResolvedValueOnce({ status: 'denied' });
  await prepareBackgroundRepairs({}, invocation);
  await prepareBackgroundRepairs({}, invocation);
  expect(mocks.draft).not.toHaveBeenCalled();
});
