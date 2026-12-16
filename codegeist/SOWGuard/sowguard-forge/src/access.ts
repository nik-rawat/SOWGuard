import { getAppContext } from '@forge/api';
import { setupIds } from './documents';
import { z } from 'zod';
import { configFor, saveMapping } from './adapters/config';
import { fail, getIssue, guarded, id, jiraOrigin, permission, readPage, resolvePageId } from './adapters/products';

const pageInput = z.strictObject({ page: z.string().trim().min(1).max(2048) });
const saveInput = pageInput.extend({
  makeMeReviewer: z.literal(true), version: z.int().positive(), revision: z.int().nonnegative(),
});
const issueInput = z.strictObject({ issueId: id });

function caller(context: unknown, requireConnection = true) {
  const parsed = z.object({
    accountId: z.string().trim().min(1),
    cloudId: z.string().min(1),
    installContext: z.string(),
    extension: z.object({ project: z.object({ id }), issue: z.object({ id }).optional() }),
    installation: z.object({ contexts: z.array(z.unknown()) }).optional(),
  }).safeParse(context);
  if (!parsed.success) fail('denied');
  const { accountId, extension, installation, cloudId, installContext } = parsed.data;
  if (installContext !== `ari:cloud:jira::site/${cloudId}`) fail('denied');
  let verifyOrigin = false;
  if (requireConnection) {
    // Prefer Forge's runtime ContextAri objects over serialized resolver metadata.
    const runtime = getAppContext().installation?.contexts;
    const contexts = runtime ?? installation?.contexts;
    const expected = `ari:cloud:confluence::site/${cloudId}`;
    if (!contexts?.some(c => String(c) === expected)) {
      // A Confluence installation may use a product-specific identifier.
      // Verify the origin returned by the scoped API before using any page.
      if (!runtime?.some(c => String(c).startsWith('ari:cloud:confluence:'))) fail('connection-required');
      verifyOrigin = true;
    }
  }
  return { verifyOrigin, accountId, installContext, projectId: extension.project.id, issueId: extension.issue?.id };
}

async function setup(context: unknown, input: string) {
  const user = caller(context);
  await permission(user.projectId);
  const expectedOrigin = user.verifyOrigin ? await jiraOrigin() : undefined;
  const page = await readPage(await resolvePageId(input, expectedOrigin), expectedOrigin);
  return { ...user, page };
}

export function previewSource(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = pageInput.safeParse(payload);
    if (!input.success) fail('invalid-input');
    const { projectId, page } = await setup(context, input.data.page);
    const config = await configFor(projectId);
    const clauseIds = setupIds(page.body.storage.value);
    return { pageId: page.id, title: page.title, version: page.version.number,
      clauseIds, revision: config?.revision ?? 0 };
  });
}

export function saveConfig(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = saveInput.safeParse(payload);
    if (!input.success) fail('invalid-input');
    const { projectId, accountId, page } = await setup(context, input.data.page);
    if (page.version.number !== input.data.version) fail('conflict');
    setupIds(page.body.storage.value);
    return saveMapping(projectId, page.id, accountId, input.data.revision);
  });
}

// Server-only. Re-run for every inspection and decision before reading history.
export async function authorizedInputs(context: unknown, payload: unknown) {
  const input = issueInput.safeParse(payload);
  if (!input.success) fail('invalid-input');
  const user = caller(context);
  if (user.issueId !== input.data.issueId) fail('denied');
  const issue = await getIssue(user.issueId);
  const projectId = issue.fields.project.id;
  if (projectId !== user.projectId) fail('denied');
  await permission(projectId, issue.id);
  const config = await configFor(projectId);
  if (!config) fail('missing');
  if (config.reviewer !== user.accountId) fail('denied');
  const expectedOrigin = user.verifyOrigin ? await jiraOrigin() : undefined;
  const page = await readPage(config.pageId, expectedOrigin);
  return { config, issue, page, expectedOrigin, installContext: user.installContext };
}

// Erasure never requires Confluence access or returns stored evidence.
export async function authorizePurge(context: unknown, issueId: string) {
  const user = caller(context, false);
  if (user.issueId !== issueId) fail('denied');
  const issue = await getIssue(issueId);
  if (issue.fields.project.id !== user.projectId) fail('denied');
  const config = await configFor(user.projectId);
  if (!config) fail('missing');
  await permission(user.projectId, config.reviewer === user.accountId ? issueId : undefined);
  return { config, actor: user.accountId };
}
