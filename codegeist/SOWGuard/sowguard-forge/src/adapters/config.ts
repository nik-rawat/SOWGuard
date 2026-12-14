import { randomUUID } from 'node:crypto';
import { Filter, FilterConditions, kvs } from '@forge/kvs';
import { z } from 'zod';
import { fail, id } from './products';

export const entityName = 'project-config';
const schema = z.strictObject({
  schemaVersion: z.literal(1), projectId: id, pageId: id,
  reviewer: z.string().min(1), generation: z.uuid(),
  revision: z.int().positive(), activeReviews: z.int().nonnegative(),
});
export type Config = z.infer<typeof schema>;

export async function configFor(projectId: string) {
  const value = await kvs.entity<Config>(entityName).get(projectId);
  if (value === undefined) return undefined;
  const config = schema.parse(value);
  if (config.projectId !== projectId) fail('denied');
  return config;
}

// Review creation and purge must adjust activeReviews in the same transaction
// as the issue write, conditioned on this generation and the previous count.
export async function saveMapping(projectId: string, pageId: string, reviewer: string, revision: number) {
  const current = await configFor(projectId);
  if ((current?.revision ?? 0) !== revision) fail('conflict');
  if (current?.pageId === pageId && current.reviewer === reviewer) return { revision };
  if (current?.activeReviews) fail('purge-required');
  const next: Config = {
    schemaVersion: 1, projectId, reviewer, pageId, generation: randomUUID(),
    revision: revision + 1, activeReviews: 0,
  };
  const conditions = current
    ? new Filter<Config>().and('generation', FilterConditions.equalTo(current.generation))
      .and('revision', FilterConditions.equalTo(revision))
      .and('activeReviews', FilterConditions.equalTo(0))
    : new Filter<Config>().and('generation', FilterConditions.notExists());
  try {
    await kvs.transact().set(projectId, next, { entityName, conditions }).execute();
  } catch (error) {
    if ((await configFor(projectId))?.generation !== current?.generation) fail('conflict');
    throw error;
  }
  return { revision: next.revision };
}
