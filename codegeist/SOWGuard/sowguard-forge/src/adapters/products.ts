import { UnsupportedInput } from '../documents';
import api, { route, type APIResponse } from '@forge/api';
import { z } from 'zod';
import type { AccessFailure } from '../contracts';

export const id = z.string().regex(/^[1-9]\d{0,19}$/);
const messages = {
  'invalid-input': 'Check the project and use a same-site page URL or numeric ID.',
  'connection-required': 'Connect Confluence to SOWGuard on this Jira site.',
  missing: 'Configure SOWGuard in Jira project settings.',
  denied: 'Unable to verify. Check your access and app consent.',
  throttled: 'Unable to verify. Wait before retrying.',
  unavailable: 'Unable to verify. Retry the check.',
  conflict: 'Reload settings and preview the page again.',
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
  }).parse(await json(api.asUser().requestJira(path)));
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
  }).parse(await json(api.asUser().requestJira(
    route`/rest/api/3/issue/${issueId}?fields=project,summary,description`
  )));
  if (issue.id !== issueId) fail('denied');
  return issue;
}

export async function resolvePageId(input: string) {
  if (id.safeParse(input).success) return input;
  if (!URL.canParse(input)) fail('invalid-input');
  const url = new URL(input);
  const pageId = /^\/wiki\/spaces\/[^/]+\/pages\/([1-9]\d{0,19})(?:\/[^/]*)?$/.exec(url.pathname)?.[1];
  if (!pageId || url.protocol !== 'https:' || url.username || url.password) fail('invalid-input');
  const info = z.object({ baseUrl: z.url() }).parse(
    await json(api.asUser().requestJira(route`/rest/api/3/serverInfo`))
  );
  if (url.origin !== new URL(info.baseUrl).origin) fail('invalid-input');
  return pageId;
}

export async function readPage(pageId: string, version?: number) {
  const path = version === undefined
    ? route`/wiki/api/v2/pages/${pageId}?body-format=storage`
    : route`/wiki/api/v2/pages/${pageId}?body-format=storage&version=${version}`;
  const page = z.object({
    id, title: z.string().min(1), status: z.enum(['current', 'historical']),
    version: z.object({ number: z.int().positive() }),
    body: z.object({ storage: z.object({ representation: z.literal('storage'), value: z.string() }) }),
  }).parse(await json(api.asUser().requestConfluence(path)));
  if (page.id !== pageId || (version === undefined
    ? page.status !== 'current' : page.version.number !== version)) fail('unavailable');
  return page;
}
