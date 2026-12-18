import { AsyncLocalStorage } from 'node:async_hooks';
import { parseJira, UnsupportedInput } from '../documents';
import api, { route, type APIResponse } from '@forge/api';
import { z } from 'zod';
import type { AccessFailure } from '../contracts';

const reviewerContext = new AsyncLocalStorage<string>();

// This context is used only by product reads. Jira write clients never use it.
export function withReviewerReads<T>(accountId: string, run: () => Promise<T>) {
  return reviewerContext.run(accountId, run);
}

function reviewerClient() {
  const reviewer = reviewerContext.getStore();
  return reviewer ? api.asUser(reviewer) : api.asUser();
}

export const id = z.string().regex(/^[1-9]\d{0,19}$/);
const messages = {
  'invalid-input': 'Check the requested fields and try again.',
  'connection-required': 'Connect Confluence to SOWGuard on this Jira site.',
  missing: 'Configure SOWGuard in Jira project settings.',
  denied: 'Unable to verify. Check your access and app consent.',
  throttled: 'Unable to verify. Wait before retrying.',
  unavailable: 'Unable to verify. Retry the check.',
  conflict: 'Reload and preview the latest inputs again.',
  'purge-required': 'Purge existing reviews before changing the mapping.',
};

class AccessError extends Error {
  constructor(readonly failure: AccessFailure) { super(failure.status); }
}

export function fail(status: AccessFailure['status'], retryAfterSeconds?: number): never {
  throw new AccessError({ status, message: messages[status], retryAfterSeconds });
}

export async function guarded<T>(read: () => Promise<T>) {
  try {
    return { status: 'ok' as const, ...await read() };
  } catch (error) {
    if (error instanceof UnsupportedInput) return { status: 'unavailable' as const, message: error.message };
    if (error instanceof AccessError) return error.failure;
    return { status: 'unavailable' as const, message: messages.unavailable };
  }
}

async function json(request: Promise<APIResponse>): Promise<unknown> {
  const response = await request;
  // A hidden item can also appear as a 404. Never disclose which occurred.
  if ([401, 403, 404].includes(response.status)) fail('denied');
  if (response.status === 429) {
    const value = response.headers.get('retry-after') ?? '';
    const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
    fail('throttled', Number.isFinite(seconds) ? Math.max(1, Math.ceil(seconds)) : 60);
  }
  if (response.status !== 200) fail('unavailable');
  return response.json();
}

export async function permission(project: string, issue?: string) {
  const name = issue ? 'EDIT_ISSUES' : 'ADMINISTER_PROJECTS';
  const path = issue
    ? route`/rest/api/3/mypermissions?issueId=${issue}&permissions=${name}`
    : route`/rest/api/3/mypermissions?projectId=${project}&permissions=${name}`;
  const result = z.object({
    permissions: z.record(z.string(), z.object({ havePermission: z.boolean() })),
  }).parse(await json(reviewerClient().requestJira(path)));
  if (!result.permissions[name]) fail('unavailable');
  if (!result.permissions[name].havePermission) fail('denied');
}

export async function getIssue(issueId: string) {
  const issue = z.object({
    id, key: z.string().min(1),
    fields: z.object({
      project: z.object({ id }), summary: z.string(),
      description: z.object({ type: z.literal('doc'), content: z.array(z.unknown()) }).passthrough().nullable(),
    }),
  }).parse(await json(reviewerClient().requestJira(
    route`/rest/api/3/issue/${issueId}?fields=project,summary,description`
  )));
  if (issue.id !== issueId) fail('denied');
  return issue;
}

export const linkedIssueLimit = 5;
export const capacitySeconds = z.int().nonnegative().max(366 * 24 * 60 * 60);
const releaseFields = z.object({
  timeestimate: capacitySeconds.nullable().optional(),
  updated: z.string().min(1).optional(),
  status: z.object({ statusCategory: z.object({ key: z.enum(['new', 'indeterminate', 'done']) }) }),
});
const link = z.object({
  type: z.object({ inward: z.string(), outward: z.string() }),
  inwardIssue: z.object({ id }).optional(),
  outwardIssue: z.object({ id }).optional(),
}).refine(value => !!value.inwardIssue !== !!value.outwardIssue);

function releaseFacts(fields: z.infer<typeof releaseFields>) {
  return { done: fields.status.statusCategory.key === 'done', remainingSeconds: fields.timeestimate ?? null };
}

