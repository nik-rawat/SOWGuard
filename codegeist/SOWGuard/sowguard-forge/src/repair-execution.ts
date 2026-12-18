import api, { route, type APIResponse } from '@forge/api';
import { Filter, FilterConditions as where, kvs } from '@forge/kvs';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { fail, guarded, id } from './adapters/products';
import { readReconciliation, reconciliationReference } from './assistant';
import { prepareRepairExecution } from './repair-drafts';

const executeInput = z.strictObject({ issueId: id, token: z.uuid(), confirmed: z.literal(true) });
const issueInput = z.strictObject({ issueId: id });
const entityName = 'repair-execution';
const outcome = z.object({
  id: z.string(), status: z.enum(['verified', 'needs-verification', 'failed', 'skipped']),
  issueKey: z.string().optional(),
});
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const qaRecovery = z.object({ operationId: z.string(), reference: hash, wordingHash: hash,
  linkTypeId: id, createdId: id.optional() });
const receiptSchema = z.object({
  token: z.uuid(), status: z.enum(['applying', 'verified', 'incomplete']),
  results: z.array(outcome),
  recoveryAfter: z.iso.datetime().optional(),
  approved: z.object({ caller: hash, operationIds: z.array(z.string()).max(8),
    qa: qaRecovery.optional() }).optional(),
});
type Receipt = z.infer<typeof receiptSchema>;
type Outcome = z.infer<typeof outcome>;
type Prepared = Awaited<ReturnType<typeof prepareRepairExecution>>;
type Candidate = Prepared['draft']['data']['proposal']['candidates'][number];
type Reconciliation = Awaited<ReturnType<typeof readReconciliation>>;

// UI resolvers have a 25-second Forge runtime limit. Allow the owner to exit before recovery.
const recoveryDelay = 30_000;
const recoveryDeadline = () => new Date(Date.now() + recoveryDelay).toISOString();
const unlocked = new Date(0).toISOString();
const callerBinding = ({ inputs }: Reconciliation) =>
  digest(JSON.stringify([inputs.installContext, inputs.config.generation, inputs.config.reviewer]));
const qaMarker = (token: string, operationId: string) => 'sowguard-' + digest(`${token}/${operationId}`).slice(0, 28);

async function value(response: APIResponse) {
  if (!response.ok) throw new Error('Jira read failed');
  return response.json() as Promise<unknown>;
}

const jiraKey = z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9]\d*$/);
const createdIssue = z.object({ id, key: jiraKey });

async function findCreatedQA(project: string, marker: string) {
  const jql = `project = ${project} AND labels = "${marker}"`;
  const found = z.object({ issues: z.array(createdIssue), isLast: z.literal(true) }).parse(
    await value(await api.asUser().requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=2&fields=key`)));
  if (found.issues.length !== 1) throw new Error('QA creation could not be verified');
  return found.issues[0]!;
}

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const document = (...content: unknown[]) => ({ type: 'doc' as const, version: 1, content });
const issueRecord = z.object({
  id, key: jiraKey,
  fields: z.object({
    project: z.object({ id }), updated: z.string(), status: z.object({ statusCategory: z.object({ key: z.string() }) }),
    description: z.object({ type: z.literal('doc'), version: z.literal(1), content: z.array(z.unknown()) }).passthrough().nullable(),
    issuelinks: z.array(z.object({ type: z.object({ id }), inwardIssue: z.object({ id }).optional(),
      outwardIssue: z.object({ id }).optional() })),
  }),
});

async function issueFor(issueId: string, projectId: string) {
  const issue = issueRecord.parse(await value(await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueId}?fields=project,updated,status,description,issuelinks`,
  )));
  if (issue.id !== issueId || issue.fields.project.id !== projectId) throw new Error('Issue changed projects');
  return issue;
}

