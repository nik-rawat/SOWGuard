import { kvs, WhereConditions } from '@forge/kvs';
import { z } from 'zod';
import { configFor } from './adapters/config';
import { id, withReviewerReads } from './adapters/products';
import { loadRepairDraft } from './repair-drafts';
import { readRepairReceipt } from './repair-execution';

const contextSchema = z.object({
  installContext: z.string().regex(/^ari:cloud:jira::site\/[A-Za-z0-9-]+$/),
});
const trackedReview = z.object({ projectId: id, issueId: id, configGeneration: z.uuid(), expiresAt: z.iso.datetime() });
const checkpointKey = 'background-repair:last-reviewed-key';
const batchLimit = 3;

export async function prepareBackgroundRepairs(_event: unknown, context: unknown) {
  const invocation = contextSchema.safeParse(context);
  if (!invocation.success) return { statusCode: 204 };
  const { installContext } = invocation.data;
  const cloudId = installContext.slice(installContext.lastIndexOf('/') + 1);
  const after = z.string().regex(/^[1-9]\d{0,19}:[1-9]\d{0,19}$/).safeParse(await kvs.get(checkpointKey));
  const query = kvs.entity<unknown>('issue-review').query().index('by-key').limit(batchLimit);
  const batch = await (after.success ? query.where(WhereConditions.greaterThan(after.data)) : query).getMany();

  for (const row of batch.results) {
    const parsed = trackedReview.safeParse(row.value);
    if (!parsed.success) continue;
    const { projectId, issueId, configGeneration, expiresAt } = parsed.data;
    if (row.key !== `${projectId}:${issueId}` || Date.parse(expiresAt) <= Date.now()) continue;
    const config = await configFor(projectId);
    if (!config || config.generation !== configGeneration) continue;

    const reviewContext = {
      accountId: config.reviewer, installContext, cloudId,
      extension: { project: { id: projectId }, issue: { id: issueId } },
    };
    await withReviewerReads(config.reviewer, async () => {
      const previous = await readRepairReceipt(reviewContext, { issueId });
      if (previous.status !== 'ok' || previous.receipt) return;
      await loadRepairDraft(reviewContext, { issueId, prepare: true });
    });
  }

  const last = batch.results.at(-1);
  if (last && batch.nextCursor) await kvs.set(checkpointKey, last.key);
  else await kvs.delete(checkpointKey);
  return { statusCode: 204 };
}
