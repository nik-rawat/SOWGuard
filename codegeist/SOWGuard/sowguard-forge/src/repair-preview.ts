import { z } from 'zod';
import { fail, guarded, id } from './adapters/products';
import { prepareRepairExecution } from './repair-drafts';

const input = z.strictObject({ issueId: id, token: z.uuid() });

export function previewRepairOperations(context: unknown, payload: unknown) {
  return guarded(async () => {
    const parsed = input.safeParse(payload);
    if (!parsed.success) fail('invalid-input');
    const { issueId, token } = parsed.data;
    const { evidence, draft, evaluation } = await prepareRepairExecution(context, issueId, token);
    if (evaluation.outcome !== 'required-fits' && evaluation.outcome !== 'capacity-unverified') fail('conflict');
    const operations = draft.data.proposal.candidates
      .filter(candidate => evaluation.included.includes(candidate.id))
      .map(({ id, operation, targetEvidenceId, wording, clauseIds, minutes }) => {
        const issueKey = operation === 'create-qa-follow-up' ? evidence.issueKey
          : evidence.targets.find(target => target.evidenceId === targetEvidenceId)?.key;
        if (!issueKey) fail('conflict');
        return { id, operation, issueKey, wording, clauseIds, minutes };
      });
    return { operations };
  });
}