async function verifiedQA(issueId: string, project: string, reviewer: string, marker: string, wordingHash: string) {
  const task = z.object({ id, key: jiraKey, fields: z.object({
    project: z.object({ id }), creator: z.object({ accountId: z.string() }), labels: z.array(z.string()),
    description: z.object({ type: z.literal('doc'), version: z.literal(1), content: z.tuple([
      z.object({ type: z.literal('paragraph'), content: z.tuple([z.object({ type: z.literal('text'), text: z.string() })]) }),
    ]) }),
  }) }).parse(await value(await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueId}?fields=project,creator,labels,description`,
  )));
  if (task.id !== issueId || task.fields.project.id !== project || task.fields.creator.accountId !== reviewer ||
      !task.fields.labels.includes(marker) ||
      digest(task.fields.description.content[0].content[0].text) !== wordingHash) fail('conflict');
  return task;
}

async function canLink(issueId: string) {
  const result = z.object({ permissions: z.object({ LINK_ISSUES: z.object({ havePermission: z.boolean() }) }) })
    .parse(await value(await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueId=${issueId}&permissions=LINK_ISSUES`)));
  if (!result.permissions.LINK_ISSUES.havePermission) fail('denied');
}

async function linkType() {
  const types = z.object({ issueLinkTypes: z.array(z.object({ id, name: z.string() })) }).parse(
    await value(await api.asUser().requestJira(route`/rest/api/3/issueLinkType`)));
  const matches = types.issueLinkTypes.filter(type => type.name === 'Relates');
  if (matches.length !== 1) throw new Error('The Jira Relates link type is unavailable');
  return matches[0]!.id;
}

async function qaType(projectId: string) {
  const metadata = z.object({ issueTypes: z.array(z.object({ id, name: z.string(), subtask: z.boolean() })) }).parse(
    await value(await api.asUser().requestJira(route`/rest/api/3/issuetype/project?projectId=${projectId}`)).then(issueTypes => ({ issueTypes })));
  const matches = metadata.issueTypes.filter(type => type.name === 'Task' && !type.subtask);
  if (matches.length !== 1) throw new Error('A standard Jira Task type is unavailable');
  return matches[0]!.id;
}

function body(input: unknown) {
  return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) };
}

function isLinked(issue: z.infer<typeof issueRecord>, otherId: string, typeId: string) {
  return issue.fields.issuelinks.some(link => link.type.id === typeId &&
    (link.inwardIssue?.id === otherId || link.outwardIssue?.id === otherId));
}

async function ensureLink(anchor: string, target: string, project: string, typeId: string) {
  if (isLinked(await issueFor(anchor, project), target, typeId)) return;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await api.asUser().requestJira(route`/rest/api/3/issueLink`, {
        method: 'POST', ...body({ type: { id: typeId }, inwardIssue: { id: anchor }, outwardIssue: { id: target } }),
      });
    } catch {
      // Jira treats a repeated link as success. Read it back before a second attempt.
    }
    if (isLinked(await issueFor(anchor, project), target, typeId)) return;
  }
  throw new Error('Link unverified');
}

function order(candidates: Candidate[], included: readonly string[]) {
  const pending = candidates.filter(item => included.includes(item.id));
  const chosen: Candidate[] = [];
  while (pending.length) {
    const index = pending.findIndex(item => item.dependsOn.every(dep => chosen.some(done => done.id === dep)));
    if (index < 0) fail('conflict');
    chosen.push(pending.splice(index, 1)[0]!);
  }
  return chosen;
}

function storageKey(project: string, issueId: string, generation: string, revision: number) {
  return `execution:${project}:${issueId}:${generation}:${revision}`;
}

async function receipt(key: string) {
  const raw = await kvs.entity<unknown>(entityName).get(key);
  return raw === undefined ? null : receiptSchema.parse(raw);
}

function saveReceipt(key: string, value: Receipt) {
  return kvs.transact().set(key, value, {
    entityName, conditions: new Filter<Receipt>().and('token', where.equalTo(value.token)),
  }, { ttl: { unit: 'DAYS', value: 30 } }).execute();
}

function pendingQA(value: Receipt) {
  const qa = value.approved?.qa;
  if (qa && value.status !== 'verified' && value.results.some(item =>
    item.id === qa.operationId && item.status === 'needs-verification')) return qa;
}

