import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { fail, guarded, id, readLinkedRelease } from './adapters/products';
import { clauseId, getRepairDraft, writeRepairDraft } from './adapters/review-store';
import { actionReconciliation, proposalInput, readReconciliation, targetEvidence } from './assistant';
import { evaluateRepairCapacity, repairCandidate, repairPlan } from './repair-capacity';

const evidenceId = z.string().regex(/^[a-f0-9]{64}$/);
const candidate = repairCandidate.extend({
  operation: z.enum(['revise-criterion', 'create-qa-follow-up', 'link-existing-work']),
  clauseIds: z.array(clauseId).min(1).max(3),
  targetEvidenceId: evidenceId.optional(),
  wording: z.string().trim().min(1).max(240),
});
const proposal = repairPlan.extend({ candidates: z.array(candidate).min(1).max(8) });
const stageInput = proposalInput.extend({ proposal: z.string().min(1).max(8192) });
const loadInput = z.strictObject({ issueId: id });
const editInput = loadInput.extend({ token: z.uuid(), proposal });
const record = z.strictObject({
  token: z.uuid(),
  data: z.strictObject({ reference: evidenceId, anchorEvidenceId: evidenceId, expiresAt: z.int().positive(), proposal }),
});
type Draft = z.infer<typeof record>;
export type RepairProposal = z.infer<typeof proposal>;
export type RepairEdit = z.infer<typeof editInput>;
const lifetimeMillis = 30 * 60 * 1000;

async function freshEvidence(reconciliation: Awaited<ReturnType<typeof readReconciliation>>) {
  const { inspection, reference, review, inputs } = reconciliation;
  if (!reference || !review || inspection.comparison.status === 'Awaiting first review') fail('conflict');
  const release = await readLinkedRelease(inspection.issueId, inputs.config.projectId);
  const targets = targetEvidence(reference, release, inspection.issueKey);
  const anchor = targets.find(target => target.kind === 'anchor');
  if (!anchor) fail('conflict');
  return {
    config: inputs.config, review, reference, anchorEvidenceId: anchor.evidenceId,
    issueKey: inspection.issueKey, version: inspection.version, targets,
    clauses: inspection.comparison.clauses.map(({ id, changed }) => ({ id, changed })),
    partial: release.partial || targets.length < release.linked.length + 1,
  };
}

type Evidence = Awaited<ReturnType<typeof freshEvidence>>;

function validateProposal(plan: RepairProposal, evidence: Evidence) {
  const operations = new Set<string>();
  const required = new Set<string>();
  for (const item of plan.candidates) {
    if (new Set(item.dependsOn).size !== item.dependsOn.length ||
        new Set(item.clauseIds).size !== item.clauseIds.length ||
        item.clauseIds.some(id => !evidence.clauses.some(clause => clause.id === id))) fail('invalid-input');
    const target = evidence.targets.find(target => target.evidenceId === item.targetEvidenceId);
    if (item.operation === 'create-qa-follow-up') {
      if (item.targetEvidenceId) fail('invalid-input');
    } else if (!target || (item.operation === 'revise-criterion' ? target.done : target.kind !== 'linked')) {
      fail('invalid-input');
    }
    const operation = JSON.stringify([item.operation, item.targetEvidenceId ?? [...item.clauseIds].sort()]);
    if (operations.has(operation)) fail('invalid-input');
    operations.add(operation);
    if (item.required) for (const id of item.clauseIds) required.add(id);
  }
  if (evidence.clauses.some(clause => clause.changed && !required.has(clause.id))) fail('invalid-input');
  const result = evaluateRepairCapacity(plan);
  if (result.outcome === 'invalid-candidates' || result.outcome === 'invalid-dependencies') fail('invalid-input');
  return result;
}

async function stored(evidence: Evidence) {
  const row = await getRepairDraft(evidence.config, evidence.review.issueId);
  return row === undefined ? undefined : record.parse(row);
}

function matches(draft: Draft, evidence: Evidence) {
  const { data } = draft;
  return data.expiresAt > Date.now() && Date.parse(evidence.review.expiresAt) > Date.now() &&
    data.reference === evidence.reference && data.anchorEvidenceId === evidence.anchorEvidenceId &&
    data.proposal.candidates.every(item => !item.targetEvidenceId ||
      evidence.targets.some(target => target.evidenceId === item.targetEvidenceId));
}

function present(draft: Draft, evidence: Evidence) {
  const { proposal, expiresAt } = draft.data;
  return { token: draft.token, proposal, expiresAt, version: evidence.version,
    clauses: evidence.clauses, targets: evidence.targets.map(({ issueId: _issueId, ...target }) => target), partial: evidence.partial,
    evaluation: validateProposal(proposal, evidence) };
}

async function write(evidence: Evidence, before: Draft | undefined, proposal: RepairProposal, expiresAt: number) {
  const draft = { token: randomUUID(), data: {
    reference: evidence.reference, anchorEvidenceId: evidence.anchorEvidenceId, expiresAt, proposal,
  } };
  const ttlSeconds = Math.ceil((expiresAt - Date.now()) / 1000);
  if (expiresAt <= Date.now()) fail('conflict');
  await writeRepairDraft(evidence.config, evidence.review, before?.token, draft, ttlSeconds);
  return draft;
}

export async function stageRepairDraft(payload: unknown, context: unknown) {
  const result = await guarded(async () => {
    const input = stageInput.parse(payload);
    const plan = proposal.parse(JSON.parse(input.proposal));
    const reconciliation = await actionReconciliation(input, context);
    if (reconciliation.reference !== input.evidenceReference) fail('conflict');
    const evidence = await freshEvidence(reconciliation);
    validateProposal(plan, evidence);
    const before = await stored(evidence);
    const active = before && matches(before, evidence);
    if (active && JSON.stringify(before.data.proposal) !== JSON.stringify(plan)) fail('conflict');
    const draft = active ? before : await write(evidence, before, plan,
      Math.min(Date.now() + lifetimeMillis, Date.parse(evidence.review.expiresAt)));
    return { issueKey: evidence.issueKey, expiresAt: draft.data.expiresAt,
      reviewPath: `/browse/${encodeURIComponent(evidence.issueKey)}`, panel: 'SOWGuard' };
  });
  return result.status === 'ok' ? result : { status: 'unavailable' as const };
}

export function loadRepairDraft(context: unknown, payload: unknown) {
  return guarded(async () => {
    const { issueId } = loadInput.parse(payload);
    const evidence = await freshEvidence(await readReconciliation(context, issueId));
    const draft = await stored(evidence);
    if (!draft) return { draft: null };
    if (!matches(draft, evidence)) fail('conflict');
    return { draft: present(draft, evidence) };
  });
}

export function saveRepairDraft(context: unknown, payload: unknown) {
  return guarded(async () => {
    const input = editInput.safeParse(payload);
    if (!input.success) fail('invalid-input');
    const { issueId, token, proposal } = input.data;
    const evidence = await freshEvidence(await readReconciliation(context, issueId));
    const before = await stored(evidence);
    if (!before || before.token !== token || !matches(before, evidence)) fail('conflict');
    validateProposal(proposal, evidence);
    return { draft: present(await write(evidence, before, proposal, before.data.expiresAt), evidence) };
  });
}
