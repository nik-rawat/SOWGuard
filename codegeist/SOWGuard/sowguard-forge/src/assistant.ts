import { createHash } from 'node:crypto';
import { z } from 'zod';
import { authorizedInputs } from './access';
import { capacitySeconds, fail, guarded, id, linkedIssueLimit, readLinkedRelease } from './adapters/products';
import { inputDigest, snapshot } from './comparison';
import { inspectWithReview } from './decisions';
import { evaluateRepairCapacity, repairPlan } from './repair-capacity';

const locator = z.union([id, z.int().positive().transform(String)]);
const issueContext = z.object({
  issueId: id,
  context: z.object({
    accountId: z.string().optional(), cloudId: z.string().optional(),
    jira: z.object({ resourceType: z.literal('issue'), issueId: locator, projectId: locator }),
  }),
});
const evidenceInput = issueContext.extend({ capacitySeconds: capacitySeconds.optional() });
export const proposalInput = issueContext.extend({
  evidenceReference: z.string().regex(/^[0-9a-f]{64}$/),
  proposal: z.string().min(1).max(4096),
});
const invocation = z.object({
  principal: z.object({ accountId: z.string().trim().min(1) }),
  installContext: z.string().regex(/^ari:cloud:jira::site\/[A-Za-z0-9-]+$/),
});

type LinkedRelease = Awaited<ReturnType<typeof readLinkedRelease>>;
type Release = Pick<LinkedRelease, 'partial'> & {
  target: Pick<LinkedRelease['target'], 'done' | 'remainingSeconds'>;
  linked: Pick<LinkedRelease['linked'][number], 'key' | 'blocks' | 'done' | 'remainingSeconds'>[];
};

// Estimates and readiness only cover the target and visible, directly linked blockers.
export function evaluateDirectBlockers(release: Release, availableSeconds?: number) {
  const openBlockers = release.linked.filter(linked => linked.blocks && !linked.done);
  const work = release.target.done ? openBlockers : [release.target, ...openBlockers];
  const knownRemainingSeconds = work.reduce((total, item) => total + (item.remainingSeconds ?? 0), 0);
  const complete = !release.partial && work.every(item => item.remainingSeconds !== null);
  const capacity = availableSeconds === undefined ? 'unspecified'
    : knownRemainingSeconds > availableSeconds ? 'exceeds'
    : complete ? 'within-visible-estimates' : 'unknown';
  return {
    capacity, availableSeconds, knownRemainingSeconds, estimateComplete: complete,
    openBlockers: openBlockers.map(item => item.key),
    dependency: openBlockers.length ? 'blocked' : release.partial ? 'unknown' : 'no-visible-direct-blocker',
  };
}

const textLimit = 1200;
const diffLimit = 16;

export async function actionReconciliation(input: z.infer<typeof issueContext>, context: unknown) {
  const { principal, installContext } = invocation.parse(context);
  const cloudId = installContext.slice(installContext.lastIndexOf('/') + 1);
  const { accountId, cloudId: pageCloud, jira } = input.context;
  if (input.issueId !== jira.issueId || (accountId !== undefined && accountId !== principal.accountId) ||
      (pageCloud !== undefined && pageCloud !== cloudId)) fail('denied');

  return readReconciliation({
    accountId: principal.accountId, installContext, cloudId,
    extension: { issue: { id: jira.issueId }, project: { id: jira.projectId } },
  }, input.issueId);
}

function jiraEdits(comparison: Awaited<ReturnType<typeof inspectWithReview>>['inspection']['comparison']) {
  const edits = [];
  let evidenceOmitted = false;
  if (comparison.status !== 'Awaiting first review') {
    for (const part of comparison.changes) {
      if (part.kind === 'kept') continue;
      for (const { field, text, path, continuation, links } of part.lines) {
        if (edits.length === diffLimit || text.length > textLimit) {
          evidenceOmitted = true;
          continue;
        }
        if (links.length) evidenceOmitted = true;
        edits.push({ kind: part.kind, field, text, path, continuation });
      }
    }
  }
  return { edits, evidenceOmitted };
}