async function visibleReceipt(project: string, value: Receipt) {
  const keys = [...new Set(value.results.flatMap(item => item.issueKey ? [item.issueKey] : []))];
  const visible = new Set((await Promise.all(keys.map(async key => {
    try {
      const current = z.object({ key: jiraKey, fields: z.object({ project: z.object({ id }) }) }).parse(
        await globalIssueProject(key));
      if (current.key === key && current.fields.project.id === project) return key;
    } catch {
      // Keep the operation status while withholding an issue the reviewer can no longer read.
    }
    return undefined;
  }))).filter(key => key !== undefined));
  const canRecoverQA = !!pendingQA(value);
  return { token: value.token, status: value.status, canRecoverQA,
    ...(canRecoverQA && value.recoveryAfter ? { eligibleAt: value.recoveryAfter } : {}),
    results: value.results.map(item => item.issueKey && !visible.has(item.issueKey)
    ? { id: item.id, status: item.status } : item) };
}

async function globalIssueProject(key: string) {
  return value(await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=project`));
}

export function readRepairReceipt(context: unknown, payload: unknown) {
  return guarded(async () => {
    const { issueId } = issueInput.parse(payload);
    const reconciliation = await readReconciliation(context, issueId);
    const { inputs, review } = reconciliation;
    const project = inputs.config.projectId;
    const prior = review ? await receipt(storageKey(project, issueId, review.generation, review.revision)) : null;
    if (prior?.approved && prior.approved.caller !== callerBinding(reconciliation)) fail('denied');
    return { receipt: prior ? await visibleReceipt(project, prior) : null };
  });
}

export function recoverRepairLink(context: unknown, payload: unknown) {
  return guarded(async () => {
    const { issueId, token } = executeInput.parse(payload);
    const current = await readReconciliation(context, issueId);
    const { inputs, review, reference } = current;
    if (!review || !reference) fail('conflict');
    const project = inputs.config.projectId;
    const key = storageKey(project, issueId, review.generation, review.revision);
    const prior = await receipt(key);
    if (!prior?.approved || prior.token !== token) fail('conflict');
    if (prior.approved.caller !== callerBinding(current)) fail('denied');
    const qa = pendingQA(prior);
    if (!qa || prior.recoveryAfter === undefined || Date.parse(prior.recoveryAfter) > Date.now())
      return { receipt: await visibleReceipt(project, prior) };
    if (qa.reference !== reference) fail('conflict');

    const marker = qaMarker(token, qa.operationId);
    const createdId = qa.createdId ?? (await findCreatedQA(project, marker)).id;
    const task = await verifiedQA(createdId, project, inputs.config.reviewer, marker, qa.wordingHash);
    const anchor = await issueFor(issueId, project);
    const alreadyLinked = isLinked(anchor, task.id, qa.linkTypeId);
    if (!alreadyLinked) {
      if (await linkType() !== qa.linkTypeId) fail('conflict');
      await canLink(task.id);
    }
    const locked = { ...prior, recoveryAfter: recoveryDeadline() };
    try {
      await kvs.transact().check(project, { entityName: 'project-config',
        conditions: new Filter<{ generation: string }>().and('generation', where.equalTo(inputs.config.generation)) })
        .check(`${project}:${issueId}`, { entityName: 'issue-review', conditions: new Filter<{ generation: string; revision: number }>()
          .and('generation', where.equalTo(review.generation)).and('revision', where.equalTo(review.revision)) })
        .set(key, locked, { entityName, conditions: new Filter<Receipt>().and('token', where.equalTo(token))
          .and('status', where.equalTo(prior.status)).and('recoveryAfter', where.equalTo(prior.recoveryAfter)) },
        { ttl: { unit: 'DAYS', value: 30 } }).execute();
    } catch {
      fail('conflict');
    }

    let verified = alreadyLinked;
    try {
      if (!verified) {
        await ensureLink(issueId, task.id, project, qa.linkTypeId);
        verified = true;
      }
    } catch {
      // Keep the original creation claim and allow another check of the same link.
    }
    const results = prior.approved.operationIds.map(operationId => operationId === qa.operationId
      ? { id: operationId, status: verified ? 'verified' as const : 'needs-verification' as const, issueKey: task.key }
      : prior.results.find(item => item.id === operationId) ?? { id: operationId, status: 'skipped' as const });
    const final: Receipt = { ...locked, recoveryAfter: unlocked, results,
      approved: { ...prior.approved, qa: { ...qa, createdId: task.id } },
      status: results.every(item => item.status === 'verified') ? 'verified' : 'incomplete' };
    await saveReceipt(key, final);
    return { receipt: await visibleReceipt(project, final) };
  });
}

export function executeRepairOperations(context: unknown, payload: unknown) {
  return guarded(async () => {
    const { issueId, token } = executeInput.parse(payload);
    const reconciliation = await readReconciliation(context, issueId);
    const { review, inputs } = reconciliation;
    if (!review) fail('conflict');
    const project = inputs.config.projectId;
    const key = storageKey(project, issueId, review.generation, review.revision);
    const existing = await receipt(key);
    if (existing) {
      if (existing.token !== token) fail('conflict');
      if (existing.approved && existing.approved.caller !== callerBinding(reconciliation)) fail('denied');
      return { receipt: await visibleReceipt(project, existing) };
    }

    const { evidence, draft, evaluation } = await prepareRepairExecution(context, issueId, token);
    if (evaluation.outcome !== 'required-fits' && evaluation.outcome !== 'capacity-unverified') fail('conflict');
    if (review.generation !== evidence.review.generation || review.revision !== evidence.review.revision ||
        reconciliation.reference !== evidence.reference) fail('conflict');
    const operations = order(draft.data.proposal.candidates, evaluation.included);
    const selectedType = operations.some(item => item.operation === 'create-qa-follow-up') ? await qaType(project) : undefined;
    const selectedLink = operations.some(item => item.operation !== 'revise-criterion') ? await linkType() : undefined;
    const targets = new Map<string, Awaited<ReturnType<typeof issueFor>>>();
    for (const item of operations) {
      if (!item.targetEvidenceId) continue;
      const target = evidence.targets.find(target => target.evidenceId === item.targetEvidenceId);
      if (!target) fail('conflict');
      const current = await issueFor(target.kind === 'anchor' ? issueId : id.parse(target.issueId), project);
      const expected = target.kind === 'anchor' ? evidence.release.target.updated
        : evidence.release.linked.find(link => link.id === current.id)?.updated;
      if (current.fields.updated !== expected ||
          (item.operation === 'revise-criterion' && current.fields.status.statusCategory.key === 'done')) fail('conflict');
      targets.set(item.id, current);
    }
    await prepareRepairExecution(context, issueId, token);
    const approved: NonNullable<Receipt['approved']> = { caller: callerBinding(reconciliation), operationIds: operations.map(item => item.id) };
    const initial: Receipt = { token, status: 'applying', results: [], recoveryAfter: recoveryDeadline(), approved };
    try {
      await kvs.transact().check(project, { entityName: 'project-config',
        conditions: new Filter<{ generation: string }>().and('generation', where.equalTo(evidence.config.generation)) })
        .check(`${project}:${issueId}`, { entityName: 'issue-review', conditions: new Filter<{ generation: string; revision: number }>()
          .and('generation', where.equalTo(review.generation)).and('revision', where.equalTo(review.revision)) })
        .check(`draft:${project}:${issueId}`, { entityName: 'repair-draft',
          conditions: new Filter<{ token: string }>().and('token', where.equalTo(token)) })
        .set(key, initial, { entityName, conditions: new Filter<Receipt>().and('token', where.notExists()) },
          { ttl: { unit: 'DAYS', value: 30 } }).execute();
    } catch {
      const claimed = await receipt(key);
      if (claimed?.token === token) return { receipt: await visibleReceipt(project, claimed) };
      fail('conflict');
    }

    const results: Outcome[] = [];
    const progress = (results: Outcome[]): Receipt => ({ ...initial, results });
    let expectedAnchor = inputs.issue;
    let halt = false;
    for (const item of operations) {
      let issueKey: string | undefined;
      let sent = false;
      try {
        if (halt) {
          results.push({ id: item.id, status: 'skipped' });
          continue;
        }
        if (Date.now() >= draft.data.expiresAt) throw new Error('Proposal expired');
        approved.qa = item.operation === 'create-qa-follow-up'
          ? { operationId: item.id, wordingHash: digest(item.wording), linkTypeId: selectedLink!,
            reference: reconciliationReference({ ...inputs, issue: expectedAnchor }, reconciliation.inspection, review) } : undefined;
        await saveReceipt(key, progress([
          ...results, { id: item.id, status: 'needs-verification' },
        ]));
        if (item.operation === 'create-qa-follow-up') {
          const marker = qaMarker(token, item.id);
          sent = true;
          const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
            method: 'POST', ...body({ fields: { project: { id: project }, issuetype: { id: selectedType },
              summary: `QA follow-up for ${evidence.issueKey}`, description: document(paragraph(item.wording)),
              labels: [marker] } }),
          }).catch(() => undefined);
          if (response && response.status >= 400 && response.status < 500 && response.status !== 408) {
            sent = false;
            throw new Error('Jira rejected QA creation');
          }
          // Search can lag a write. An empty or ambiguous result never justifies another POST.
          const created = response?.ok
            ? createdIssue.parse(await value(response))
            : await findCreatedQA(project, marker);
          // Retain a successful create's ID even if a subsequent read fails. A search hit needs separate proof.
          if (response?.ok) approved.qa!.createdId = created.id;
          const qa = await verifiedQA(created.id, project, inputs.config.reviewer, marker, approved.qa!.wordingHash);
          issueKey = qa.key;
          approved.qa!.createdId = qa.id;
          await saveReceipt(key, progress([
            ...results, { id: item.id, status: 'needs-verification', issueKey },
          ]));
          await ensureLink(issueId, qa.id, project, selectedLink!);
        } else {
          const target = targets.get(item.id)!;
          issueKey = target.key;
          if (item.operation === 'link-existing-work') {
            await issueFor(target.id, project);
            sent = true;
            await ensureLink(issueId, target.id, project, selectedLink!);
          } else {
            const latest = await issueFor(target.id, project);
            if (latest.fields.updated !== target.fields.updated || latest.fields.status.statusCategory.key === 'done')
              throw new Error('Target changed');
            const block = paragraph(`Acceptance criterion: ${item.wording}`);
            const description = latest.fields.description ?? document();
            const updatedDescription = { ...description, content: [...description.content, block] };
            if (!description.content.some(node => JSON.stringify(node) === JSON.stringify(block))) {
              sent = true;
              try {
                await api.asUser().requestJira(route`/rest/api/3/issue/${target.id}`, {
                  method: 'PUT', ...body({ fields: { description: updatedDescription } }),
                });
              } catch {
                // Read back the exact criterion after a lost write response.
              }
            }
            const verified = await issueFor(target.id, project);
            if (!verified.fields.description?.content.some(node => JSON.stringify(node) === JSON.stringify(block)))
              throw new Error('Criterion unverified');
            if (target.id === issueId) {
              const original = expectedAnchor.fields.description ?? document();
              if (!original.content.some(node => JSON.stringify(node) === JSON.stringify(block))) {
                expectedAnchor = { ...expectedAnchor, fields: { ...expectedAnchor.fields,
                  description: { ...original, content: [...original.content, block] } } };
              }
            }
          }
        }
        results.push({ id: item.id, status: 'verified', issueKey });
      } catch {
        results.push({ id: item.id, status: sent ? 'needs-verification' : 'failed', issueKey });
        halt = true;
      }
      if (!halt && results.length < operations.length) await saveReceipt(key, progress(results));
    }
    const final: Receipt = { ...initial, recoveryAfter: unlocked, status: halt ? 'incomplete' : 'verified', results };
    await saveReceipt(key, final);
    return { receipt: await visibleReceipt(project, final) };
  });
}
