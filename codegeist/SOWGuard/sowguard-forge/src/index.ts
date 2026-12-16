import { inspectIssue, previewDecision, commitDecision, previewPurge, purgeReview } from './decisions';
import { previewSource, saveConfig } from "./access";
import { makeResolver } from '@forge/resolver';
import type { ResolverDefinitions } from './contracts';
import { loadRepairDraft, saveRepairDraft } from './repair-drafts';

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
});
