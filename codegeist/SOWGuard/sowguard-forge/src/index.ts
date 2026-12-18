import { inspectIssue, previewDecision, commitDecision, previewPurge, purgeReview } from './decisions';
import { previewSource, saveConfig } from "./access";
import { makeResolver } from '@forge/resolver';
import type { ResolverDefinitions } from './contracts';
import { loadRepairDraft, saveRepairDraft } from './repair-drafts';
import { executeRepairOperations, readRepairReceipt, recoverRepairLink } from './repair-execution';
import { previewRepairOperations } from './repair-preview';

export const handler = makeResolver<ResolverDefinitions>({
  previewSource: ({ context, payload }) => previewSource(context, payload),
  saveConfig: ({ context, payload }) => saveConfig(context, payload),
  inspectIssue: ({ context, payload }) => inspectIssue(context, payload),
  previewDecision: ({ context, payload }) => previewDecision(context, payload),
  commitDecision: ({ context, payload }) => commitDecision(context, payload),
  previewPurge: ({ context, payload }) => previewPurge(context, payload),
  purgeReview: ({ context, payload }) => purgeReview(context, payload),
  loadRepairDraft: ({ context, payload }) => loadRepairDraft(context, payload),
  saveRepairDraft: ({ context, payload }) => saveRepairDraft(context, payload),
  executeRepairOperations: ({ context, payload }) => executeRepairOperations(context, payload),
  readRepairReceipt: ({ context, payload }) => readRepairReceipt(context, payload),
  recoverRepairLink: ({ context, payload }) => recoverRepairLink(context, payload),
  previewRepairOperations: ({ context, payload }) => previewRepairOperations(context, payload),
});
