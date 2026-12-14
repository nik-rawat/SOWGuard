import { describe, expect, it } from 'vitest';
import { handler } from '../src/index';
import { originalIssue, originalPage, revisedIssue, revisedPage } from './fixtures/scope';

function getScaffoldStatus(payload: unknown) {
  return handler({ call: { functionKey: 'getScaffoldStatus', payload }, context: {} });
}

describe('Forge scaffold', () => {
  it.each(['settings', 'panel'])('returns a safe status for the %s shell', async (surface) => {
    await expect(getScaffoldStatus({ surface })).resolves.toEqual({ status: 'scaffold' });
  });

  it.each([
    { surface: 'unknown' },
    { surface: 'panel', projectId: '10000' },
    undefined,
  ])('rejects an invalid bridge payload (%j)', async (payload) => {
    await expect(getScaffoldStatus(payload)).resolves.toEqual({ status: 'invalid-input' });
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
