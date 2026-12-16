import { createHash, createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { authorizedInputs, authorizePurge } from './access';
import { fail, guarded, id, readPage } from './adapters/products';
import { clauseId, loadReview, reason, writeReview, type Decision, type Review } from './adapters/review-store';
import { compare, inputDigest, snapshot } from './comparison';
import { parseClauses } from './documents';

const issue = z.strictObject({ issueId: id });
const intent = issue.extend({
  revision: z.int().nonnegative(), ids: z.array(clauseId).min(1).max(3),
  action: z.enum(['approve', 'accept', 'exception', 'clarify', 'change-request']),
  reason: reason.optional(),
});
const signature = z.string().regex(/^[0-9a-f]{64}$/);
const commit = intent.extend({
  requestId: z.uuid(), expires: z.int().positive(), token: signature, confirmed: z.literal(true),
});
const purge = issue.extend({ nonce: z.uuid(), expires: z.int().positive(), revision: z.int().positive(), token: signature, confirmed: z.literal(true) });
export type Intent = z.infer<typeof intent>;
export type Confirmation = z.infer<typeof commit>;
export type Purge = z.infer<typeof purge>;
type Inputs = Awaited<ReturnType<typeof authorizedInputs>>;

function validate<T>(schema: z.ZodType<T>, payload: unknown) {
  const result = schema.safeParse(payload);
  if (!result.success) fail('invalid-input');
  return result.data;
}

async function inspect(context: unknown, payload: unknown) {
  return inspectAuthorized(await authorizedInputs(context, payload));
}

export async function inspectAuthorized(inputs: Inputs, mode: 'inspect' | 'read-only' = 'inspect') {
  return (await inspectWithReview(inputs, mode)).inspection;
}

export async function inspectWithReview(inputs: Inputs, mode: 'inspect' | 'read-only') {
  const { review } = await loadReview(inputs.config, inputs.issue.id, mode);
  return { review, inspection: await evidence(inputs, review) };
}

async function evidence({ config, issue, page, expectedOrigin }: Inputs, review?: Review) {
  const data = review?.data;
  const baseline = data?.baseline;
  const latest = data?.recent[0];
  let history: Inputs['page'] | undefined;
  if (baseline && baseline.version !== page.version.number) {
    const prior = await guarded(async () => ({ page: await readPage(page.id, expectedOrigin, baseline.version) }));
    if (prior.status === 'ok') history = prior.page;
    else if (prior.status === 'throttled') fail(prior.status, prior.retryAfterSeconds);
  }
  const comparison = compare(issue, page, baseline, latest?.pending, history);
  const clauses = parseClauses(page.body.storage.value);
  const ids = baseline?.selected.map(c => c.id) ?? [];
  const pendingOutdated = !!latest?.pending && (ids.some(id => !clauses.has(id)) ||
    latest.inputDigest !== inputDigest(snapshot(issue, page, ids)));
  if (review && Date.parse(review.expiresAt) <= Date.now()) fail('conflict');
  return {
    issueId: issue.id, issueKey: issue.key, pageId: page.id, version: page.version.number,
    revision: review?.revision ?? 0, checkedAt: new Date().toISOString(), comparison,
    available: [...clauses], ids, reviewer: config.reviewer, approvedRevision: data?.approvedRevision,
    acceptedAt: data?.acceptedAt, approvedVersion: baseline?.version, expiresAt: review?.expiresAt, recent: data?.recent ?? [], pendingOutdated,
  };
}

export const inspectIssue = (context: unknown, payload: unknown) => guarded(() => inspect(context, payload));

function capture(inputs: Inputs, review: Review | undefined, input: Intent) {
  const { action, ids, reason } = input;
  if ((review?.revision ?? 0) !== input.revision || (action === 'approve') !== !review) fail('conflict');
  if (action === 'exception' ? reason !== 'internal-exception' && reason !== 'approved-tradeoff'
    : action === 'clarify' ? reason !== 'unclear' && reason !== 'scope-gap'
    : reason !== undefined) fail('invalid-input');
  const pending = action === 'change-request' || action === 'clarify';
  if (pending && JSON.stringify(ids) !== JSON.stringify(review?.data.baseline.selected.map(c => c.id)))
    fail('invalid-input');
  if (review && inputs.page.version.number < review.data.baseline.version) fail('conflict');
  const selected = review?.data.baseline.selected;
  if (selected && ids.length < selected.length) {
    const available = parseClauses(inputs.page.body.storage.value);
    if (selected.some(clause => !available.has(clause.id))) fail('invalid-input');
  }
  const baseline = snapshot(inputs.issue, inputs.page, ids);
  return { pending, baseline, digest: inputDigest(baseline) };
}

// The random control generation never leaves storage. The server-issued request ID doubles as nonce.
function sign(generation: string, parts: unknown[]) {
  return createHmac('sha256', generation).update(JSON.stringify(parts)).digest('hex');
}
function tokenFor(inputs: Inputs, generation: string, input: Intent, requestId: string, expires: number, digest: string) {
  const { config } = inputs;
  return sign(generation, ['decision', config.generation, config.reviewer, config.projectId, config.pageId,
    input.issueId, input.revision, input.action, input.reason, input.ids, requestId, expires, digest]);
}

export function previewDecision(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = validate(intent, payload);
    const inputs = await authorizedInputs(context, { issueId: input.issueId });
    const { review, generation } = await loadReview(inputs.config, input.issueId, 'initialize');
    if (!generation) fail('conflict');
    const { baseline, digest } = capture(inputs, review, input);
    const inspection = await evidence(inputs, review);
    const requestId = randomUUID();
    const expires = Math.min(Date.now() + 300_000, review ? Date.parse(review.expiresAt) : Infinity);
    return { inspection, lines: baseline.lines, requestId, expires,
      token: tokenFor(inputs, generation, input, requestId, expires, digest) };
  });
}