export async function readReconciliation(context: unknown, issueId: string) {
  const inputs = await authorizedInputs(context, { issueId });
  const { review, inspection } = await inspectWithReview(inputs, 'read-only');
  const comparison = inspection.comparison;
  const jira = jiraEdits(comparison);
  const reference = !review || comparison.status === 'Awaiting first review' ||
      comparison.flags.priorUnavailable || comparison.flags.clauseMissing || jira.evidenceOmitted ? undefined
    : reconciliationReference(inputs, inspection, review);
  return { inputs, inspection, review, reference, jira };
}

const digest = (fields: unknown[]) => createHash('sha256').update(JSON.stringify(fields)).digest('hex');

export function reconciliationReference(inputs: Awaited<ReturnType<typeof authorizedInputs>>,
    inspection: Awaited<ReturnType<typeof inspectWithReview>>['inspection'],
    review: NonNullable<Awaited<ReturnType<typeof inspectWithReview>>['review']>) {
  return digest([inputs.installContext, inputs.config.reviewer, inputs.config.generation,
    inspection.issueId, review.generation, inspection.revision,
    inputDigest(snapshot(inputs.issue, inputs.page, inspection.ids))]);
}

export function targetEvidence(reference: string | undefined, release: LinkedRelease, issueKey: string) {
  if (!reference) return [];
  const { target, linked } = release;
  return [
    { key: issueKey, ...target, kind: 'anchor' as const },
    ...linked.map(item => ({ ...item, kind: 'linked' as const })),
  ].filter(item => item.updated && !('evidenceOmitted' in item && item.evidenceOmitted))
    .map(item => ({ evidenceId: digest([reference, item]), key: item.key, done: item.done, kind: item.kind,
      issueId: 'id' in item ? item.id : undefined }));
}

export async function getScopeEvidence(payload: unknown, context: unknown) {
  const result = await guarded(async () => {
    const input = evidenceInput.parse(payload);
    const { inputs, inspection, reference, jira } = await actionReconciliation(input, context);
    const { comparison, issueKey, pageId, version, approvedVersion, approvedRevision } = inspection;
    if (comparison.status === 'Awaiting first review') return { assessment: 'No approved baseline' };

    const linked = await guarded(() => readLinkedRelease(input.issueId, inputs.config.projectId));
    const targets = linked.status === 'ok' ? targetEvidence(reference, linked, issueKey) : [];
    return {
      assessment: comparison.status, flags: comparison.flags, approvedRevision, approvedVersion,
      evidenceReference: reference,
      jira: { key: issueKey, path: `/browse/${encodeURIComponent(issueKey)}`, ...jira, coverage: comparison.coverage,
        evidenceId: targets.find(target => target.kind === 'anchor')?.evidenceId },
      source: {
        version, path: `/wiki/pages/viewpage.action?pageId=${pageId}`,
        clauses: comparison.clauses.map(({ id: clause, text, previous, missing, changed }) => ({
          id: clause, missing, changed, current: text, previous,
        })),
      },
      release: linked.status === 'ok' ? {
        coverage: 'Visible same-project direct links with standard Blocks labels', limit: linkedIssueLimit,
        partial: linked.partial,
        linked: linked.linked.map(({ id, updated: _updated, ...item }) => ({
          ...item, evidenceId: targets.find(target => target.issueId === id)?.evidenceId,
        })),
        evaluation: evaluateDirectBlockers(linked, input.capacitySeconds),
      } : { coverage: 'Unavailable' },
    };
  });
  // Collapse access failures so denied requests never reveal resource or config state.
  return result.status === 'ok' ? result : { status: 'unavailable' as const };
}

export async function assessRepairProposal(payload: unknown, context: unknown) {
  const result = await guarded(async () => {
    const { proposal, evidenceReference, ...input } = proposalInput.parse(payload);
    const plan = repairPlan.safeParse(JSON.parse(proposal));
    if (!plan.success) fail('invalid-input');
    const { reference } = await actionReconciliation(input, context);
    if (reference !== evidenceReference) fail('conflict');
    return { scope: 'Capacity and dependencies for the supplied candidates', evaluation: evaluateRepairCapacity(plan.data) };
  });
  return result.status === 'ok' ? result : { status: 'unavailable' as const };
}