function linkedText(summary: string | undefined, description: unknown) {
  try {
    if (!summary || description === undefined) return { excerpts: [], evidenceOmitted: true };
    const lines = parseJira({ summary, description });
    const excerpts = lines.slice(0, 6).filter(line => line.text.length <= 320)
      .map(({ field, text }) => ({ field, text }));
    return { excerpts, evidenceOmitted: excerpts.length !== lines.length ||
      lines.some(line => line.links.length > 0) };
  } catch (error) {
    if (!(error instanceof UnsupportedInput)) throw error;
    return { excerpts: [], evidenceOmitted: true };
  }
}

// Inspect one level of links as the caller. Embedded link fields are only locators.
export async function readLinkedRelease(issueId: string, projectId: string) {
  const root = z.object({
    id, fields: releaseFields.extend({ project: z.object({ id }), issuelinks: z.array(z.unknown()) }),
  }).parse(await json(reviewerClient().requestJira(
    route`/rest/api/3/issue/${issueId}?fields=project,status,timeestimate,updated,issuelinks`
  )));
  if (root.id !== issueId || root.fields.project.id !== projectId) fail('denied');
  const inspected = root.fields.issuelinks.slice(0, linkedIssueLimit);
  const candidates = new Map<string, boolean>();
  let partial = inspected.length < root.fields.issuelinks.length;
  for (const entry of inspected) {
    const parsed = link.safeParse(entry);
    if (!parsed.success) {
      partial = true;
      continue;
    }
    const { inwardIssue, outwardIssue, type } = parsed.data;
    const linkedId = inwardIssue?.id ?? outwardIssue!.id;
    if (linkedId === issueId) continue;
    const blocks = !!inwardIssue && type.inward === 'is blocked by' && type.outward === 'blocks';
    candidates.set(linkedId, blocks || candidates.get(linkedId) === true);
  }
  const results = await Promise.all([...candidates].map(async ([linkedId, blocks]) => {
    const result = await guarded(async () => {
      const linked = z.object({ id, key: z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9]\d*$/),
        fields: releaseFields.extend({ project: z.object({ id }),
          summary: z.string().optional(), description: z.unknown(),
        }),
      }).parse(await json(reviewerClient().requestJira(
        route`/rest/api/3/issue/${linkedId}?fields=project,status,timeestimate,updated,summary,description`
      )));
      if (linked.id !== linkedId || linked.fields.project.id !== projectId) fail('denied');
      return { id: linked.id, updated: linked.fields.updated, key: linked.key, blocks, ...releaseFacts(linked.fields),
        ...linkedText(linked.fields.summary, linked.fields.description) };
    });
    return result.status === 'ok' ? result : undefined;
  }));
  return {
    target: { ...releaseFacts(root.fields), updated: root.fields.updated },
    linked: results.filter(result => result !== undefined),
    partial: partial || results.some(result => !result),
  };
}

export async function jiraOrigin() {
  const info = z.object({ baseUrl: z.url() }).parse(
    await json(reviewerClient().requestJira(route`/rest/api/3/serverInfo`))
  );
  const url = new URL(info.baseUrl);
  if (url.protocol !== 'https:') fail('connection-required');
  return url.origin;
}

export async function resolvePageId(input: string, expectedOrigin?: string) {
  if (id.safeParse(input).success) return input;
  if (!URL.canParse(input)) fail('invalid-input');
  const url = new URL(input);
  const pageId = /^\/wiki\/spaces\/[^/]+\/pages\/([1-9]\d{0,19})(?:\/[^/]*)?$/.exec(url.pathname)?.[1];
  if (!pageId || url.protocol !== 'https:' || url.username || url.password) fail('invalid-input');
  if (url.origin !== (expectedOrigin ?? await jiraOrigin())) fail('invalid-input');
  return pageId;
}

export async function readPage(pageId: string, expectedOrigin: string | undefined, version?: number) {
  const path = version === undefined
    ? route`/wiki/api/v2/pages/${pageId}?body-format=storage`
    : route`/wiki/api/v2/pages/${pageId}?body-format=storage&version=${version}`;
  const response = await json(reviewerClient().requestConfluence(path));
  if (expectedOrigin !== undefined) {
    const links = z.object({ _links: z.object({ base: z.url() }) }).safeParse(response);
    if (!links.success) fail('connection-required');
    const wiki = new URL(links.data._links.base);
    if (wiki.protocol !== 'https:' || wiki.origin !== expectedOrigin) fail('connection-required');
  }
  const page = z.object({
    id, title: z.string().min(1), status: z.enum(['current', 'historical']),
    version: z.object({ number: z.int().positive() }),
    body: z.object({ storage: z.object({ representation: z.literal('storage'), value: z.string() }) }),
  }).parse(response);
  if (page.id !== pageId || (version === undefined
    ? page.status !== 'current' : page.version.number !== version)) fail('unavailable');
  return page;
}