export function commitDecision(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = validate(commit, payload);
    const { issueId, requestId, expires, action, reason } = input;
    const inputs = await authorizedInputs(context, { issueId });
    const { config } = inputs;
    const { review, generation } = await loadReview(config, issueId);
    if (!generation) fail('conflict');
    const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const replay = review?.data.recent.find(d => d.requestId === requestId);
    if (replay) {
      if (replay.fingerprint !== fingerprint) fail('conflict');
      return { decision: replay, inspection: await evidence(inputs, review) };
    }
    const { baseline, pending, digest } = capture(inputs, review, input);
    const now = Date.now();
    if (expires <= now || input.token !== tokenFor(inputs, generation, input, requestId, expires, digest))
      fail('conflict');
    const revision = input.revision + 1;
    const at = new Date(now).toISOString();
    const approvedRevision = (review?.data.approvedRevision ?? 0) + (pending ? 0 : 1);
    const decision: Decision = {
      requestId, fingerprint, at, reviewer: config.reviewer, action, ...(reason && { reason }),
      version: baseline.version, inputDigest: digest, revision, approvedRevision, pending,
    };
    const next: Review = {
      projectId: config.projectId, configGeneration: config.generation, issueId, generation, revision,
      expiresAt: new Date(now + 30 * 86400_000).toISOString(),
      data: {
        baseline: pending && review ? review.data.baseline : baseline,
        acceptedAt: pending && review ? review.data.acceptedAt : at, reviewer: config.reviewer,
        approvedRevision, recent: [decision, ...(review?.data.recent ?? [])].slice(0, 10),
      },
    };
    await writeReview(config, issueId, generation, review, next);
    const inspection = await inspect(context, { issueId });
    if (!inspection.recent.some(d => d.requestId === requestId)) fail('conflict');
    return { decision, inspection };
  });
}

async function purgeTarget(context: unknown, issueId: string, nonce: string, expires: number) {
  const { config, actor } = await authorizePurge(context, issueId);
  const { review } = await loadReview(config, issueId);
  if (!review) fail('conflict');
  const token = sign(review.generation, ['purge', nonce, expires, actor, config.projectId, config.generation, issueId, review.revision]);
  return { config, review, token };
}
export function previewPurge(context: unknown, payload: unknown) {
  return guarded(async () => {
    const { issueId } = validate(issue, payload);
    const nonce = randomUUID();
    const expires = Date.now() + 300_000;
    const { token, review } = await purgeTarget(context, issueId, nonce, expires);
    return { nonce, expires, token, revision: review.revision };
  });
}
export function purgeReview(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = validate(purge, payload);
    const { config, review, token } = await purgeTarget(context, input.issueId, input.nonce, input.expires);
    if (input.expires <= Date.now() || input.token !== token || input.revision !== review.revision) fail('conflict');
    await writeReview(config, input.issueId, review.generation, review);
    return { purged: true as const };
  });
}
