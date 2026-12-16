import { randomUUID } from 'node:crypto';
import { Filter, FilterConditions as where, kvs } from '@forge/kvs';
import { z } from 'zod';
import { checkBytes } from '../documents';
import { configFor, entityName, type Config } from './config';
import { fail, id } from './products';

const positive = z.int().positive();
const digest = z.string().regex(/^[0-9a-f]{64}$/);
export const clauseId = z.string().regex(/^[A-Z][A-Z0-9]*-[0-9]+$/);
export const reason = z.enum(['unclear', 'scope-gap', 'internal-exception', 'approved-tradeoff']);
const metadata = z.strictObject({
  requestId: z.uuid(), fingerprint: digest, at: z.iso.datetime(), reviewer: z.string().min(1),
  action: z.enum(['approve', 'clarify', 'change-request', 'accept', 'exception']),
  reason: reason.optional(), inputDigest: digest, version: positive, revision: positive,
  approvedRevision: positive, pending: z.boolean(),
});
export type Decision = z.infer<typeof metadata>;
const line = z.strictObject({
  field: z.enum(['summary', 'description']), path: z.array(z.string()),
  continuation: z.literal(true).optional(), text: z.string(),
  links: z.array(z.strictObject({ start: z.int().nonnegative(), end: positive, href: z.string() })),
});
const schema = z.strictObject({
  projectId: id, issueId: id, configGeneration: z.uuid(), generation: z.uuid(),
  revision: positive, expiresAt: z.iso.datetime(),
  data: z.strictObject({
    baseline: z.strictObject({
      schema: z.literal(1), lines: z.array(line).min(1), pageId: id, version: positive,
      selected: z.array(z.strictObject({ id: clauseId, digest })).min(1).max(3),
    }),
    approvedRevision: positive, acceptedAt: z.iso.datetime(), reviewer: z.string().min(1),
    recent: z.array(metadata).min(1).max(10),
  }),
});
export type Review = z.infer<typeof schema>;
const control = z.strictObject({ generation: z.uuid() });
type Control = z.infer<typeof control>;
const controls = 'review-control';
const reviews = 'issue-review';
const drafts = 'repair-draft';
const issueKey = (config: Config, issueId: string) => config.projectId + ':' + issueId;
const draftKey = (config: Config, issueId: string) => 'draft:' + issueKey(config, issueId);

function mapping(config: Config) {
  return { entityName, conditions: new Filter<Config>().and('generation', where.equalTo(config.generation)) };
}

async function generationFor(key: string) {
  const value = await kvs.entity<Control>(controls).get('control:' + key);
  return value === undefined ? undefined : control.parse(value).generation;
}

export function getRepairDraft(config: Config, issueId: string) {
  return kvs.entity<unknown>(drafts).get(draftKey(config, issueId));
}

export async function writeRepairDraft<T extends { token: string }>(
  config: Config, review: Review, before: string | undefined, after: T, ttlSeconds: number,
) {
  if (Date.parse(review.expiresAt) <= Date.now() || ttlSeconds < 1) fail('conflict');
  checkBytes(after);
  const key = issueKey(config, review.issueId);
  const guard = new Filter<{ token: string }>().and('token',
    before === undefined ? where.notExists() : where.equalTo(before));
  await kvs.transact().check(config.projectId, mapping(config))
    .check('control:' + key, { entityName: controls,
      conditions: new Filter<Control>().and('generation', where.equalTo(review.generation)) })
    .check(key, { entityName: reviews, conditions: new Filter<Review>()
      .and('generation', where.equalTo(review.generation)).and('revision', where.equalTo(review.revision)) })
    .set(draftKey(config, review.issueId), after, { entityName: drafts, conditions: guard },
      { ttl: { unit: 'SECONDS', value: ttlSeconds } })
    .execute();
}

export async function loadReview(config: Config, issueId: string, mode: 'inspect' | 'initialize' | 'read-only' = 'inspect') {
  const key = issueKey(config, issueId);
  let generation = await generationFor(key);
  if (!generation && mode === 'initialize') {
    const candidate = randomUUID();
    try {
      await kvs.transact().check(config.projectId, mapping(config))
        .set('control:' + key, { generation: candidate }, { entityName: controls,
          conditions: new Filter<Control>().and('generation', where.notExists()) }).execute();
      generation = candidate;
    } catch (error) {
      generation = await generationFor(key);
      if (!generation) throw error;
    }
  }
  const raw = await kvs.entity<Review>(reviews).get(key);
  if (raw === undefined) return { generation, review: undefined };
  checkBytes(raw);
  const review = schema.parse(raw);
  if (review.generation !== generation || review.configGeneration !== config.generation ||
      review.projectId !== config.projectId || review.issueId !== issueId ||
      review.data.reviewer !== config.reviewer || review.data.baseline.pageId !== config.pageId ||
      review.data.recent[0]?.revision !== review.revision) fail('conflict');
  if (Date.parse(review.expiresAt) <= Date.now()) {
    if (mode === 'read-only') return { generation, review: undefined };
    await writeReview(config, issueId, review.generation, review);
    return { generation: undefined, review: undefined };
  }
  return { generation, review };
}

// A deletion rotates the opaque generation and releases the mapping atomically.
export async function writeReview(config: Config, issueId: string, generation: string,
  before?: Review, after?: Review) {
  const key = issueKey(config, issueId);
  const tx = kvs.transact();
  const configGuard = mapping(config);
  if (!before || !after) {
    const activeReviews = config.activeReviews + (after ? 1 : -1);
    if (activeReviews < 0) fail('conflict');
    configGuard.conditions.and('activeReviews', where.equalTo(config.activeReviews));
    tx.set(config.projectId, { ...config, activeReviews }, configGuard);
  } else tx.check(config.projectId, configGuard);
  const controlGuard = { entityName: controls,
    conditions: new Filter<Control>().and('generation', where.equalTo(generation)) };
  const recordGuard = { entityName: reviews, conditions: before
    ? new Filter<Review>().and('generation', where.equalTo(generation))
      .and('revision', where.equalTo(before.revision))
    : new Filter<Review>().and('generation', where.notExists()) };
  if (after) {
    checkBytes(after);
    tx.check('control:' + key, controlGuard).set(key, schema.parse(after), recordGuard);
    if (before && Date.parse(before.expiresAt) <= Date.now()) fail('conflict');
  } else {
    tx.set('control:' + key, { generation: randomUUID() }, controlGuard).delete(key, recordGuard)
      .delete(draftKey(config, issueId), { entityName: drafts });
  }
  try {
    await tx.execute();
  } catch (error) {
    const current = await configFor(config.projectId);
    const stored = await kvs.entity<Review>(reviews).get(key);
    // A timeout after our own write is ambiguous to the caller. Preserve retry semantics.
    if (after && schema.safeParse(stored).data?.data.recent[0]?.fingerprint === after.data.recent[0]?.fingerprint)
      fail('unavailable');
    if (current?.generation !== config.generation || current.activeReviews !== config.activeReviews ||
        await generationFor(key) !== generation || stored?.revision !== before?.revision) fail('conflict');
    throw error;
  }
}
