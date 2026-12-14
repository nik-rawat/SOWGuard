import { parseDocument, DomUtils } from 'htmlparser2';
import { z } from 'zod';
import { configFor, saveMapping } from './adapters/config';
import { fail, getIssue, guarded, id, permission, readPage, resolvePageId } from './adapters/products';

const pageInput = z.strictObject({ page: z.string().trim().min(1).max(2048) });
const saveInput = pageInput.extend({
  makeMeReviewer: z.literal(true), version: z.int().positive(), revision: z.int().nonnegative(),
});
const issueInput = z.strictObject({ issueId: id });

function caller(context: unknown) {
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
  if (!installation?.contexts.some(c => String(c) === `ari:cloud:confluence::site/${cloudId}`)) {
    fail('connection-required');
  }
  return { accountId, projectId: extension.project.id, issueId: extension.issue?.id };
}

async function setup(context: unknown, input: string) {
  const user = caller(context);
  await permission(user.projectId);
  const page = await readPage(await resolvePageId(input));
  return { ...user, page };
}

export function previewSource(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = pageInput.safeParse(payload);
    if (!input.success) fail('invalid-input');
    const { projectId, page } = await setup(context, input.data.page);
    const config = await configFor(projectId);
    // Setup hint only. Approval requires the comparison engine's full validation.
    const doc = parseDocument(page.body.storage.value, { xmlMode: true });
    const clauseIds = DomUtils.getElementsByTagName('p', doc.children)
      .flatMap(p => /^\s*([A-Z][A-Z0-9]*-[0-9]+)\s*\|/.exec(DomUtils.textContent(p))?.[1] ?? []);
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
  const page = await readPage(config.pageId);
  return { config, issue, page };
}

export function inspectIssue(context: unknown, payload: unknown) {
  return guarded(async () => {
    const { issue, page } = await authorizedInputs(context, payload);
    return { issueId: issue.id, version: page.version.number };
  });
}
